using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.AspNetCore;
using Lozema.AspNetCore.Search;
using Npgsql;

namespace Lozema.Admin.Tasks;

/// <summary>The only place that writes projects, with their members, teams, sections and milestones.</summary>
public sealed class ProjectDesk(TaskActors actors, WorkflowDesk workflows, AuditLog log, ITextLocalizer texts, TimeProvider clock, IEnumerable<IProjectListener> listeners)
{
    public const int LongestName = 300, LongestPartName = 100, MostMembers = 500, MostParts = 100;

    private static readonly ProjectRow.RowFields F = ProjectRow.Fields;

    private static readonly Field[] Written =
    [
        F.Code, F.Name, F.Description, F.FolderId, F.WorkflowId, F.OwnerId, F.ManagerId, F.Visibility, F.Status, F.Priority, F.StartDate, F.TargetDate, F.EstimatedMinutes, F.ProgressBy, F.Progress, F.Color, F.Icon,
    ];

    private static readonly Field[] Lists = [F.Members, F.Teams, F.Sections, F.Milestones, F.Tags];

    private sealed class Part
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public DateOnly? DueDate { get; set; }
        public DateOnly? CompletedDate { get; set; }
    }

    public int Create(IUnitOfWork uow, TaskActor actor, ProjectRow wish)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        CheckNames(wish);
        var project = new ProjectRow
        {
            OwnerId = actor.UserId, Visibility = ProjectVisibility.Private, Status = ProjectStatus.Planned, Priority = TaskPriority.None, ProgressBy = ProgressBy.Tasks, Progress = 0, Color = 1, Icon = "list",
            Members = [], Teams = [], Sections = [], Milestones = [], Tags = [],
        };
        Take(wish, project);
        project.WorkflowId ??= uow.Connection.Query<int>("""SELECT "WorkflowId" FROM "TaskWorkflows" WHERE "CompanyId" = @CompanyId AND "IsDefault" """, new { actor.CompanyId }).Single();
        MayWrite(actor, project);
        // Somebody else as the owner of a new personal project would be a present that nobody asked for.
        if (project.OwnerId != actor.UserId && !actor.HasAll)
            throw Refuse("AccessDenied", F.OwnerId, TaskRuleTexts.OnlyOwner);
        Settle(uow.Connection, actor, null, project);

        var written = Written.Append(F.CompletedDate).Where(field => !field.IsNull(project)).ToList();
        var values = Values(project, written);
        values.Add("company", actor.CompanyId);
        values.Add("now", clock.GetUtcNow());
        values.Add("user", actor.UserId);
        project.ProjectId = Unique(() => uow.Connection.Query<int>($"""
            INSERT INTO "Projects" ("CompanyId", "InsertDate", "InsertUserId", {string.Join(", ", written.Select(field => $"\"{field.Name}\""))})
            VALUES (@company, @now, @user, {string.Join(", ", written.Select(field => "@" + field.Name))}) RETURNING "ProjectId"
            """, values).Single());
        WriteLists(uow.Connection, actor, project);
        Log(uow.Connection, AuditActions.Insert, null, Read(uow.Connection, project.ProjectId.Value));
        TellJoined(uow, actor, null, project);
        return project.ProjectId.Value;
    }

    public void Update(IUnitOfWork uow, TaskActor actor, int projectId, ProjectRow wish, int? version)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        CheckNames(wish);
        var before = Managed(uow.Connection, actor, projectId);
        if (version is null)
            throw DataValidation.RequiredError(F.Version, texts);
        if (version != before.Version)
            throw DataValidation.ConcurrencyConflictError(texts);
        if (before.ArchivedDate is not null)
            throw Refuse("ProjectIsArchived", null, TaskRuleTexts.ProjectIsArchived);
        var after = before.Clone();
        foreach (var field in Lists)
            field.AsObject(after, field.AsObject(before));
        Take(wish, after);
        MayWrite(actor, after);
        if (after.OwnerId != before.OwnerId && before.OwnerId != actor.UserId && !actor.HasAll)
            throw Refuse("AccessDenied", F.OwnerId, TaskRuleTexts.OnlyOwner);
        Settle(uow.Connection, actor, before, after);

        var changed = Written.Append(F.CompletedDate).Where(field => field.IndexCompare(before, after) != 0).ToList();
        var values = Values(after, changed);
        values.Add("id", projectId);
        values.Add("now", clock.GetUtcNow());
        values.Add("user", actor.UserId);
        Unique(() => uow.Connection.Execute($"""
            UPDATE "Projects" SET "UpdateDate" = @now, "UpdateUserId" = @user{string.Concat(changed.Select(field => $", \"{field.Name}\" = @{field.Name}"))} WHERE "ProjectId" = @id
            """, values));
        WriteLists(uow.Connection, actor, after);
        Log(uow.Connection, AuditActions.Update, before, Read(uow.Connection, projectId));
        TellJoined(uow, actor, before, after);
    }

    private void TellJoined(IUnitOfWork uow, TaskActor actor, ProjectRow? before, ProjectRow after)
    {
        if (PeopleOf(after).Except(PeopleOf(before)).ToList() is { Count: > 0 } joined)
            foreach (var listener in listeners)
                listener.Joined(uow, actor, after.ProjectId!.Value, joined);

        static IEnumerable<int> PeopleOf(ProjectRow? project) => project is null ? [] : new[] { project.OwnerId, project.ManagerId }.OfType<int>().Concat(project.Members!.Select(one => one.UserId));
    }

    /// <summary>Another workflow. Every task gets the status that takes the place of its own one, also a task that this person does not see.</summary>
    public void SetWorkflow(IUnitOfWork uow, TaskActor actor, int projectId, int workflowId, IReadOnlyDictionary<int, int>? replace, int? version)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        // Whoever changes a task holds it and then asks for its project, so the tasks come first here as well.
        if (TaskAccess.LevelOf(uow.Connection, actor, projectId) >= ProjectLevel.Manager)
            uow.Connection.Execute("""SELECT 1 FROM "Tasks" WHERE "ProjectId" = @projectId ORDER BY "TaskId" FOR UPDATE""", new { projectId });
        var before = Managed(uow.Connection, actor, projectId);
        if (version is null)
            throw DataValidation.RequiredError(F.Version, texts);
        if (version != before.Version)
            throw DataValidation.ConcurrencyConflictError(texts);
        if (before.ArchivedDate is not null)
            throw Refuse("ProjectIsArchived", null, TaskRuleTexts.ProjectIsArchived);
        if (before.WorkflowId == workflowId)
            return;
        if (!uow.Connection.Query<int>("""SELECT 1 FROM "TaskWorkflows" WHERE "WorkflowId" = @workflowId AND "CompanyId" = @CompanyId FOR SHARE""", new { workflowId, actor.CompanyId }).Any())
            throw Wrong(F.WorkflowId);
        var now = clock.GetUtcNow();
        workflows.Rehome(uow.Connection, actor, "t.\"ProjectId\" = @scope", projectId, workflowId, replace, now);
        uow.Connection.Execute("""UPDATE "Projects" SET "WorkflowId" = @workflowId, "UpdateDate" = @now, "UpdateUserId" = @user WHERE "ProjectId" = @projectId""", new { projectId, workflowId, now, user = actor.UserId });
        Log(uow.Connection, AuditActions.Update, before, Read(uow.Connection, projectId));
    }

    /// <summary>Its tasks stay as they are and can only be read until the project comes back.</summary>
    public void SetArchived(IUnitOfWork uow, TaskActor actor, int projectId, bool isArchived)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var before = Managed(uow.Connection, actor, projectId);
        if (before.ArchivedDate is not null == isArchived)
            return;
        var now = clock.GetUtcNow();
        uow.Connection.Execute("""UPDATE "Projects" SET "ArchivedDate" = @at, "ArchivedUserId" = @by, "UpdateDate" = @now, "UpdateUserId" = @user WHERE "ProjectId" = @projectId""",
            new { projectId, at = isArchived ? now : (DateTimeOffset?)null, by = isArchived ? actor.UserId : (int?)null, now, user = actor.UserId });
        Log(uow.Connection, AuditActions.Update, before, Read(uow.Connection, projectId));
    }

    /// <summary>With its lists. Null when it does not exist for this person.</summary>
    public static ProjectRow? Seen(IDbConnection connection, TaskActor actor, int projectId) => TaskAccess.LevelOf(connection, actor, projectId) is null ? null : Read(connection, projectId);

    /// <summary>Locks the project, for somebody who manages it.</summary>
    internal ProjectRow Managed(IDbConnection connection, TaskActor actor, int projectId)
    {
        connection.Execute("""SELECT 1 FROM "Projects" WHERE "ProjectId" = @projectId FOR UPDATE""", new { projectId });
        var level = TaskAccess.LevelOf(connection, actor, projectId) ?? throw Refuse("EntityNotFound", null, TaskRuleTexts.NoSuchProject);
        var project = Read(connection, projectId)!;
        if (level < ProjectLevel.Manager)
            throw Refuse("AccessDenied", null, TaskRuleTexts.NotYourProject);
        MayWrite(actor, project);
        return project;
    }

    private static ProjectRow? Read(IDbConnection connection, int projectId)
    {
        var project = connection.TryFirst<ProjectRow>(query => query.SelectTableFields().Select(F.FolderName, F.WorkflowArabicName, F.OwnerName, F.ManagerName).Where(F.ProjectId == projectId));
        if (project is null)
            return null;
        project.Members = [.. connection.Query<ProjectMember>("""SELECT m."UserId", m."Role", u."DisplayName" AS "Name" FROM "ProjectMembers" m JOIN "Users" u USING ("UserId") WHERE m."ProjectId" = @projectId ORDER BY u."DisplayName", m."UserId" """, new { projectId })];
        project.Teams = [.. connection.Query<ProjectTeam>($"""SELECT m."TeamId", m."Role", {TaskDesk.Name("t")} AS "Name" FROM "ProjectTeams" m JOIN "Teams" t USING ("TeamId") WHERE m."ProjectId" = @projectId ORDER BY t."ArabicName" """, new { projectId })];
        project.Sections = Parts("""SELECT "SectionId" AS "Id", "Name" FROM "ProjectSections" WHERE "ProjectId" = @projectId ORDER BY "Position", "SectionId" """);
        project.Milestones = Parts("""SELECT "MilestoneId" AS "Id", "Name", "DueDate", "CompletedDate" FROM "ProjectMilestones" WHERE "ProjectId" = @projectId ORDER BY "Position", "MilestoneId" """);
        project.Tags = [.. connection.Query<string>("""SELECT t."Name" FROM "ProjectTagLinks" l JOIN "TaskTags" t USING ("TagId") WHERE l."ProjectId" = @projectId ORDER BY t."Name" """, new { projectId })];
        return project;

        List<ProjectPart> Parts(string query) => [.. connection.Query<Part>(query, new { projectId }).Select(part => new ProjectPart { Id = part.Id, Name = part.Name, DueDate = part.DueDate, CompletedDate = part.CompletedDate })];
    }

    private static void Take(ProjectRow wish, ProjectRow project)
    {
        foreach (var field in Written.Concat(Lists).Where(field => wish.IsAssigned(field)))
            field.AsObject(project, field.AsObject(wish));
    }

    private static void CheckNames(ProjectRow wish)
    {
        if (F.FirstOrDefault(field => wish.IsAssigned(field) && !Written.Contains(field) && !Lists.Contains(field) && !ReferenceEquals(field, F.ProjectId) && !ReferenceEquals(field, F.Version)) is { } other)
            throw new ValidationError("ReadOnly", other.PropertyName, $"{other.PropertyName} cannot be written.");
    }

    /// <summary>Everybody who adds tasks may have a personal project. One for others needs the right for projects.</summary>
    private void MayWrite(TaskActor actor, ProjectRow project)
    {
        if (!actor.HasAll && !actor.Has(project.Visibility == ProjectVisibility.Personal ? TaskPermissions.Create : TaskPermissions.Projects))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
    }

    private void Settle(IDbConnection connection, TaskActor actor, ProjectRow? before, ProjectRow after)
    {
        after.Code = after.Code.TrimToNull()?.ToUpperInvariant();
        if (after.Code is not { Length: >= 2 and <= 10 } code || !char.IsAsciiLetterUpper(code[0]) || !code.All(sign => char.IsAsciiLetterUpper(sign) || char.IsAsciiDigit(sign)))
            throw Refuse("WrongCode", F.Code, TaskRuleTexts.WrongCode);
        after.Name = after.Name.TrimToNull();
        if (after.Name is null || after.Name.Length > LongestName)
            throw Refuse("NameNeeded", F.Name, TaskRuleTexts.NameNeeded, LongestName);
        if (after.Description?.Length > TaskDesk.LongestText)
            throw Wrong(F.Description);
        after.Description = RichText.Clean(after.Description);
        MustBeOneOf<ProjectVisibility>(F.Visibility, after);
        MustBeOneOf<ProjectStatus>(F.Status, after);
        MustBeOneOf<TaskPriority>(F.Priority, after);
        MustBeOneOf<ProgressBy>(F.ProgressBy, after);
        if (after.StartDate > after.TargetDate)
            throw Refuse("WrongDates", F.TargetDate, TaskRuleTexts.WrongDates);
        if (after.EstimatedMinutes is < 0 or > TaskDesk.MostMinutes * 10)
            throw Wrong(F.EstimatedMinutes);
        if (after.Progress is not (>= 0 and <= 100))
            throw Wrong(F.Progress);
        if (after.Color is not (>= 1 and <= 5))
            throw Wrong(F.Color);
        if (after.Icon is null || !LozemaIcons.Has(after.Icon))
            throw Wrong(F.Icon);
        if (after.FolderId is int folder && !connection.Query<int>("""SELECT 1 FROM "ProjectFolders" WHERE "FolderId" = @folder AND "CompanyId" = @CompanyId""", new { folder, actor.CompanyId }).Any())
            throw Wrong(F.FolderId);
        if (after.WorkflowId != before?.WorkflowId)
        {
            if (after.WorkflowId is not int workflow || !connection.Query<int>("""SELECT 1 FROM "TaskWorkflows" WHERE "WorkflowId" = @workflow AND "CompanyId" = @CompanyId""", new { workflow, actor.CompanyId }).Any())
                throw Wrong(F.WorkflowId);
            if (before is not null && connection.Query<int>("""SELECT 1 FROM "Tasks" WHERE "ProjectId" = @ProjectId LIMIT 1""", new { before.ProjectId }).Any())
                throw Refuse("WorkflowInUse", F.WorkflowId, TaskRuleTexts.WorkflowInUse);
        }
        SettlePeople(connection, actor, before, after);
        after.Sections = PartsOf(F.Sections, after, before);
        after.Milestones = PartsOf(F.Milestones, after, before);
        after.Tags = [.. (after.Tags ?? []).Select(tag => tag.TrimToNull()).OfType<string>().Distinct(StringComparer.Ordinal)];
        if (after.Tags.Count > TaskDesk.MostTags || after.Tags.Exists(tag => tag.Length > TaskDesk.LongestTag))
            throw Refuse("TooManyTags", F.Tags, TaskRuleTexts.TooManyTags, TaskDesk.MostTags, TaskDesk.LongestTag);
        after.CompletedDate = after.Status != ProjectStatus.Done ? null : before?.CompletedDate ?? DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
    }

    private void SettlePeople(IDbConnection connection, TaskActor actor, ProjectRow? before, ProjectRow after)
    {
        var (members, teams) = (after.Members ??= [], after.Teams ??= []);
        if (members.Count + teams.Count > MostMembers || members.DistinctBy(one => one.UserId).Count() != members.Count || teams.DistinctBy(one => one.TeamId).Count() != teams.Count
            || members.Select(one => one.Role).Concat(teams.Select(one => one.Role)).Any(role => role is null || !StringEnum.GetValues<ProjectRole>().Contains(role)))
            throw Refuse("NoSuchMember", F.Members, TaskRuleTexts.NoSuchMember);
        if (after.OwnerId is null)
            throw Wrong(F.OwnerId);
        if (after.Visibility == ProjectVisibility.Personal)
        {
            if (members.Count > 0 || teams.Count > 0 || (after.ManagerId is not null && after.ManagerId != after.OwnerId))
                throw Refuse("PersonalStays", F.Visibility, TaskRuleTexts.PersonalStays);
            if (before is not null && before.Visibility != ProjectVisibility.Personal
                && connection.Query<int>($"""SELECT 1 FROM "Tasks" WHERE "ProjectId" = @ProjectId AND "Visibility" NOT IN ('{TaskVisibility.Private}', '{TaskVisibility.People}') LIMIT 1""", new { before.ProjectId }).Any())
                throw Refuse("SharedTasks", F.Visibility, TaskRuleTexts.SharedTasks);
        }
        var known = before is null ? [] : new[] { before.OwnerId, before.ManagerId }.OfType<int>().Concat(before.Members!.Select(one => one.UserId)).ToHashSet();
        foreach (var id in new[] { after.OwnerId, after.ManagerId }.OfType<int>().Concat(members.Select(one => one.UserId)).Distinct().Where(id => id != actor.UserId && !known.Contains(id)))
        {
            var name = connection.Query<string>("""SELECT "DisplayName" FROM "Users" WHERE "UserId" = @id AND "IsActive" = 1""", new { id }).FirstOrDefault() ?? throw Refuse("NoSuchPerson", F.Members, TaskRuleTexts.NoSuchPerson);
            if (!actors.Of(connection, id).Has(TaskPermissions.View))
                throw Refuse("PersonCannotOpen", F.Members, TaskRuleTexts.PersonCannotOpen, name);
        }
        var others = teams.Select(one => one.TeamId).Except((before?.Teams ?? []).Select(one => one.TeamId)).ToArray();
        if (connection.Query<int>("""SELECT count(*)::int FROM "Teams" WHERE "TeamId" = ANY(@others) AND "CompanyId" = @CompanyId AND "IsActive" = 1""", new { others, actor.CompanyId }).Single() != others.Length)
            throw Refuse("NoSuchTeam", F.Teams, TaskRuleTexts.NoSuchTeam);
    }

    private List<ProjectPart> PartsOf(ListField<ProjectPart> field, ProjectRow after, ProjectRow? before)
    {
        var parts = field[after] ?? [];
        var known = before is null ? [] : field[before]!.Select(part => part.Id).ToHashSet();
        foreach (var part in parts)
        {
            part.Name = part.Name.TrimToNull();
            if (part.Name is null || part.Name.Length > LongestPartName)
                throw Refuse("NameNeeded", field, TaskRuleTexts.NameNeeded, LongestPartName);
            if (part.Id is not null && !known.Remove(part.Id))
                throw Wrong(field);
        }
        return parts.Count > MostParts ? throw Wrong(field) : parts.DistinctBy(part => part.Name).Count() != parts.Count ? throw Refuse("NameTaken", field, TaskRuleTexts.NameTaken) : parts;
    }

    private void WriteLists(IDbConnection connection, TaskActor actor, ProjectRow project)
    {
        var id = project.ProjectId!.Value;
        connection.Execute("""DELETE FROM "ProjectMembers" WHERE "ProjectId" = @id""", new { id });
        connection.Execute("""INSERT INTO "ProjectMembers" ("ProjectId", "UserId", "Role") SELECT @id, * FROM unnest(@people, @roles)""", new { id, people = project.Members!.Select(one => one.UserId).ToArray(), roles = project.Members!.Select(one => one.Role!).ToArray() });
        connection.Execute("""DELETE FROM "ProjectTeams" WHERE "ProjectId" = @id""", new { id });
        connection.Execute("""INSERT INTO "ProjectTeams" ("ProjectId", "TeamId", "Role") SELECT @id, * FROM unnest(@teams, @roles)""", new { id, teams = project.Teams!.Select(one => one.TeamId).ToArray(), roles = project.Teams!.Select(one => one.Role!).ToArray() });
        Write("ProjectSections", "SectionId", project.Sections!, hasDates: false);
        Write("ProjectMilestones", "MilestoneId", project.Milestones!, hasDates: true);
        connection.Execute("""DELETE FROM "ProjectTagLinks" WHERE "ProjectId" = @id""", new { id });
        foreach (var name in project.Tags!.Order(StringComparer.Ordinal))
        {
            connection.Execute("""INSERT INTO "TaskTags" ("CompanyId", "Name") VALUES (@CompanyId, @name) ON CONFLICT DO NOTHING""", new { actor.CompanyId, name });
            connection.Execute($"""
                INSERT INTO "ProjectTagLinks" ("ProjectId", "TagId") SELECT @id, "TagId" FROM "TaskTags" WHERE "CompanyId" = @CompanyId AND {ArabicSearch.TextFunction}("Name") = {ArabicSearch.TextFunction}(@name) ON CONFLICT DO NOTHING
                """, new { actor.CompanyId, id, name });
        }

        void Write(string table, string key, List<ProjectPart> parts, bool hasDates)
        {
            connection.Execute($"""DELETE FROM "{table}" WHERE "ProjectId" = @id AND "{key}" <> ALL(@kept)""", new { id, kept = parts.Select(part => part.Id).OfType<int>().ToArray() });
            // Two that swap their names would meet halfway.
            connection.Execute($"""UPDATE "{table}" SET "Name" = '#' || "{key}" WHERE "ProjectId" = @id""", new { id });
            for (var i = 0; i < parts.Count; i++)
            {
                var values = new { id, part = parts[i].Id, name = parts[i].Name, position = i + 1, due = parts[i].DueDate, done = parts[i].CompletedDate };
                Unique(() => connection.Execute(parts[i].Id is null
                    ? $"""INSERT INTO "{table}" ("ProjectId", "Name", "Position"{(hasDates ? ", \"DueDate\", \"CompletedDate\"" : "")}) VALUES (@id, @name, @position{(hasDates ? ", @due, @done" : "")})"""
                    : $"""UPDATE "{table}" SET "Name" = @name, "Position" = @position{(hasDates ? ", \"DueDate\" = @due, \"CompletedDate\" = @done" : "")} WHERE "{key}" = @part""", values));
            }
        }
    }

    private static Dictionary<string, object?> Values(ProjectRow project, IEnumerable<Field> fields) => fields.ToDictionary(field => field.Name, field => (object?)field.AsObject(project));

    /// <summary>Two people may choose the same code or name at once. Then only the database knows it.</summary>
    private T Unique<T>(Func<T> write)
    {
        try
        {
            return write();
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw error.ConstraintName == "UQ_Projects_Code" ? Refuse("CodeTaken", F.Code, TaskRuleTexts.CodeTaken) : Refuse("NameTaken", F.Name, TaskRuleTexts.NameTaken);
        }
    }

    /// <summary>A personal project is written into the log as a private task is.</summary>
    private void Log(IDbConnection connection, string action, ProjectRow? before, ProjectRow? after)
    {
        var isPrivate = before?.Visibility == ProjectVisibility.Personal || after?.Visibility == ProjectVisibility.Personal;
        var changes = AuditLog.Compare(before, after)
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.Members), Of(before?.Members, one => one.UserId, one => $"{one.Name} · {one.Role}"), Of(after?.Members, one => one.UserId, one => $"{one.Name} · {one.Role}")))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.MemberTeams), Of(before?.Teams, one => one.TeamId, one => $"{one.Name} · {one.Role}"), Of(after?.Teams, one => one.TeamId, one => $"{one.Name} · {one.Role}")))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.Sections), (before?.Sections ?? []).Select(one => one.Name!), (after?.Sections ?? []).Select(one => one.Name!)))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.Milestones), (before?.Milestones ?? []).Select(one => $"{one.Name} {one.DueDate:yyyy-MM-dd}".Trim()), (after?.Milestones ?? []).Select(one => $"{one.Name} {one.DueDate:yyyy-MM-dd}".Trim())))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.Tags), before?.Tags ?? [], after?.Tags ?? [])).ToList();
        var project = after ?? before!;
        log.Write(connection, action, project.GetFields().RowIdentifier, project.ProjectId!.Value, isPrivate ? $"#{project.ProjectId}" : project.Name,
            isPrivate ? changes.DistinctBy(change => change.Field).Select(change => new FieldChange { Field = change.Field, Type = FieldChange.Secret }) : changes);

        // The role is part of the key, so that a change of it is written as well.
        static Dictionary<string, string?> Of<T>(IEnumerable<T>? list, Func<T, int> key, Func<T, string> name) => (list ?? []).ToDictionary(one => $"{key(one)} {name(one)[(name(one).LastIndexOf(' ') + 1)..]}", one => (string?)name(one));
    }

    private void MustBeOneOf<TValues>(StringField field, ProjectRow project) where TValues : StringEnum
    {
        if (!StringEnum.GetValues<TValues>().Contains(field[project]))
            throw Wrong(field);
    }

    private ValidationError Wrong(Field field) => Refuse("WrongValue", field, TaskRuleTexts.WrongValue);

    private ValidationError Refuse(string code, Field? field, LocalText text, params object[] parts) => new(code, field?.PropertyName, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
