using System.Data;
using System.Text.Json;

namespace Lozema.Admin.Tasks;

/// <summary>What was made, and how many people of the plan were left out because they cannot open the tasks any more.</summary>
public sealed record PlanResult(int Id, int PeopleLeftOut);

/// <summary>
/// Takes a project or a task as a plan, and makes new ones from it. Both go through <see cref="TaskAccess"/>, <see cref="ProjectDesk"/> and
/// <see cref="TaskDesk"/> with the rights of the actor, so a copy holds nothing that its maker could not read, and makes nothing that they
/// could not make by hand.
/// </summary>
public sealed class TaskPlans(ProjectDesk projects, TaskDesk tasks, TaskActors actors, IEnumerable<ITaskPlanPart> parts, ITextLocalizer texts)
{
    public const int MostTasks = 500;

    private static readonly TaskRow.RowFields T = TaskRow.Fields;
    private readonly ITaskPlanPart[] all = [.. parts];

    /// <summary>The caller has asked whether the actor sees the project.</summary>
    public (ProjectPlan Plan, DateOnly? Begins) OfProject(IDbConnection connection, TaskActor actor, ProjectRow project, bool withTasks, bool withPeople)
    {
        var (plan, begins, _) = OfProject(connection, actor, project, withTasks, withPeople, onlyOpen: false);
        return (plan, begins);
    }

    /// <summary>For a template, which others may read.</summary>
    /// <param name="onlyOpen">Leaves out the tasks that the actor could not show to everybody, and refuses a project of that kind.</param>
    /// <returns>With the number of those that are closed in that way, left out or not.</returns>
    public (ProjectPlan Plan, int Closed) ProjectAsTemplate(IDbConnection connection, TaskActor actor, int projectId, bool withTasks, bool withPeople, bool onlyOpen)
    {
        var project = ProjectDesk.Seen(connection, actor, projectId) ?? throw Refuse("EntityNotFound", TaskRuleTexts.NoSuchProject);
        var isOpen = project.Visibility == ProjectVisibility.Company || TaskAccess.LevelOf(connection, actor, projectId) >= ProjectLevel.Manager;
        if (onlyOpen && !isOpen)
            throw Refuse("AccessDenied", TemplateTexts.TemplateStaysOwn);
        var (plan, _, closed) = OfProject(connection, actor, project, withTasks, withPeople, onlyOpen);
        return (plan, closed + (isOpen ? 0 : 1));
    }

    private (ProjectPlan Plan, DateOnly? Begins, int Closed) OfProject(IDbConnection connection, TaskActor actor, ProjectRow project, bool withTasks, bool withPeople, bool onlyOpen)
    {
        ArgumentNullException.ThrowIfNull(project);
        var projectId = project.ProjectId!.Value;
        var rows = withTasks ? Read(connection, connection.Query<int>($"""
            SELECT t."TaskId" FROM "Tasks" t WHERE t."ProjectId" = @projectId AND t."ArchivedDate" IS NULL AND t."State" <> '{TaskState.Cancelled}' AND {TaskAccess.SeesTask(actor, "t")} ORDER BY t."Position" LIMIT {MostTasks + 1}
            """, new { projectId }).ToList()) : [];
        var closed = ClosedOf(connection, actor, rows, null);
        if (onlyOpen)
            rows.RemoveAll(task => closed.Contains(task.TaskId!.Value));
        // Without a day for its beginning a project begins with the first day that it names.
        var begins = project.StartDate ?? rows.SelectMany(task => new[] { task.StartDate, task.DueDate }).Concat(project.Milestones!.Select(part => part.DueDate)).Append(project.TargetDate).Min();
        var (sections, milestones) = (Keys(project.Sections!), Keys(project.Milestones!));
        var plan = new ProjectPlan
        {
            Description = project.Description, Priority = project.Priority, Visibility = project.Visibility, FolderId = project.FolderId, WorkflowId = project.WorkflowId,
            EstimatedMinutes = project.EstimatedMinutes, ProgressBy = project.ProgressBy, Color = project.Color, Icon = project.Icon, TargetDay = Day(project.TargetDate, begins), Tags = [.. project.Tags!],
            Sections = [.. project.Sections!.Select(part => new PlannedPart { Key = sections[part.Id!.Value], Name = part.Name })],
            Milestones = [.. project.Milestones!.Select(part => new PlannedPart { Key = milestones[part.Id!.Value], Name = part.Name, DueDay = Day(part.DueDate, begins) })],
            Tasks = Plan(connection, actor, rows, begins, withPeople, projectId, sections, milestones),
        };
        if (withPeople)
            (plan.ManagerId, plan.Members, plan.Teams) = (project.ManagerId, [.. project.Members!.Select(one => new ProjectMember { UserId = one.UserId, Role = one.Role })], [.. project.Teams!.Select(one => new ProjectTeam { TeamId = one.TeamId, Role = one.Role })]);
        foreach (var part in all)
            if (part.ReadProject(connection, actor, projectId) is { } value)
                plan.Parts[part.Key] = value;
        return (plan, begins, closed.Count);

        static Dictionary<int, int> Keys(List<ProjectPart> list) => list.Select((part, i) => (part.Id!.Value, Key: i + 1)).ToDictionary(one => one.Value, one => one.Key);
    }

