using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

public sealed class TaskMove
{
    public int TaskId { get; set; }
    /// <summary>Null leaves it where it is.</summary>
    public int? StatusId { get; set; }
    /// <summary>Of the task as the person saw it. Only a new status needs it: a new place among the cards writes over nothing.</summary>
    public int? Version { get; set; }
    /// <summary>The card right above its new place. Without one, <see cref="BeforeId"/> is asked.</summary>
    public int? AfterId { get; set; }
    public int? BeforeId { get; set; }
}

public sealed class TaskFailure
{
    public required int TaskId { get; init; }
    /// <summary>Empty when the person may not see the task.</summary>
    public string? Title { get; init; }
    public required string ErrorCode { get; init; }
    public required string Message { get; init; }
}

/// <summary>
/// The only place that writes tasks, for pages, rules, templates and jobs alike. Each method checks the rights of the actor for each task,
/// keeps the rules of the workflow, writes the history and the audit log, and tells the listeners, all in the transaction of the caller.
/// <para>Locks are taken in one order: the tree, the order of the cards, then tasks.</para>
/// </summary>
public sealed class TaskDesk(TaskEvents events, TaskActors actors, AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    public const int LongestTitle = 300, LongestText = 100_000, Deepest = 10, MostAtOnce = 200, MostPeople = 50, MostTags = 20, LongestTag = 40, MostMinutes = 1_000_000;

    private static readonly TaskRow.RowFields F = TaskRow.Fields;

    /// <summary>What a person can write. Anything else in a request is refused.</summary>
    private static readonly Field[] Written =
    [
        F.Title, F.Description, F.Kind, F.ProjectId, F.SectionId, F.MilestoneId, F.ParentId, F.CategoryId, F.StatusId, F.Priority, F.Visibility, F.OwnerId, F.AssigneeId, F.TeamId,
        F.StartDate, F.StartTime, F.DueDate, F.DueTime, F.TimeZone, F.EstimatedMinutes, F.Progress,
    ];

    private static readonly Field[] Lists = [F.AssigneeIds, F.ReviewerIds, F.FollowerIds, F.Tags];

    /// <summary>What follows from the others.</summary>
    private static readonly Field[] Worked = [F.State, F.CompletedDate];

    /// <summary>Fields with an event of their own.</summary>
    private static readonly Field[] Told = [F.StatusId, F.AssigneeId, F.Priority, F.DueDate, F.DueTime, F.TimeZone];

    private sealed class Place
    {
        public int WorkflowId { get; set; }
        public string? Visibility { get; set; }
        public bool IsArchived { get; set; }
        public bool OnlyListed { get; set; }
    }

    private sealed class Status
    {
        public int StatusId { get; set; }
        public int WorkflowId { get; set; }
        public string Name { get; set; } = "";
        public string Category { get; set; } = "";
        public bool IsDefault { get; set; }
    }

    private sealed class Step
    {
        public string[] Needs { get; set; } = [];
    }

    public int Create(IUnitOfWork uow, TaskActor actor, TaskRow wish)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        MustHave(actor, TaskPermissions.Create);
        var connection = uow.Connection;
        CheckNames(wish, isNew: true);
        if (wish.ParentId is not null || wish.ProjectId is not null)
            LockTree(connection, actor);

        var task = new TaskRow { Kind = TaskKind.Task, Priority = TaskPriority.None, OwnerId = actor.UserId, Progress = 0, AssigneeIds = [], ReviewerIds = [], FollowerIds = [], Tags = [] };
        Take(wish, task);
        if (task.ParentId is int parentId)
        {
            var parent = Seen(connection, actor, parentId, F.ParentId);
            if (!RightsTo(connection, actor, parentId).MayEdit)
                throw Refuse("AccessDenied", F.ParentId, TaskRuleTexts.NotYours);
            if (Says(wish, F.ProjectId) && task.ProjectId != parent.ProjectId)
                throw Refuse("FollowsParent", F.ProjectId, TaskRuleTexts.FollowsParent);
            CheckTree(connection, 0, parentId);
            task.ProjectId = parent.ProjectId;
            // Somebody else's private task cannot be the parent, so what is taken from it here is known to the person.
            foreach (var field in new Field[] { F.SectionId, F.TeamId, F.Visibility })
                if (!Says(wish, field))
                    field.AsObject(task, field.AsObject(parent));
        }
        Settle(connection, actor, null, task, wish);
        events.Check(uow, actor, null, task);

        var now = clock.GetUtcNow().UtcDateTime;
        var written = Written.Concat(Worked).Where(field => !field.IsNull(task)).ToList();
        var values = Values(task, written);
        values.Add("company", actor.CompanyId);
        values.Add("text", RichText.TextOf(task.Description));
        values.Add("now", now);
        values.Add("user", actor.UserId);
        task.TaskId = connection.Query<int>($"""
            INSERT INTO "Tasks" ("CompanyId", "DescriptionText", "InsertDate", "InsertUserId", {string.Join(", ", written.Select(field => $"\"{field.Name}\""))})
            VALUES (@company, @text, @now, @user, {string.Join(", ", written.Select(field => "@" + field.Name))}) RETURNING "TaskId"
            """, values).Single();
        WriteLists(connection, actor, null, task);
        Log(connection, AuditActions.Insert, null, task);
        events.Tell(uow, actor, task, [(TaskEventKinds.Created, new() { To = task.State }), .. Differences(null, task)]);
        return task.TaskId.Value;
    }

    /// <summary>Changes the fields that the row names, and no others.</summary>
    /// <param name="version">Of the task as the person saw it. Null when nobody looked at it, as for a rule or a choice of many tasks.</param>
    public void Update(IUnitOfWork uow, TaskActor actor, int taskId, TaskRow wish, int? version)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var connection = uow.Connection;
        CheckNames(wish, isNew: false);
        var isMoving = Says(wish, F.ProjectId) || Says(wish, F.ParentId);
        if (isMoving)
            LockTree(connection, actor);
        var before = Changeable(connection, actor, taskId, version);

        var after = Copy(before);
        Take(wish, after);
        if (after.ParentId is int parentId && parentId != before.ParentId)
        {
            var parent = Seen(connection, actor, parentId, F.ParentId);
            if (!RightsTo(connection, actor, parentId).MayEdit)
                throw Refuse("AccessDenied", F.ParentId, TaskRuleTexts.NotYours);
            if (!Says(wish, F.ProjectId))
                after.ProjectId = parent.ProjectId;
        }
        if (after.ParentId is int above && (after.ParentId != before.ParentId || after.ProjectId != before.ProjectId))
        {
            if (connection.Query<int?>("""SELECT "ProjectId" FROM "Tasks" WHERE "TaskId" = @above""", new { above }).Single() != after.ProjectId)
                throw Refuse("FollowsParent", F.ProjectId, TaskRuleTexts.FollowsParent);
            CheckTree(connection, taskId, above);
        }
        Settle(connection, actor, before, after, wish);
        var differences = Differences(before, after).ToList();
        if (differences.Count == 0)
            return;
        events.Check(uow, actor, before, after);
        Store(connection, actor, before, after);
        Log(connection, AuditActions.Update, before, after);
        events.Tell(uow, actor, after, differences);
        if (after.ProjectId != before.ProjectId)
            foreach (var below in Below(connection, taskId))
                Follow(uow, actor, below, after.ProjectId);
    }

    /// <summary>
    /// For a change that another part of the module keeps in a table of its own, such as the value of an own field. It asks the same as
    /// <see cref="Update"/>, gives the task a new version, and writes the audit log and the history. Call it before writing.
    /// </summary>
    /// <param name="changes">For the audit log. The history only names the fields: a value could tell of a project that its reader does not see.</param>
    public void Note(IUnitOfWork uow, TaskActor actor, int taskId, int? version, IReadOnlyList<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(changes);
        var connection = uow.Connection;
        var task = Changeable(connection, actor, taskId, version);
        if (changes.Count == 0)
            return;
        var names = changes.DistinctBy(change => change.Field).Select(change => new FieldChange { Field = change.Field, Type = FieldChange.Secret }).ToList();
        var isPrivate = task.Visibility == TaskVisibility.Private;
        connection.Execute("""UPDATE "Tasks" SET "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "TaskId" = @taskId""", new { taskId, now = clock.GetUtcNow(), actor.UserId });
        log.Write(connection, AuditActions.Update, F.RowIdentifier, taskId, isPrivate ? $"T-{taskId}" : task.Title, isPrivate ? names : changes);
        events.Tell(uow, actor, task, [(TaskEventKinds.Changed, new() { Fields = names })]);
    }

    /// <summary>A card on a board: another status, another place among the cards, or both.</summary>
    public void Move(IUnitOfWork uow, TaskActor actor, TaskMove move)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(move);
        var connection = uow.Connection;
        var beside = move.AfterId ?? move.BeforeId;
        if (beside is not null)
            TaskOrder.Lock(connection, actor);
        var task = Locked(connection, actor, move.TaskId, null);
        if (move.StatusId is int statusId && statusId != task.StatusId)
            Update(uow, actor, move.TaskId, new TaskRow { StatusId = statusId }, move.Version ?? throw DataValidation.RequiredError(F.Version, texts));
        else if (!RightsTo(connection, actor, move.TaskId).MayEdit)
            throw Refuse("AccessDenied", null, task.ArchivedDate is null ? TaskRuleTexts.NotYours : TaskRuleTexts.IsArchived);
        if (beside is null || beside == move.TaskId)
            return;
        // The card beside it may have been deleted, or be closed to this person since the board was loaded.
        if (!TaskAccess.RightsTo(connection, actor, [beside.Value]).ContainsKey(beside.Value))
            throw Refuse("BoardChanged", null, TaskRuleTexts.BoardChanged);
        TaskOrder.Put(connection, actor, move.TaskId, move.AfterId, move.BeforeId);
    }

    /// <summary>With every subtask that this person may archive. They come back together.</summary>
    public void Archive(IUnitOfWork uow, TaskActor actor, int taskId) => Shelve(uow, actor, taskId, isRestoring: false);

    /// <summary>With the subtasks that went to the archive in the same moment.</summary>
    public void Restore(IUnitOfWork uow, TaskActor actor, int taskId) => Shelve(uow, actor, taskId, isRestoring: true);

    private void Shelve(IUnitOfWork uow, TaskActor actor, int taskId, bool isRestoring)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        MustHave(actor, isRestoring ? TaskPermissions.Restore : TaskPermissions.Archive);
        var first = Locked(connection, actor, taskId, null);
        if (first.ArchivedDate is not null != isRestoring)
            return;
        var rights = RightsTo(connection, actor, taskId);
        if (!(isRestoring ? rights.MayRestore : rights.MayArchive))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NotYours);
        var below = Below(connection, taskId);
        var allowed = TaskAccess.RightsTo(connection, actor, below);
        // One moment for all of them, by which they are found again.
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var id in below.Where(id => allowed.TryGetValue(id, out var theirs) && (isRestoring ? theirs.MayRestore : theirs.MayArchive)).Prepend(taskId))
        {
            var before = id == taskId ? first : Locked(connection, actor, id, null);
            if (before.ArchivedDate is not null != isRestoring || (isRestoring && before.ArchivedDate != first.ArchivedDate))
                continue;
            var after = Copy(before);
            after.ArchivedDate = isRestoring ? null : now;
            events.Check(uow, actor, before, after);
            connection.Execute("""UPDATE "Tasks" SET "ArchivedDate" = @at, "ArchivedUserId" = @by, "UpdateDate" = @now, "UpdateUserId" = @user WHERE "TaskId" = @id""",
                new { id, at = isRestoring ? (DateTimeOffset?)null : now, by = isRestoring ? (int?)null : actor.UserId, now, user = actor.UserId });
            // The database keeps microseconds, and this moment is compared later with what it keeps.
            Log(connection, AuditActions.Update, before, after);
            events.Tell(uow, actor, after, [(isRestoring ? TaskEventKinds.Restored : TaskEventKinds.Archived, new())]);
        }
    }

    /// <summary>For good. Only what was in the archive, and has no subtasks.</summary>
    public void Delete(IUnitOfWork uow, TaskActor actor, int taskId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        MustHave(actor, TaskPermissions.Delete);
        LockTree(connection, actor);
        var task = Locked(connection, actor, taskId, null);
        if (task.ArchivedDate is null)
            throw Refuse("OnlyArchived", null, TaskRuleTexts.OnlyArchived);
        if (!RightsTo(connection, actor, taskId).MayDelete)
            throw Refuse("AccessDenied", null, TaskRuleTexts.NotYours);
        if (Below(connection, taskId).Count > 0)
            throw Refuse("HasSubtasks", null, TaskRuleTexts.HasSubtasks);
        connection.Execute("""DELETE FROM "Tasks" WHERE "TaskId" = @taskId""", new { taskId });
        Log(connection, AuditActions.Delete, task, null);
    }

    /// <summary>Does the same with several tasks. One that is refused does not stop the others; the answer names it with the reason.</summary>
    public IReadOnlyList<TaskFailure> Each(IUnitOfWork uow, TaskActor actor, IEnumerable<int>? taskIds, Action<int> act)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(act);
        // Always in the same order, so that two such requests at once cannot wait for each other.
        var ids = (taskIds ?? []).Distinct().Order().ToList();
        if (ids.Count is 0 or > MostAtOnce)
            throw Refuse("TooMany", null, TaskRuleTexts.TooMany, MostAtOnce);
        LockTree(uow.Connection, actor);
        var failed = new List<TaskFailure>();
        foreach (var id in ids)
        {
            uow.Connection.Execute("SAVEPOINT one_task");
            try
            {
                act(id);
                uow.Connection.Execute("RELEASE SAVEPOINT one_task");
            }
            catch (ValidationError error)
            {
                uow.Connection.Execute("ROLLBACK TO SAVEPOINT one_task");
                failed.Add(new()
                {
                    TaskId = id, ErrorCode = error.ErrorCode ?? "", Message = error.Message,
                    Title = uow.Connection.Query<string>($"""SELECT t."Title" FROM "Tasks" t WHERE t."TaskId" = @id AND {TaskAccess.SeesTask(actor, "t")}""", new { id }).FirstOrDefault(),
                });
            }
        }
        return failed;
    }

    /// <summary>Follows a task, or no longer. Whoever sees it may do that, and nobody else has to know.</summary>
    public void Follow(IUnitOfWork uow, TaskActor actor, int taskId, bool isFollowing)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        Seen(uow.Connection, actor, taskId, null);
        int[] me = [actor.UserId];
        TaskLists.WritePeople(uow.Connection, taskId, TaskPersonRole.Follower, isFollowing ? me : [], isFollowing ? [] : me);
    }

    /// <summary>The task as it is stored, with its lists, or the same refusal for one that is not there and one that the person may not see.</summary>
    public TaskRow Seen(IDbConnection connection, TaskActor actor, int taskId, Field? field)
    {
        var task = Read(connection, taskId);
        return task is not null && TaskAccess.RightsTo(connection, actor, [taskId]).ContainsKey(taskId) ? task : throw Refuse("EntityNotFound", field, TaskRuleTexts.NoSuchTask);
    }

    /// <summary>Keeps the task as it is until the end of the transaction, and refuses when somebody else has changed it since.</summary>
    private TaskRow Locked(IDbConnection connection, TaskActor actor, int taskId, int? version)
    {
        connection.Execute("""SELECT 1 FROM "Tasks" WHERE "TaskId" = @taskId FOR UPDATE""", new { taskId });
        var task = Seen(connection, actor, taskId, null);
        return version is null || version == task.Version ? task : throw DataValidation.ConcurrencyConflictError(texts);
    }

    /// <summary>The same for somebody who may change it now.</summary>
    private TaskRow Changeable(IDbConnection connection, TaskActor actor, int taskId, int? version)
    {
        var task = Locked(connection, actor, taskId, version);
        if (!RightsTo(connection, actor, taskId).MayEdit)
            throw Refuse("AccessDenied", null, task.ArchivedDate is null ? TaskRuleTexts.NotYours : TaskRuleTexts.IsArchived);
        if (task.ProjectId is int own && PlaceOf(connection, actor, own).IsArchived)
            throw Refuse("ProjectIsArchived", F.ProjectId, TaskRuleTexts.ProjectIsArchived);
        return task;
    }

    private static TaskRow? Read(IDbConnection connection, int taskId)
    {
        var task = connection.TryFirst<TaskRow>(query => query.SelectTableFields().Select(F.ProjectName, F.SectionName, F.MilestoneName, F.CategoryArabicName, F.StatusArabicName, F.OwnerName, F.AssigneeName, F.TeamArabicName)
            .Where(F.TaskId == taskId));
        if (task is not null)
            TaskLists.Fill(connection, [task]);
        return task;
    }

    private static TaskRow Copy(TaskRow task)
    {
        var copy = task.Clone();
        foreach (var field in Lists)
            field.AsObject(copy, field.AsObject(task));
        return copy;
    }

    private static TaskRights RightsTo(IDbConnection connection, TaskActor actor, int taskId) => TaskAccess.RightsTo(connection, actor, [taskId])[taskId];

    private static bool Says(TaskRow wish, Field field) => wish.IsAssigned(field);

    private static void Take(TaskRow wish, TaskRow task)
    {
        foreach (var field in Written.Concat(Lists).Where(field => Says(wish, field)))
            field.AsObject(task, field.AsObject(wish));
    }

    private void CheckNames(TaskRow wish, bool isNew)
    {
        if (F.FirstOrDefault(field => Says(wish, field) && !Written.Contains(field) && !Lists.Contains(field) && !ReferenceEquals(field, F.TaskId) && !ReferenceEquals(field, F.Version)) is { } other)
            throw new ValidationError("ReadOnly", other.PropertyName, $"{other.PropertyName} cannot be written.");
        if (isNew && !Says(wish, F.Title))
            throw Refuse("TitleNeeded", F.Title, TaskRuleTexts.TitleNeeded, LongestTitle);
    }

    /// <summary>Brings the task into a state that follows every rule, or refuses it.</summary>
    /// <param name="before">Null for a new task.</param>
    private void Settle(IDbConnection connection, TaskActor actor, TaskRow? before, TaskRow after, TaskRow wish)
    {
        after.Title = after.Title.TrimToNull();
        if (after.Title is null || after.Title.Length > LongestTitle)
            throw Refuse("TitleNeeded", F.Title, TaskRuleTexts.TitleNeeded, LongestTitle);
        if (Says(wish, F.Description))
        {
            if (after.Description?.Length > LongestText)
                throw Refuse("WrongValue", F.Description, TaskRuleTexts.WrongValue);
            after.Description = RichText.Clean(after.Description);
        }
        MustBeOneOf<TaskKind>(F.Kind, after);
        MustBeOneOf<TaskPriority>(F.Priority, after);
        if (after.Progress is not (>= 0 and <= 100))
            throw Refuse("WrongValue", F.Progress, TaskRuleTexts.WrongValue);
        if (after.EstimatedMinutes is < 0 or > MostMinutes)
            throw Refuse("WrongValue", F.EstimatedMinutes, TaskRuleTexts.WrongValue);
        if (after.CategoryId is int category && category != before?.CategoryId
            && !connection.Query<int>("""SELECT 1 FROM "TaskCategories" WHERE "CategoryId" = @category AND "CompanyId" = @CompanyId""", new { category, actor.CompanyId }).Any())
            throw Refuse("WrongValue", F.CategoryId, TaskRuleTexts.WrongValue);
        SettleDates(after);
        var place = SettleProject(connection, actor, before, after, wish);
        SettleSharing(connection, actor, before, after, wish, place);
        SettleStatus(connection, before, after, place, isMoved: before is not null && after.ProjectId != before.ProjectId && !Says(wish, F.StatusId));
        SettleTags(after);
    }

    private void SettleDates(TaskRow task)
    {
        (task.StartTime, task.DueTime) = (task.StartTime.TrimToNull(), task.DueTime.TrimToNull());
        if (task.StartDate > task.DueDate)
            throw Refuse("WrongDates", F.DueDate, TaskRuleTexts.WrongDates);
        if ((task.StartTime is not null && task.StartDate is null) || (task.DueTime is not null && task.DueDate is null))
            throw Refuse("WrongTime", F.DueTime, TaskRuleTexts.WrongTime);
        foreach (var field in new[] { F.StartTime, F.DueTime })
            if (field[task] is not null && !TimeOnly.TryParseExact(field[task], "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
                throw Refuse("WrongValue", field, TaskRuleTexts.WrongValue);
        if (task.StartDate == task.DueDate && string.CompareOrdinal(task.StartTime, task.DueTime) > 0 && task.DueTime is not null)
            throw Refuse("WrongDates", F.DueTime, TaskRuleTexts.WrongDates);
        task.TimeZone = task.StartTime is null && task.DueTime is null ? null : ReaderZone.Of(task.TimeZone).Id;
    }

    private Place SettleProject(IDbConnection connection, TaskActor actor, TaskRow? before, TaskRow after, TaskRow wish)
    {
        var isOther = before is null || before.ProjectId != after.ProjectId;
        if (isOther && before is not null)
        {
            // Whoever is in the project sees its tasks, so another project is another choice of who sees this one.
            if (before.Visibility == TaskVisibility.Project && !RightsTo(connection, actor, before.TaskId!.Value).MayShare)
                throw Refuse("AccessDenied", F.ProjectId, TaskRuleTexts.OnlyOwnerShares);
            if (!Says(wish, F.SectionId))
                after.SectionId = null;
            if (!Says(wish, F.MilestoneId))
                after.MilestoneId = null;
        }
        if (after.ProjectId is not int projectId)
        {
            if (after.SectionId is not null || after.MilestoneId is not null)
                throw Refuse("NotInProject", F.SectionId, TaskRuleTexts.NotInProject);
            return connection.Query<Place>("""SELECT "WorkflowId", "OnlyListed" FROM "TaskWorkflows" WHERE "CompanyId" = @CompanyId AND "IsDefault" """, new { actor.CompanyId }).Single();
        }
        if (isOther)
        {
            var level = TaskAccess.LevelOf(connection, actor, projectId) ?? throw Refuse("NoSuchProject", F.ProjectId, TaskRuleTexts.NoSuchProject);
            if (level < ProjectLevel.Member)
                throw Refuse("NotAMember", F.ProjectId, TaskRuleTexts.NotAMember);
        }
        var place = PlaceOf(connection, actor, projectId);
        if (place.IsArchived)
            throw Refuse("ProjectIsArchived", F.ProjectId, TaskRuleTexts.ProjectIsArchived);
        if ((after.SectionId != before?.SectionId || isOther) && after.SectionId is int section && !connection.Query<int>("""SELECT 1 FROM "ProjectSections" WHERE "SectionId" = @section AND "ProjectId" = @projectId""", new { section, projectId }).Any())
            throw Refuse("NotInProject", F.SectionId, TaskRuleTexts.NotInProject);
        if ((after.MilestoneId != before?.MilestoneId || isOther) && after.MilestoneId is int milestone && !connection.Query<int>("""SELECT 1 FROM "ProjectMilestones" WHERE "MilestoneId" = @milestone AND "ProjectId" = @projectId""", new { milestone, projectId }).Any())
            throw Refuse("NotInProject", F.MilestoneId, TaskRuleTexts.NotInProject);
        return place;
    }

    /// <summary>Kept as it is until the end, so that nobody archives the project or makes it personal while a task is written into it.</summary>
    private static Place PlaceOf(IDbConnection connection, TaskActor actor, int projectId) => connection.Query<Place>("""
        SELECT p."WorkflowId", p."Visibility", p."ArchivedDate" IS NOT NULL AS "IsArchived", w."OnlyListed" FROM "Projects" p JOIN "TaskWorkflows" w USING ("WorkflowId")
        WHERE p."ProjectId" = @projectId AND p."CompanyId" = @CompanyId FOR SHARE OF p
        """, new { projectId, actor.CompanyId }).Single();

    private void SettleSharing(IDbConnection connection, TaskActor actor, TaskRow? before, TaskRow after, TaskRow wish, Place place)
    {
        foreach (var field in TaskLists.Roles.Values)
        {
            field[after] = [.. (field[after] ?? []).Distinct().Order()];
            if (field[after]!.Count > MostPeople)
                throw Refuse("WrongValue", field, TaskRuleTexts.WrongValue);
        }
        // One place for each person: the one who is responsible is not in the list of the others.
        after.AssigneeIds = [.. after.AssigneeIds!.Where(id => id != after.AssigneeId)];
        // Whoever is taken off a task does not keep it by having followed it.
        if (before is not null && !Says(wish, F.FollowerIds))
            after.FollowerIds = [.. after.FollowerIds!.Except(WorkersOf(before).Except(WorkersOf(after)))];
        if (after.OwnerId is null)
            throw Refuse("WrongValue", F.OwnerId, TaskRuleTexts.WrongValue);

        var others = new[] { after.AssigneeId }.OfType<int>().Concat(after.AssigneeIds).Concat(after.ReviewerIds!).Concat(after.FollowerIds!).Any(id => id != after.OwnerId);
        if (!Says(wish, F.Visibility) && (before is null ? after.Visibility is null : !Fits(after.Visibility!)))
            after.Visibility = before is not null ? TaskVisibility.People
                : after.ProjectId is not null && place.Visibility != ProjectVisibility.Personal ? TaskVisibility.Project
                : after.TeamId is not null ? TaskVisibility.Team
                : others ? TaskVisibility.People : TaskVisibility.Private;
        MustBeOneOf<TaskVisibility>(F.Visibility, after);
        if (!Fits(after.Visibility!))
            throw place.Visibility == ProjectVisibility.Personal && after.ProjectId is not null ? Refuse("PersonalStays", F.Visibility, TaskRuleTexts.PersonalStays) : Refuse("WrongValue", F.Visibility, TaskRuleTexts.WrongValue);
        if (after.Visibility == TaskVisibility.Private && (others || after.TeamId is not null))
            throw Refuse("PrivateStays", F.Visibility, TaskRuleTexts.PrivateStays);

        if (before is not null && (after.Visibility != before.Visibility || after.OwnerId != before.OwnerId || (after.TeamId != before.TeamId && before.Visibility == TaskVisibility.Team))
            && !RightsTo(connection, actor, before.TaskId!.Value).MayShare)
            throw Refuse("AccessDenied", F.Visibility, TaskRuleTexts.OnlyOwnerShares);
        if (after.TeamId is int team && team != before?.TeamId && !connection.Query<int>($"""
            SELECT 1 FROM "Teams" t WHERE t."TeamId" = @team AND t."CompanyId" = @CompanyId AND t."IsActive" = 1
                AND (@any OR EXISTS (SELECT 1 FROM "TeamMembers" m WHERE m."TeamId" = t."TeamId" AND m."UserId" = @UserId))
            """, new { team, actor.CompanyId, actor.UserId, any = actor.HasAll || actor.Has(TaskPermissions.Assign) }).Any())
            throw Refuse("NotInTeam", F.TeamId, TaskRuleTexts.NotInTeam);

        // Everybody who comes in must be able to open the task, and nobody hands work to others, or takes it from them, without the right to.
        var (was, now) = (PeopleOf(before), PeopleOf(after));
        var changed = now.Except(was).Concat(was.Except(now)).Select(one => one.UserId).Where(id => id != actor.UserId).ToHashSet();
        if (changed.Count > 0 && !actor.Has(TaskPermissions.Assign))
            throw Refuse("AccessDenied", F.AssigneeId, TaskRuleTexts.MayNotAssign);
        foreach (var id in now.Select(one => one.UserId).Except(was.Select(one => one.UserId)).Where(id => id != actor.UserId).Distinct())
        {
            var name = connection.Query<string>("""SELECT "DisplayName" FROM "Users" WHERE "UserId" = @id AND "IsActive" = 1""", new { id }).FirstOrDefault() ?? throw Refuse("NoSuchPerson", F.AssigneeId, TaskRuleTexts.NoSuchPerson);
            if (!actors.Of(connection, id).Has(TaskPermissions.View))
                throw Refuse("PersonCannotOpen", F.AssigneeId, TaskRuleTexts.PersonCannotOpen, name);
        }

        bool Fits(string visibility) => visibility switch
        {
            TaskVisibility.Private or TaskVisibility.People => true,
            _ when after.ProjectId is not null && place.Visibility == ProjectVisibility.Personal => false,
            TaskVisibility.Project => after.ProjectId is not null,
            TaskVisibility.Team => after.TeamId is not null,
            _ => true,
        };

        static IEnumerable<int> WorkersOf(TaskRow task) => new[] { task.OwnerId, task.AssigneeId }.OfType<int>().Concat(task.AssigneeIds!).Concat(task.ReviewerIds!);

        static List<(string Role, int UserId)> PeopleOf(TaskRow? task) => task is null ? [] :
        [
            ("owner", task.OwnerId!.Value), .. task.AssigneeId is int one ? [("first", one)] : Array.Empty<(string, int)>(),
            .. TaskLists.Roles.SelectMany(role => role.Value[task]!.Select(id => (role.Key, id))),
        ];
    }

    private void SettleStatus(IDbConnection connection, TaskRow? before, TaskRow after, Place place, bool isMoved)
    {
        var statuses = connection.Query<Status>($"""
            SELECT "StatusId", "WorkflowId", {Name("s")} AS "Name", "Category", "IsDefault" FROM "TaskStatuses" s WHERE "WorkflowId" = @WorkflowId OR "StatusId" = @old ORDER BY "Position", "StatusId"
            """, new { place.WorkflowId, old = before?.StatusId }).ToList();
        var own = statuses.Where(one => one.WorkflowId == place.WorkflowId).ToList();
        var first = own.Find(one => one.IsDefault) ?? own.First();
        // In another workflow it becomes what means the same there.
        var status = after.StatusId is null ? first
            : own.Find(one => one.StatusId == after.StatusId) ?? (isMoved ? own.Find(one => one.Category == before!.State) ?? first : throw Refuse("WrongStatus", F.StatusId, TaskRuleTexts.WrongStatus));
        if (before is not null && !isMoved && status.StatusId != before.StatusId && statuses.Find(one => one.StatusId == before.StatusId) is { } from && from.WorkflowId == place.WorkflowId)
        {
            var step = connection.Query<Step>("""SELECT "Needs"::text[] AS "Needs" FROM "TaskTransitions" WHERE "FromStatusId" = @a AND "ToStatusId" = @b""", new { a = from.StatusId, b = status.StatusId }).FirstOrDefault();
            if (step is null && place.OnlyListed)
                throw Refuse("WrongStep", F.StatusId, TaskRuleTexts.WrongStep, from.Name, status.Name);
            var missing = (step?.Needs ?? []).Select(F.FindFieldByPropertyName).OfType<Field>().Where(field => field.IsNull(after) || field.AsObject(after) is System.Collections.ICollection { Count: 0 }).ToList();
            if (missing.Count > 0)
                throw Refuse("StepNeeds", missing[0], TaskRuleTexts.StepNeeds, status.Name, string.Join(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar" ? "، " : ", ", missing.Select(field => field.GetTitle(texts))));
        }
        (after.StatusId, after.State) = (status.StatusId, status.Category);
        after.CompletedDate = status.Category != TaskState.Done ? null : before?.CompletedDate ?? clock.GetUtcNow().UtcDateTime;
    }

    private void SettleTags(TaskRow task)
    {
        var tags = (task.Tags ?? []).Select(tag => tag.TrimToNull()).OfType<string>().Distinct(StringComparer.Ordinal).ToList();
        if (tags.Count > MostTags || tags.Exists(tag => tag.Length > LongestTag))
            throw Refuse("TooManyTags", F.Tags, TaskRuleTexts.TooManyTags, MostTags, LongestTag);
        task.Tags = tags;
    }

    /// <summary>A subtask goes where the task above it went, also when the person who moves it does not see it.</summary>
    private void Follow(IUnitOfWork uow, TaskActor actor, int taskId, int? projectId)
    {
        var connection = uow.Connection;
        connection.Execute("""SELECT 1 FROM "Tasks" WHERE "TaskId" = @taskId FOR UPDATE""", new { taskId });
        var before = Read(connection, taskId)!;
        var after = Copy(before);
        (after.ProjectId, after.SectionId, after.MilestoneId) = (projectId, null, null);
        var place = SettlePlace();
        if ((projectId is null && after.Visibility == TaskVisibility.Project) || (place.Visibility == ProjectVisibility.Personal && after.Visibility is not (TaskVisibility.Private or TaskVisibility.People)))
            after.Visibility = TaskVisibility.People;
        SettleStatus(connection, before, after, place, isMoved: true);
        Store(connection, actor, before, after);
        Log(connection, AuditActions.Update, before, after);
        events.Tell(uow, actor, after, Differences(before, after));

        Place SettlePlace() => projectId is int id ? PlaceOf(connection, actor, id)
            : connection.Query<Place>("""SELECT "WorkflowId", "OnlyListed" FROM "TaskWorkflows" WHERE "CompanyId" = @CompanyId AND "IsDefault" """, new { actor.CompanyId }).Single();
    }

    private static void Store(IDbConnection connection, TaskActor actor, TaskRow before, TaskRow after)
    {
        var changed = Written.Concat(Worked).Where(field => field.IndexCompare(before, after) != 0).ToList();
        var values = Values(after, changed);
        values.Add("id", before.TaskId);
        values.Add("now", DateTime.UtcNow);
        values.Add("user", actor.UserId);
        var texts = "";
        if (changed.Contains(F.Description))
        {
            values.Add("text", RichText.TextOf(after.Description));
            texts = """, "DescriptionText" = @text""";
        }
        // Also when only a list changed: the version of the task counts for its lists.
        connection.Execute($"""
            UPDATE "Tasks" SET "UpdateDate" = @now, "UpdateUserId" = @user{texts}{string.Concat(changed.Select(field => $", \"{field.Name}\" = @{field.Name}"))} WHERE "TaskId" = @id
            """, values);
        WriteLists(connection, actor, before, after);
    }

    private static Dictionary<string, object?> Values(TaskRow task, IEnumerable<Field> fields)
    {
        var values = new Dictionary<string, object?>();
        foreach (var field in fields)
            values.Add(field.Name, field.AsObject(task));
        return values;
    }

    private static void WriteLists(IDbConnection connection, TaskActor actor, TaskRow? before, TaskRow after)
    {
        foreach (var (role, field) in TaskLists.Roles)
            TaskLists.WritePeople(connection, after.TaskId!.Value, role, [.. field[after]!.Except(OfBefore(field))], [.. OfBefore(field).Except(field[after]!)]);
        if (!(before?.Tags ?? []).SequenceEqual(after.Tags!))
            TaskLists.WriteTags(connection, actor, after.TaskId!.Value, after.Tags!);

        List<int> OfBefore(ListField<int> field) => before is null ? [] : field[before]!;
    }

    private static IEnumerable<(string Kind, TaskEventData Data)> Differences(TaskRow? before, TaskRow after)
    {
        if (before is not null)
        {
            if (before.StatusId != after.StatusId)
                yield return (TaskEventKinds.Status, new() { From = Text(before.StatusId), To = Text(after.StatusId), FromState = before.State, ToState = after.State });
            if (before.Priority != after.Priority)
                yield return (TaskEventKinds.Priority, new() { From = before.Priority, To = after.Priority });
            if (Due(before) != Due(after))
                yield return (TaskEventKinds.Due, new() { From = Due(before), To = Due(after) });
        }
        if (before?.AssigneeId != after.AssigneeId)
            yield return (TaskEventKinds.Assigned, new() { From = Text(before?.AssigneeId), To = Text(after.AssigneeId) });
        foreach (var (role, field) in TaskLists.Roles)
        {
            var (was, now) = (before is null ? [] : field[before]!, field[after]!);
            if (!was.Order().SequenceEqual(now.Order()))
                yield return (TaskEventKinds.People, new() { Role = role, Added = [.. now.Except(was)], Removed = [.. was.Except(now)] });
        }
        if (before is null)
            yield break;
        // The history says that a description changed. The audit log has the words.
        var changes = AuditLog.Compare(Named(before), Named(after)).Where(change => !Told.Any(field => field.PropertyName == change.Field) && change.Field is not (nameof(TaskRow.CompletedDate) or nameof(TaskRow.ArchivedDate)))
            .Select(change => change.Field == nameof(TaskRow.Description) ? new() { Field = change.Field, Type = FieldChange.Secret } : change)
            .Concat(FieldChange.OfList(nameof(TaskRow.Tags), before.Tags!, after.Tags!)).ToList();
        if (changes.Count > 0)
            yield return (TaskEventKinds.Changed, new() { Fields = changes });

        static string? Text(int? number) => number?.ToString(CultureInfo.InvariantCulture);
        static string? Due(TaskRow task) => task.DueDate is not { } day ? null
            : day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + (task.DueTime is { } time ? $"T{time} {task.TimeZone}" : "");
    }

    /// <summary>Without the names behind the keys: they are those of before the change, and in the history they would show a project to people who may not see it.</summary>
    private static TaskRow Named(TaskRow task)
    {
        var copy = task.Clone();
        foreach (var field in new Field[] { F.ProjectName, F.SectionName, F.MilestoneName, F.CategoryArabicName, F.StatusArabicName, F.OwnerName, F.AssigneeName, F.TeamArabicName })
            field.AsObject(copy, null);
        return copy;
    }

    /// <summary>The log is read by people who may not see private tasks. There it says that one changed and which fields, and never what they held.</summary>
    private void Log(IDbConnection connection, string action, TaskRow? before, TaskRow? after)
    {
        var stored = after is null ? null : Read(connection, after.TaskId!.Value);
        var task = stored ?? before!;
        var isPrivate = before?.Visibility == TaskVisibility.Private || stored?.Visibility == TaskVisibility.Private;
        var changes = AuditLog.Compare(before, stored).ToList();
        var names = isPrivate ? [] : NamesOf(connection, TaskLists.Roles.Values.SelectMany(field => new[] { before, stored }.OfType<TaskRow>().SelectMany(from => field[from]!)));
        foreach (var field in Lists)
            changes.AddRange(FieldChange.OfList(field.PropertyName!, Keys(field, before), Keys(field, stored)));
        log.Write(connection, action, task.GetFields().RowIdentifier, task.TaskId!.Value, isPrivate ? $"T-{task.TaskId}" : task.Title,
            isPrivate ? changes.DistinctBy(change => change.Field).Select(change => new FieldChange { Field = change.Field, Type = FieldChange.Secret }) : changes);

        Dictionary<string, string?> Keys(Field field, TaskRow? from) => from is null || field.AsObject(from) is not System.Collections.IEnumerable list ? []
            : list.Cast<object>().Select(one => Convert.ToString(one, CultureInfo.InvariantCulture)!).ToDictionary(key => key, key => ReferenceEquals(field, F.Tags) ? null : names.GetValueOrDefault(key));
    }

    private sealed class Person
    {
        public int UserId { get; set; }
        public string DisplayName { get; set; } = "";
    }

    /// <summary>Who a task can be given to: everybody who can open the tasks at all.</summary>
    internal static IReadOnlyList<PersonChoice> Choices(IDbConnection connection, Notices.NoticeStore people) =>
        [.. connection.Query<PersonChoice>("""SELECT "UserId", "DisplayName" AS "Name" FROM "Users" WHERE "UserId" = ANY(@ids) ORDER BY "DisplayName", "UserId" """, new { ids = people.PeopleWith(connection, TaskPermissions.View).ToArray() })];

    internal static Dictionary<string, string> NamesOf(IDbConnection connection, IEnumerable<int> people) =>
        connection.Query<Person>("""SELECT "UserId", "DisplayName" FROM "Users" WHERE "UserId" = ANY(@ids)""", new { ids = people.Distinct().ToArray() })
            .ToDictionary(one => one.UserId.ToString(CultureInfo.InvariantCulture), one => one.DisplayName);

    private static void LockTree(IDbConnection connection, TaskActor actor) =>
        connection.Execute("""SELECT pg_advisory_xact_lock(hashtext('Tasks.Tree'), @CompanyId)""", new { actor.CompanyId });

    /// <summary>Every task under this one, at any depth, in the order of their numbers.</summary>
    private static List<int> Below(IDbConnection connection, int taskId) => [.. connection.Query<int>("""
        WITH RECURSIVE below AS (
            SELECT "TaskId" FROM "Tasks" WHERE "ParentId" = @taskId
            UNION SELECT t."TaskId" FROM "Tasks" t JOIN below b ON t."ParentId" = b."TaskId")
        SELECT "TaskId" FROM below ORDER BY "TaskId"
        """, new { taskId })];

    private void CheckTree(IDbConnection connection, int taskId, int above)
    {
        if (above == taskId || Below(connection, taskId).Contains(above))
            throw Refuse("Circle", F.ParentId, TaskRuleTexts.Circle);
        var levels = connection.Query<int>("""
            WITH RECURSIVE up AS (SELECT "ParentId", 1 AS "Level" FROM "Tasks" WHERE "TaskId" = @above UNION ALL SELECT t."ParentId", u."Level" + 1 FROM "Tasks" t JOIN up u ON t."TaskId" = u."ParentId"),
            down AS (SELECT "TaskId", 1 AS "Level" FROM "Tasks" WHERE "TaskId" = @taskId UNION ALL SELECT t."TaskId", d."Level" + 1 FROM "Tasks" t JOIN down d ON t."ParentId" = d."TaskId")
            SELECT (SELECT max("Level") FROM up) + COALESCE((SELECT max("Level") FROM down), 1)
            """, new { above, taskId }).Single();
        if (levels > Deepest)
            throw Refuse("TooDeep", F.ParentId, TaskRuleTexts.TooDeep, Deepest);
    }

    private void MustHave(TaskActor actor, string right)
    {
        if (!actor.Has(right))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
    }

    private void MustBeOneOf<TValues>(StringField field, TaskRow task) where TValues : StringEnum
    {
        if (!StringEnum.GetValues<TValues>().Contains(field[task]))
            throw Refuse("WrongValue", field, TaskRuleTexts.WrongValue);
    }

    /// <summary>The name in the language of the request.</summary>
    internal static string Name(string alias) => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? $"""COALESCE({alias}."EnglishName", {alias}."ArabicName")""" : $"""{alias}."ArabicName" """;

    private ValidationError Refuse(string code, Field? field, LocalText text, params object[] parts) => new(code, field?.PropertyName, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
