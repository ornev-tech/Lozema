using System.Data;
using Lozema.Admin.Audit;
using Npgsql;

namespace Lozema.Admin.Tasks;

public sealed class TaskFieldChoice
{
    /// <summary>Null for a new one in a request.</summary>
    public int? ChoiceId { get; set; }
    public int FieldId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
}

public sealed class TaskField
{
    public int FieldId { get; set; }
    /// <summary>Null for a field of every task.</summary>
    public int? ProjectId { get; set; }
    /// <summary>One of <see cref="TaskFieldKind"/>. It never changes.</summary>
    public string? Kind { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    public bool IsActive { get; set; } = true;
    public int Position { get; set; }
    public int Version { get; set; }
    /// <summary>For <see cref="TaskFieldKind.Choice"/>, in their order.</summary>
    public IReadOnlyList<TaskFieldChoice> Choices { get; set; } = [];

    /// <summary>In the language of the request.</summary>
    internal string Name => (CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? EnglishName : null) ?? ArabicName!;
    internal string NameOf(int choiceId) => Choices.FirstOrDefault(one => one.ChoiceId == choiceId) is { } choice ? (CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? choice.EnglishName : null) ?? choice.ArabicName! : "";
}

/// <summary>
/// Which fields there are. Those of the company are kept with the right for the settings, and everybody reads them. Those of a project are
/// kept by its managers, and read only by those who see the project, because already a name can say what it is about.
/// </summary>
public sealed class TaskFieldDesk(ProjectDesk projects, AuditLog log, ITextLocalizer texts)
{
    private const int LongestName = 100, MostFields = 50, MostChoices = 100;

    /// <summary>In their order: those of the company first, then those of projects that the reader sees.</summary>
    public static IReadOnlyList<TaskField> Read(IDbConnection connection, TaskActor actor, bool withInactive = false)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var fields = connection.Query<TaskField>($"""
            SELECT f."FieldId", f."ProjectId", f."Kind", f."ArabicName", f."EnglishName", f."IsActive", f."Position", f."Version" FROM "TaskFields" f
            WHERE f."CompanyId" = @CompanyId AND (@withInactive OR f."IsActive") AND (f."ProjectId" IS NULL OR f."ProjectId" IN (SELECT q."ProjectId" FROM "Projects" q WHERE {TaskAccess.SeesProject(actor, "q")}))
            ORDER BY f."ProjectId" NULLS FIRST, f."Position", f."FieldId"
            """, new { actor.CompanyId, withInactive }).ToList();
        var choices = connection.Query<TaskFieldChoice>("""SELECT "ChoiceId", "FieldId", "ArabicName", "EnglishName" FROM "TaskFieldChoices" WHERE "FieldId" = ANY(@ids) ORDER BY "Position", "ChoiceId" """, new { ids = fields.Select(one => one.FieldId).ToArray() }).ToLookup(one => one.FieldId);
        foreach (var field in fields)
            field.Choices = [.. choices[field.FieldId]];
        return fields;
    }

    /// <param name="fieldId">Null for a new one, which becomes the last.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? fieldId, TaskField wish, int? version)
    {
        ArgumentNullException.ThrowIfNull(wish);
        var before = fieldId is int id ? Stored(uow, actor, id) : null;
        var projectId = before is null ? wish.ProjectId : before.ProjectId;
        var connection = Begin(uow, actor, projectId);
        // Read again behind the lock, so that nobody changed it in between.
        before = fieldId is null ? null : Stored(uow, actor, fieldId.Value);
        if (before is not null && version is null)
            throw new ValidationError("Required", nameof(TaskField.Version), "Send the Version that was changed.");
        if (before is not null && version != before.Version)
            throw DataValidation.ConcurrencyConflictError(texts);
        if (before is not null && wish.Kind is not null && wish.Kind != before.Kind)
            throw Refuse("KindStays", nameof(TaskField.Kind), TaskFieldTexts.KindStays);
        wish.Kind = before?.Kind ?? wish.Kind;
        if (!StringEnum.GetValues<TaskFieldKind>().Contains(wish.Kind))
            throw Refuse("WrongValue", nameof(TaskField.Kind), TaskRuleTexts.WrongValue);
        (wish.ArabicName, wish.EnglishName) = Names(wish.ArabicName, wish.EnglishName);
        SettleChoices(before, wish);
        if (before is null && connection.Query<int>("""SELECT count(*)::int FROM "TaskFields" WHERE "CompanyId" = @CompanyId AND "ProjectId" IS NOT DISTINCT FROM @projectId""", new { actor.CompanyId, projectId }).Single() >= MostFields)
            throw Refuse("TooManyFields", null, TaskFieldTexts.TooManyFields, MostFields);

        var values = new { id = fieldId, actor.CompanyId, projectId, wish.Kind, wish.ArabicName, wish.EnglishName, wish.IsActive };
        fieldId = Unique(() => before is null
            ? connection.Query<int>("""
                INSERT INTO "TaskFields" ("CompanyId", "ProjectId", "Kind", "ArabicName", "EnglishName", "IsActive", "Position")
                SELECT @CompanyId, @projectId, @Kind, @ArabicName, @EnglishName, @IsActive, COALESCE(max("Position"), 0) + 1 FROM "TaskFields" WHERE "CompanyId" = @CompanyId AND "ProjectId" IS NOT DISTINCT FROM @projectId RETURNING "FieldId"
                """, values).Single()
            : connection.Query<int>("""UPDATE "TaskFields" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName, "IsActive" = @IsActive WHERE "FieldId" = @id RETURNING "FieldId" """, values).Single());
        WriteChoices(connection, fieldId.Value, before, wish);
        Log(connection, before is null ? AuditActions.Insert : AuditActions.Update, before, Stored(uow, actor, fieldId.Value));
        return fieldId.Value;
    }

