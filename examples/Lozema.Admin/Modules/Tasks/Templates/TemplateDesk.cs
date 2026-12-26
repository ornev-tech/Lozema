using System.Data;
using System.Text.Json;
using System.Text.Json.Serialization;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

public sealed class TemplateInfo
{
    public int TemplateId { get; set; }
    /// <summary>One of <see cref="TemplateKind"/>.</summary>
    public string? Kind { get; set; }
    public string? Name { get; set; }
    public string? Note { get; set; }
    public bool IsShared { get; set; }
    /// <summary>False when it may never be shared, because it was taken from tasks that its owner could not show to others.</summary>
    public bool MayShare { get; set; }
    public int OwnerId { get; set; }
    public string? OwnerName { get; set; }
    /// <summary>How many tasks it makes.</summary>
    public int Tasks { get; set; }
    public int Version { get; set; }
    /// <summary>Whether the reader may change it.</summary>
    public bool MayEdit { get; set; }
}

/// <summary>For a task the first plan is the task and the others are under it. For a project the tasks are inside the project.</summary>
public sealed class TemplateContent
{
    public List<TaskPlan>? Tasks { get; set; }
    public ProjectPlan? Project { get; set; }
}

public sealed class TemplateWish
{
    public string? Kind { get; set; }
    public string? Name { get; set; }
    public string? Note { get; set; }
    public bool? IsShared { get; set; }
    public TemplateContent? Content { get; set; }
}

/// <summary>
/// Keeps templates. A template has an owner; one that is shared is read by everybody who opens the tasks. So what goes into a shared one
/// from existing tasks is only what its maker could have shown to everybody anyway.
/// </summary>
public sealed class TemplateDesk(TaskPlans plans, AuditLog log, IEnumerable<ITaskPlanPart> parts, ITextLocalizer texts, TimeProvider clock)
{
    /// <summary>In signs of the stored text.</summary>
    public const int Largest = 2_000_000;
    private const int LongestName = 100, LongestNote = 300, Furthest = 3650;

    private static readonly JsonSerializerOptions Form = new() { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private readonly HashSet<string> known = [.. parts.Select(part => part.Key)];

    private static string Sees(TaskActor actor) => $"""(p."CompanyId" = {actor.CompanyId} AND (p."OwnerId" = {actor.UserId} OR p."IsShared"))""";

    public static IReadOnlyList<TemplateInfo> List(IDbConnection connection, TaskActor actor, int? templateId = null)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var list = connection.Query<TemplateInfo>($"""
            SELECT p."TemplateId", p."Kind", p."Name", p."Note", p."IsShared", p."MayShare", p."OwnerId", u."DisplayName" AS "OwnerName", p."Version",
                COALESCE(jsonb_array_length(COALESCE(p."Content"->'Tasks', p."Content"->'Project'->'Tasks')), 0) AS "Tasks"
            FROM "TaskTemplates" p JOIN "Users" u ON u."UserId" = p."OwnerId" WHERE {Sees(actor)} AND (@templateId::int IS NULL OR p."TemplateId" = @templateId) ORDER BY p."Name", p."TemplateId"
            """, new { templateId }).ToList();
        foreach (var one in list)
            one.MayEdit = actor.Has(one.IsShared ? TemplatePermissions.Share : TaskPermissions.Create);
        return list;
    }

    public (TemplateInfo Info, TemplateContent Content) Read(IDbConnection connection, TaskActor actor, int templateId)
    {
        var info = List(connection, actor, templateId) is [var only] ? only : throw Refuse("EntityNotFound", null, TemplateTexts.NoSuchTemplate);
        return (info, JsonSerializer.Deserialize<TemplateContent>(connection.Query<string>("""SELECT "Content"::text FROM "TaskTemplates" WHERE "TemplateId" = @templateId""", new { templateId }).Single(), Form)!);
    }