    /// <summary>A task with the subtasks that the actor sees, for a template.</summary>
    /// <param name="onlyOpen">Leaves out what the actor could not show to everybody, with everything under it, and refuses the first task when it is of that kind.</param>
    /// <returns>With the number of those that are closed in that way, left out or not.</returns>
    public (List<TaskPlan> Tasks, int Closed) TaskAsTemplate(IDbConnection connection, TaskActor actor, int taskId, bool withPeople, bool onlyOpen)
    {
        var rows = Read(connection, [.. connection.Query<int>($"""
            WITH RECURSIVE below AS (
                SELECT t."TaskId", t."Position", 1 AS "Level" FROM "Tasks" t WHERE t."TaskId" = @taskId AND {TaskAccess.SeesTask(actor, "t")}
                UNION ALL SELECT t."TaskId", t."Position", b."Level" + 1 FROM "Tasks" t JOIN below b ON t."ParentId" = b."TaskId" WHERE t."ArchivedDate" IS NULL AND t."State" <> '{TaskState.Cancelled}' AND {TaskAccess.SeesTask(actor, "t")})
            SELECT "TaskId" FROM below ORDER BY "Level", "Position" LIMIT {MostTasks + 1}
            """, new { taskId })]);
        if (rows.Count == 0)
            throw Refuse("EntityNotFound", TaskRuleTexts.NoSuchTask);
        var closed = ClosedOf(connection, actor, rows, taskId);
        if (onlyOpen && closed.Contains(taskId))
            throw Refuse("AccessDenied", TaskRuleTexts.OnlyOwnerShares);
        if (onlyOpen && closed.Count > 0)
        {
            var kept = new HashSet<int>();
            // The one above comes first, so whatever is under a closed one goes as well.
            foreach (var task in rows.Where(task => !closed.Contains(task.TaskId!.Value) && (task.TaskId == taskId || kept.Contains(task.ParentId!.Value))))
                kept.Add(task.TaskId!.Value);
            closed = rows.Select(task => task.TaskId!.Value).Where(id => !kept.Contains(id)).ToHashSet();
            rows.RemoveAll(task => closed.Contains(task.TaskId!.Value));
        }
        return (Plan(connection, actor, rows, rows.SelectMany(task => new[] { task.StartDate, task.DueDate }).Min(), withPeople, null, [], []), closed.Count);
    }

    /// <summary>
    /// The tasks that the actor sees and could not show to everybody. A private one counts as closed for its owner as well, unless it was
    /// chosen by itself: among many it is easily overlooked.
    /// </summary>
    private static HashSet<int> ClosedOf(IDbConnection connection, TaskActor actor, List<TaskRow> rows, int? chosen)
    {
        var rights = TaskAccess.RightsTo(connection, actor, rows.Select(task => task.TaskId!.Value));
        return [.. rows.Where(task => task.Visibility != TaskVisibility.Company && !(MayShow(task) && (task.Visibility != TaskVisibility.Private || task.TaskId == chosen))).Select(task => task.TaskId!.Value)];

        // An archived task cannot be shared any more, and its owner can still say what was in it.
        bool MayShow(TaskRow task) => task.OwnerId == actor.UserId || rights[task.TaskId!.Value].MayShare;
    }