    /// <summary>Only one without values. One with values is switched off instead.</summary>
    public void Delete(IUnitOfWork uow, TaskActor actor, int fieldId)
    {
        var connection = Begin(uow, actor, Stored(uow, actor, fieldId).ProjectId);
        connection.Execute("""SELECT 1 FROM "TaskFields" WHERE "FieldId" = @fieldId FOR UPDATE""", new { fieldId });
        var before = Stored(uow, actor, fieldId);
        if (connection.Query<int>("""SELECT 1 FROM "TaskFieldValues" WHERE "FieldId" = @fieldId LIMIT 1""", new { fieldId }).Any())
            throw Refuse("FieldInUse", null, TaskFieldTexts.FieldInUse, before.Name);
        connection.Execute("""DELETE FROM "TaskFields" WHERE "FieldId" = @fieldId""", new { fieldId });
        Log(connection, AuditActions.Delete, before, null);
    }

    /// <summary>All fields of the company, or all of one project, in their new order.</summary>
    public void Sort(IUnitOfWork uow, TaskActor actor, int? projectId, IReadOnlyList<int>? fieldIds)
    {
        var connection = Begin(uow, actor, projectId);
        var own = connection.Query<int>("""SELECT "FieldId" FROM "TaskFields" WHERE "CompanyId" = @CompanyId AND "ProjectId" IS NOT DISTINCT FROM @projectId""", new { actor.CompanyId, projectId }).ToHashSet();
        if (fieldIds is null || fieldIds.Count != own.Count || !own.SetEquals(fieldIds))
            throw Refuse("WrongOrder", null, ProjectRuleTexts.WrongOrder);
        connection.Execute("""UPDATE "TaskFields" f SET "Position" = o.place FROM unnest(@ids) WITH ORDINALITY o (id, place) WHERE f."FieldId" = o.id AND f."Position" <> o.place""", new { ids = fieldIds.ToArray() });
    }

    private void SettleChoices(TaskField? before, TaskField wish)
    {
        wish.Choices ??= [];
        if (wish.Kind != TaskFieldKind.Choice)
        {
            if (wish.Choices.Count > 0)
                throw Refuse("WrongValue", nameof(TaskField.Choices), TaskRuleTexts.WrongValue);
            return;
        }
        var own = (before?.Choices ?? []).Select(one => one.ChoiceId!.Value).ToHashSet();
        foreach (var choice in wish.Choices)
        {
            (choice.ArabicName, choice.EnglishName) = Names(choice.ArabicName, choice.EnglishName);
            if (choice.ChoiceId is int id && !own.Remove(id))
                throw Refuse("WrongValue", nameof(TaskField.Choices), TaskRuleTexts.WrongValue);
        }
        if (wish.Choices.Count is 0 or > MostChoices || wish.Choices.DistinctBy(one => one.ArabicName).Count() != wish.Choices.Count)
            throw Refuse("ChoicesNeeded", nameof(TaskField.Choices), TaskFieldTexts.ChoicesNeeded, MostChoices);
    }