    /// <summary>A new one, or a change of what the wish names.</summary>
    /// <param name="mayShare">False for content that its maker may not show to others.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? templateId, TemplateWish wish, int? version, bool mayShare = true)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var connection = uow.Connection;
        var before = templateId is int id ? Locked(connection, actor, id) : null;
        if (before is not null && version is null)
            throw new ValidationError("Required", nameof(TemplateInfo.Version), "Send the Version that was changed.");
        if (before is not null && version != before.Version)
            throw DataValidation.ConcurrencyConflictError(texts);
        var (kind, name, note, isShared) = (before?.Kind ?? wish.Kind, wish.Name.TrimToNull() ?? before?.Name, wish.Note is null ? before?.Note : wish.Note.TrimToNull(), wish.IsShared ?? before?.IsShared ?? false);
        // Sharing it, and changing or closing what others use, both need the right.
        if (!actor.Has(isShared || before?.IsShared == true ? TemplatePermissions.Share : TaskPermissions.Create))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        if (name is null || name.Length > LongestName)
            throw Refuse("NameNeeded", nameof(TemplateWish.Name), TaskRuleTexts.NameNeeded, LongestName);
        if (note?.Length > LongestNote || kind is null || !StringEnum.GetValues<TemplateKind>().Contains(kind) || (before is not null && wish.Kind is not null && wish.Kind != kind))
            throw Refuse("WrongValue", note?.Length > LongestNote ? nameof(TemplateWish.Note) : nameof(TemplateWish.Kind), TaskRuleTexts.WrongValue);
        mayShare = before?.MayShare ?? mayShare;
        if (isShared && !mayShare)
            throw Refuse("TemplateStaysOwn", nameof(TemplateWish.IsShared), TemplateTexts.TemplateStaysOwn);
        string? content = null;
        if (before is null || wish.Content is not null)
        {
            Settle(kind, wish.Content ??= new());
            content = JsonSerializer.Serialize(wish.Content, Form);
            if (content.Length > Largest)
                throw Wrong("Content");
        }