    private List<TaskRow> Read(IDbConnection connection, List<int> ids)
    {
        if (ids.Count > MostTasks)
            throw Refuse("TooManyTasks", ProjectRuleTexts.TooManyTasks, MostTasks);
        if (ids.Count == 0)
            return [];
        var rows = connection.List<TaskRow>(query => query.SelectTableFields().Where(T.TaskId.In(ids)));
        TaskLists.Fill(connection, rows);
        var places = ids.Select((id, i) => (id, i)).ToDictionary(one => one.id, one => one.i);
        return [.. rows.OrderBy(task => places[task.TaskId!.Value])];
    }

    private List<TaskPlan> Plan(IDbConnection connection, TaskActor actor, List<TaskRow> rows, DateOnly? begins, bool withPeople, int? projectId, Dictionary<int, int> sections, Dictionary<int, int> milestones)
    {
        var ordered = ParentsFirst(rows);
        var keys = ordered.Select((task, i) => (Id: task.TaskId!.Value, Key: i + 1)).ToDictionary(one => one.Id, one => one.Key);
        var plans = ordered.ConvertAll(task => new TaskPlan
        {
            Key = keys[task.TaskId!.Value], ParentKey = Of(keys, task.ParentId), Title = task.Title, Description = task.Description, Kind = task.Kind, Priority = task.Priority, Visibility = task.Visibility,
            SectionKey = Of(sections, task.SectionId), MilestoneKey = Of(milestones, task.MilestoneId), CategoryId = task.CategoryId, TeamId = task.TeamId, EstimatedMinutes = task.EstimatedMinutes, Tags = [.. task.Tags!],
            StartDay = Day(task.StartDate, begins), StartTime = task.StartTime, DueDay = Day(task.DueDate, begins), DueTime = task.DueTime, TimeZone = task.TimeZone,
            AssigneeId = withPeople ? task.AssigneeId : null, AssigneeIds = withPeople ? [.. task.AssigneeIds!] : [], ReviewerIds = withPeople ? [.. task.ReviewerIds!] : [],
        });
        if (keys.Count > 0)
            foreach (var part in all)
            {
                var values = part.Read(connection, actor, keys, projectId, withPeople);
                foreach (var plan in plans)
                    if (values.TryGetValue(plan.Key, out var value))
                        plan.Parts[part.Key] = value;
            }
        return plans;

        static int? Of(Dictionary<int, int> keys, int? id) => id is int known && keys.TryGetValue(known, out var key) ? key : null;
    }

    /// <summary>In their order, but no task before the one above it. When that one is not among them, the task stands alone.</summary>
    private static List<TaskRow> ParentsFirst(List<TaskRow> rows)
    {
        var (known, children) = (rows.Select(task => task.TaskId).ToHashSet(), rows.ToLookup(task => task.ParentId));
        var (ordered, open) = (new List<TaskRow>(rows.Count), new Stack<TaskRow>(rows.Where(task => task.ParentId is null || !known.Contains(task.ParentId)).Reverse()));
        while (open.TryPop(out var task))
        {
            ordered.Add(task);
            foreach (var child in children[task.TaskId].Reverse())
                open.Push(child);
        }
        return ordered;
    }

    private static int? Day(DateOnly? day, DateOnly? begins) => day is { } one && begins is { } first ? one.DayNumber - first.DayNumber : null;