    private void WriteChoices(IDbConnection connection, int fieldId, TaskField? before, TaskField wish)
    {
        var kept = wish.Choices.Select(one => one.ChoiceId).OfType<int>().ToHashSet();
        foreach (var gone in (before?.Choices ?? []).Where(one => !kept.Contains(one.ChoiceId!.Value)))
            try
            {
                connection.Execute("""DELETE FROM "TaskFieldChoices" WHERE "ChoiceId" = @ChoiceId""", new { gone.ChoiceId });
            }
            catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.ForeignKeyViolation)
            {
                throw Refuse("ChoiceInUse", nameof(TaskField.Choices), TaskFieldTexts.ChoiceInUse, before!.NameOf(gone.ChoiceId!.Value));
            }
        // Two that swap their names would meet halfway.
        connection.Execute("""UPDATE "TaskFieldChoices" SET "ArabicName" = '#' || "ChoiceId" WHERE "FieldId" = @fieldId""", new { fieldId });
        for (var i = 0; i < wish.Choices.Count; i++)
        {
            var one = wish.Choices[i];
            connection.Execute(one.ChoiceId is null
                ? """INSERT INTO "TaskFieldChoices" ("FieldId", "ArabicName", "EnglishName", "Position") VALUES (@fieldId, @ArabicName, @EnglishName, @position)"""
                : """UPDATE "TaskFieldChoices" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName, "Position" = @position WHERE "ChoiceId" = @ChoiceId""",
                new { fieldId, one.ChoiceId, one.ArabicName, one.EnglishName, position = i + 1 });
        }
    }

    private (string Arabic, string? English) Names(string? arabic, string? english)
    {
        (arabic, english) = (arabic.TrimToNull(), english.TrimToNull());
        return arabic is null || arabic.Length > LongestName || english?.Length > LongestName ? throw Refuse("NameNeeded", nameof(TaskField.ArabicName), TaskRuleTexts.NameNeeded, LongestName) : (arabic, english);
    }

    private IDbConnection Begin(IUnitOfWork uow, TaskActor actor, int? projectId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        if (projectId is int project)
        {
            if (projects.Managed(uow.Connection, actor, project).ArchivedDate is not null)
                throw Refuse("ProjectIsArchived", null, TaskRuleTexts.ProjectIsArchived);
        }
        else if (!actor.Has(TaskPermissions.Settings))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        uow.Connection.Execute("""SELECT pg_advisory_xact_lock(hashtext('Tasks.Fields'), @CompanyId)""", new { actor.CompanyId });
        return uow.Connection;
    }

    private TaskField Stored(IUnitOfWork uow, TaskActor actor, int fieldId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        return Read(uow.Connection, actor, withInactive: true).FirstOrDefault(one => one.FieldId == fieldId) ?? throw Refuse("EntityNotFound", null, TaskFieldTexts.NoSuchField);
    }

    private T Unique<T>(Func<T> write)
    {
        try
        {
            return write();
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw Refuse("NameTaken", nameof(TaskField.ArabicName), TaskRuleTexts.NameTaken);
        }
    }

    private void Log(IDbConnection connection, string action, TaskField? before, TaskField? after)
    {
        var field = after ?? before!;
        // Whoever reads the log does not see every project, and a personal one is nobody else's business.
        var isPersonal = field.ProjectId is int project && connection.Query<string>("""SELECT "Visibility" FROM "Projects" WHERE "ProjectId" = @project""", new { project }).Single() == ProjectVisibility.Personal;
        var changes = AuditLog.Compare(RowOf(before), RowOf(after)).Concat(FieldChange.OfList(nameof(AuditFieldTexts.FieldChoices), Choices(before), Choices(after))).ToList();
        log.Write(connection, action, TaskFieldRow.Fields.RowIdentifier, field.FieldId, isPersonal ? $"#{field.FieldId}" : field.ArabicName,
            isPersonal ? changes.DistinctBy(change => change.Field).Select(change => new FieldChange { Field = change.Field, Type = FieldChange.Secret }) : changes);

        static TaskFieldRow? RowOf(TaskField? from) => from is null ? null : new() { FieldId = from.FieldId, ProjectId = from.ProjectId, Kind = from.Kind, ArabicName = from.ArabicName, EnglishName = from.EnglishName, Position = from.Position, IsActive = from.IsActive };
        static Dictionary<string, string?> Choices(TaskField? from) => (from?.Choices ?? []).ToDictionary(one => $"{one.ChoiceId} {one.ArabicName} {one.EnglishName}", one => (string?)one.ArabicName);
    }

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