        var values = new { id = templateId, actor.CompanyId, kind, name, note, isShared, mayShare, content, now = clock.GetUtcNow(), actor.UserId };
        if (before is null)
            templateId = connection.Query<int>("""
                INSERT INTO "TaskTemplates" ("CompanyId", "Kind", "Name", "Note", "OwnerId", "IsShared", "MayShare", "Content", "InsertDate", "InsertUserId")
                VALUES (@CompanyId, @kind, @name, @note, @UserId, @isShared, @mayShare, @content::jsonb, @now, @UserId) RETURNING "TemplateId"
                """, values).Single();
        else
            connection.Execute("""
                UPDATE "TaskTemplates" SET "Name" = @name, "Note" = @note, "IsShared" = @isShared, "Content" = COALESCE(@content::jsonb, "Content"), "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "TemplateId" = @id
                """, values);
        Log(connection, before is null ? AuditActions.Insert : AuditActions.Update, before, new() { TemplateId = templateId!.Value, Kind = kind, Name = name, Note = note, IsShared = isShared }, content is not null);
        return templateId.Value;
    }

    public void Delete(IUnitOfWork uow, TaskActor actor, int templateId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var before = Locked(uow.Connection, actor, templateId);
        if (!before.MayEdit)
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        uow.Connection.Execute("""DELETE FROM "TaskTemplates" WHERE "TemplateId" = @templateId""", new { templateId });
        Log(uow.Connection, AuditActions.Delete, before, null, false);
    }

    /// <summary>Makes the task or the project. The template stands behind what the person chose.</summary>
    /// <param name="begins">The day from which its days are counted. Without one the new tasks have no days.</param>
    public PlanResult Use(IUnitOfWork uow, TaskActor actor, int templateId, TaskRow? task, ProjectRow? project, DateOnly? begins)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var (info, content) = Read(uow.Connection, actor, templateId);
        // The request says which of both it expects, so that a page never opens a project as a task.
        if (info.Kind == TemplateKind.Project != project is not null)
            throw Refuse("WrongValue", nameof(TemplateInfo.Kind), TaskRuleTexts.WrongValue);
        return info.Kind == TemplateKind.Project ? plans.MakeProject(uow, actor, content.Project!, project!, begins) : plans.MakeTask(uow, actor, content.Tasks!, task ?? new(), begins);
    }

    private TemplateInfo Locked(IDbConnection connection, TaskActor actor, int templateId)
    {
        connection.Execute("""SELECT 1 FROM "TaskTemplates" WHERE "TemplateId" = @templateId FOR UPDATE""", new { templateId });
        return List(connection, actor, templateId) is [var one] ? one : throw Refuse("EntityNotFound", null, TemplateTexts.NoSuchTemplate);
    }

    /// <summary>
    /// What could not be used at all is refused when it is written. Who may see, change or assign what is asked again when it is used, by
    /// <see cref="TaskDesk"/> and for the person who uses it.
    /// </summary>
    private void Settle(string kind, TemplateContent content)
    {
        if (kind == TemplateKind.Task ? content.Tasks is null || content.Project is not null : content.Project is null || content.Tasks is not null)
            throw Wrong("Content");
        var (sections, milestones) = (new HashSet<int>(), new HashSet<int>());
        if (content.Project is { } project)
        {
            Known<ProjectVisibility>(project.Visibility, nameof(project.Visibility));
            Known<TaskPriority>(project.Priority, nameof(project.Priority));
            Known<ProgressBy>(project.ProgressBy, nameof(project.ProgressBy));
            project.Description = Cleaned(project.Description);
            Near(project.TargetDay, nameof(project.TargetDay));
            Named(project.Sections, sections, nameof(project.Sections));
            Named(project.Milestones, milestones, nameof(project.Milestones));
            if (project.Members.Count + project.Teams.Count > ProjectDesk.MostMembers)
                throw Wrong(nameof(project.Members));
            Tagged(project.Tags);
            project.Parts = Mine(project.Parts);
        }
        var tasks = content.Tasks ?? content.Project!.Tasks;
        if (content.Tasks is not null && tasks.Count == 0)
            throw Refuse("EmptyTemplate", "Content", TemplateTexts.EmptyTemplate);
        if (tasks.Count > TaskPlans.MostTasks)
            throw Refuse("TooManyTasks", "Content", ProjectRuleTexts.TooManyTasks, TaskPlans.MostTasks);
        var before = new HashSet<int>();
        foreach (var task in tasks)
        {
            task.Title = task.Title.TrimToNull();
            if (task.Title is null || task.Title.Length > TaskDesk.LongestTitle)
                throw Refuse("TitleNeeded", nameof(task.Title), TaskRuleTexts.TitleNeeded, TaskDesk.LongestTitle);
            // The task above stands before it. In the template of one task everything is under that one.
            if (task.ParentKey is int above ? !before.Contains(above) : content.Tasks is not null && before.Count > 0)
                throw Wrong(nameof(task.ParentKey));
            if (!before.Add(task.Key))
                throw Wrong(nameof(task.Key));
            if ((task.SectionKey is int section && !sections.Contains(section)) || (task.MilestoneKey is int milestone && !milestones.Contains(milestone)))
                throw Wrong(nameof(task.SectionKey));
            Known<TaskKind>(task.Kind, nameof(task.Kind));
            Known<TaskPriority>(task.Priority, nameof(task.Priority));
            Known<TaskVisibility>(task.Visibility, nameof(task.Visibility));
            task.Description = Cleaned(task.Description);
            Near(task.StartDay, nameof(task.StartDay));
            Near(task.DueDay, nameof(task.DueDay));
            if (task.StartDay > task.DueDay)
                throw Refuse("WrongDates", nameof(task.DueDay), TaskRuleTexts.WrongDates);
            if ((task.StartTime is not null && task.StartDay is null) || (task.DueTime is not null && task.DueDay is null))
                throw Refuse("WrongTime", nameof(task.DueTime), TaskRuleTexts.WrongTime);
            if (new[] { task.StartTime, task.DueTime }.Any(time => time is not null && !TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)))
                throw Wrong(nameof(task.DueTime));
            if (task.EstimatedMinutes is < 0 or > TaskDesk.MostMinutes)
                throw Wrong(nameof(task.EstimatedMinutes));
            if (task.AssigneeIds.Count > TaskDesk.MostPeople || task.ReviewerIds.Count > TaskDesk.MostPeople)
                throw Wrong(nameof(task.AssigneeIds));
            Tagged(task.Tags);
            task.Parts = Mine(task.Parts);
        }

        void Known<TValues>(string? value, string field) where TValues : StringEnum
        {
            if (value is not null && !StringEnum.GetValues<TValues>().Contains(value))
                throw Wrong(field);
        }

        void Near(int? day, string field)
        {
            if (day is < -Furthest or > Furthest)
                throw Wrong(field);
        }

        string? Cleaned(string? text) => text?.Length > TaskDesk.LongestText ? throw Wrong(nameof(TaskPlan.Description)) : RichText.Clean(text);

        void Tagged(List<string> tags)
        {
            if (tags.Count > TaskDesk.MostTags || tags.Exists(tag => tag is null || tag.Length > TaskDesk.LongestTag))
                throw Refuse("TooManyTags", nameof(TaskPlan.Tags), TaskRuleTexts.TooManyTags, TaskDesk.MostTags, TaskDesk.LongestTag);
        }

        void Named(List<PlannedPart> list, HashSet<int> keys, string field)
        {
            foreach (var part in list)
            {
                part.Name = part.Name.TrimToNull();
                if (part.Name is null || part.Name.Length > ProjectDesk.LongestPartName)
                    throw Refuse("NameNeeded", field, TaskRuleTexts.NameNeeded, ProjectDesk.LongestPartName);
                Near(part.DueDay, field);
                if (!keys.Add(part.Key))
                    throw Wrong(field);
            }
            if (list.Count > ProjectDesk.MostParts)
                throw Wrong(field);
            if (list.DistinctBy(part => part.Name).Count() != list.Count)
                throw Refuse("NameTaken", field, TaskRuleTexts.NameTaken);
        }

        Dictionary<string, JsonElement> Mine(Dictionary<string, JsonElement> all) => all.Where(part => known.Contains(part.Key)).ToDictionary();
    }

    /// <summary>One that is not shared is written into the log as a private task is: that it changed, and not what it is called.</summary>
    private void Log(IDbConnection connection, string action, TemplateInfo? before, TemplateInfo? after, bool hasNewContent)
    {
        var one = after ?? before!;
        var isOwn = before?.IsShared != true && after?.IsShared != true;
        var changes = AuditLog.Compare(RowOf(before), RowOf(after)).ToList();
        if (hasNewContent)
            changes.Add(new() { Field = nameof(AuditFieldTexts.TemplateContent), Type = FieldChange.Secret });
        log.Write(connection, action, TaskTemplateRow.Fields.RowIdentifier, one.TemplateId, isOwn ? $"#{one.TemplateId}" : one.Name, isOwn ? changes.ConvertAll(change => new FieldChange { Field = change.Field, Type = FieldChange.Secret }) : changes);

        static TaskTemplateRow? RowOf(TemplateInfo? from) => from is null ? null : new() { TemplateId = from.TemplateId, Kind = from.Kind, Name = from.Name, Note = from.Note, IsShared = from.IsShared };
    }

    private ValidationError Wrong(string field) => Refuse("WrongContent", field, TemplateTexts.WrongContent, field);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] words) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), words));
}