    /// <summary>A new project of the actor.</summary>
    /// <param name="wish">What the person chose for the new project. It wins over the plan.</param>
    /// <param name="begins">The day 0. Without one the days of the plan are left out.</param>
    public PlanResult MakeProject(IUnitOfWork uow, TaskActor actor, ProjectPlan plan, ProjectRow wish, DateOnly? begins)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(plan);
        ArgumentNullException.ThrowIfNull(wish);
        var (connection, F) = (uow.Connection, ProjectRow.Fields);
        var people = new People(connection, actor, actors);
        Take(F.Visibility, plan.Visibility);
        var isPersonal = wish.Visibility == ProjectVisibility.Personal;
        Take(F.Description, plan.Description);
        Take(F.Priority, plan.Priority);
        // A template lives longer than the folders and workflows of its time.
        Take(F.FolderId, Existing("ProjectFolders", "FolderId", plan.FolderId));
        Take(F.WorkflowId, Existing("TaskWorkflows", "WorkflowId", plan.WorkflowId));
        Take(F.EstimatedMinutes, plan.EstimatedMinutes);
        Take(F.ProgressBy, plan.ProgressBy);
        Take(F.Color, plan.Color);
        Take(F.Icon, plan.Icon);
        Take(F.Tags, plan.Tags);
        Take(F.StartDate, begins);
        Take(F.TargetDate, On(plan.TargetDay, begins));
        Take(F.Sections, plan.Sections.ConvertAll(part => new ProjectPart { Name = part.Name }));
        Take(F.Milestones, plan.Milestones.ConvertAll(part => new ProjectPart { Name = part.Name, DueDate = On(part.DueDay, begins) }));
        if (!isPersonal)
        {
            Take(F.ManagerId, people.Only(plan.ManagerId));
            Take(F.Members, plan.Members.Where(one => people.Has(one.UserId)).ToList());
            Take(F.Teams, plan.Teams.Where(one => people.HasTeam(one.TeamId)).ToList());
        }
        // The days that the person chose may be shorter than the plan.
        if (wish.StartDate > wish.TargetDate && plan.TargetDay is not null)
            wish.TargetDate = wish.StartDate;

        var projectId = projects.Create(uow, actor, wish);
        var made = ProjectDesk.Seen(connection, actor, projectId)!;
        foreach (var part in all)
            if (plan.Parts.TryGetValue(part.Key, out var value))
                part.WriteProject(uow, actor, projectId, value);
        MakeTasks(uow, actor, plan.Tasks, begins, people, task =>
        {
            task.ProjectId = projectId;
            if (isPersonal && task.Visibility is not (TaskVisibility.Private or TaskVisibility.People))
                task.Visibility = TaskVisibility.Private;
        }, (Ids(plan.Sections, made.Sections!), Ids(plan.Milestones, made.Milestones!)), projectId);
        return new(projectId, people.LeftOut);

        void Take(Field field, object? value)
        {
            if (!wish.IsAssigned(field) && value is not null)
                field.AsObject(wish, value);
        }

        int? Existing(string table, string key, int? id) => id is null ? null
            : connection.Query<int?>($"""SELECT "{key}" FROM "{table}" WHERE "{key}" = @id AND "CompanyId" = @CompanyId""", new { id, actor.CompanyId }).FirstOrDefault();

        // Both lists have the same order.
        static Dictionary<int, int> Ids(List<PlannedPart> planned, List<ProjectPart> stored) => planned.Zip(stored).ToDictionary(pair => pair.First.Key, pair => pair.Second.Id!.Value);
    }

    /// <summary>A new task of the actor with its subtasks.</summary>
    /// <param name="wish">What the person chose for the first task. It wins over the plan.</param>
    public PlanResult MakeTask(IUnitOfWork uow, TaskActor actor, IReadOnlyList<TaskPlan> plans, TaskRow wish, DateOnly? begins)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(wish);
        var people = new People(uow.Connection, actor, actors);
        var isFirst = true;
        // In a project that was chosen now, whoever sees the project sees the tasks. Without one, the visibility "project" means nothing.
        var follows = wish.ProjectId is not null ? new[] { TaskVisibility.Project, TaskVisibility.Company } : [TaskVisibility.Project];
        var made = MakeTasks(uow, actor, plans, begins, people, task =>
        {
            if (follows.Contains(task.Visibility))
                task.ClearAssignment(T.Visibility);
            if (isFirst)
                foreach (var field in T.Where(field => wish.IsAssigned(field)))
                    field.AsObject(task, field.AsObject(wish));
            isFirst = false;
        }, ([], []), null);
        return new(made[plans[0].Key], people.LeftOut);
    }

    private Dictionary<int, int> MakeTasks(IUnitOfWork uow, TaskActor actor, IReadOnlyList<TaskPlan> plans, DateOnly? begins, People people, Action<TaskRow> settle, (Dictionary<int, int> Sections, Dictionary<int, int> Milestones) places, int? newProjectId)
    {
        if (plans.Count > MostTasks)
            throw Refuse("TooManyTasks", ProjectRuleTexts.TooManyTasks, MostTasks);
        var made = new Dictionary<int, int>();
        foreach (var plan in plans)
        {
            var (start, due) = (On(plan.StartDay, begins), On(plan.DueDay, begins));
            var task = new TaskRow
            {
                Title = plan.Title, Description = plan.Description, Kind = plan.Kind ?? TaskKind.Task, Priority = plan.Priority ?? TaskPriority.None, CategoryId = Category(plan.CategoryId), EstimatedMinutes = plan.EstimatedMinutes, Tags = plan.Tags,
                StartDate = start, StartTime = start is null ? null : plan.StartTime, DueDate = due, DueTime = due is null ? null : plan.DueTime, TimeZone = plan.TimeZone,
                AssigneeId = people.Only(plan.AssigneeId), AssigneeIds = [.. plan.AssigneeIds.Where(people.Has)], ReviewerIds = [.. plan.ReviewerIds.Where(people.Has)], TeamId = plan.TeamId is int team && people.HasTeam(team) ? team : null,
                Visibility = plan.Visibility ?? TaskVisibility.Private,
            };
            if (plan.SectionKey is int section && places.Sections.TryGetValue(section, out var sectionId))
                task.SectionId = sectionId;
            if (plan.MilestoneKey is int milestone && places.Milestones.TryGetValue(milestone, out var milestoneId))
                task.MilestoneId = milestoneId;
            if (plan.ParentKey is int parent && made.TryGetValue(parent, out var parentId))
                task.ParentId = parentId;
            settle(task);
            // Never open to more people than it was: a task for a team that is gone is for chosen people.
            if ((task.Visibility == TaskVisibility.Team && task.TeamId is null)
                || (task.Visibility == TaskVisibility.Private && (task.TeamId is not null || new[] { task.AssigneeId }.OfType<int>().Concat(task.AssigneeIds).Concat(task.ReviewerIds).Any(id => id != actor.UserId))))
                task.Visibility = TaskVisibility.People;
            made[plan.Key] = tasks.Create(uow, actor, task);
        }
        foreach (var part in all)
        {
            var values = plans.Where(plan => plan.Parts.ContainsKey(part.Key)).ToDictionary(plan => plan.Key, plan => plan.Parts[part.Key]);
            if (values.Count > 0)
                part.Write(uow, actor, made, values, newProjectId);
        }
        return made;

        int? Category(int? id) => id is null ? null : people.HasCategory(id.Value) ? id : null;
    }

    private ValidationError Refuse(string code, LocalText text, params object[] words) => new(code, null, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), words));

    private static DateOnly? On(int? day, DateOnly? begins) => day is int distance && begins is { } first ? first.AddDays(distance) : null;

    /// <summary>Who and what of a plan can still be used by the actor. Each is asked once.</summary>
    private sealed class People(IDbConnection connection, TaskActor actor, TaskActors actors)
    {
        private readonly Dictionary<int, bool> known = [], teams = [], categories = [];

        public int LeftOut => known.Values.Count(can => !can);

        public bool Has(int userId) => Once(known, userId, () => userId == actor.UserId || (actor.Has(TaskPermissions.Assign) && actors.Of(connection, userId).Has(TaskPermissions.View)));

        public int? Only(int? userId) => userId is int id && Has(id) ? id : null;

        public bool HasTeam(int teamId) => Once(teams, teamId, () => connection.Query<int>("""
            SELECT 1 FROM "Teams" t WHERE t."TeamId" = @teamId AND t."CompanyId" = @CompanyId AND t."IsActive" = 1 AND (@any OR EXISTS (SELECT 1 FROM "TeamMembers" m WHERE m."TeamId" = t."TeamId" AND m."UserId" = @UserId))
            """, new { teamId, actor.CompanyId, actor.UserId, any = actor.HasAll || actor.Has(TaskPermissions.Assign) }).Any());

        public bool HasCategory(int categoryId) => Once(categories, categoryId, () => connection.Query<int>("""SELECT 1 FROM "TaskCategories" WHERE "CategoryId" = @categoryId AND "CompanyId" = @CompanyId""", new { categoryId, actor.CompanyId }).Any());

        private static bool Once(Dictionary<int, bool> answers, int id, Func<bool> ask) => answers.TryGetValue(id, out var answer) ? answer : answers[id] = ask();
    }
}
