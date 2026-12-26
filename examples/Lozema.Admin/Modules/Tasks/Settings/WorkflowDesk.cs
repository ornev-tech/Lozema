using System.Data;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>
/// The only place that writes workflows. A task never loses its status: one that is taken away hands its tasks to another one first. Those
/// tasks move in one statement, also the ones that the person at the settings may not see, and each keeps a line in its history. The
/// listeners are not told, because nobody worked on the tasks: no notice goes out and no rule runs.
/// </summary>
public sealed class WorkflowDesk(AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    private const int LongestName = 100, MostStatuses = 30;

    private static readonly string[] Tones = ["neutral", "info", "success", "warning", "danger"];

    /// <summary>What a step can ask for.</summary>
    private static readonly string[] Needed =
    [
        nameof(TaskRow.AssigneeId), nameof(TaskRow.ReviewerIds), nameof(TaskRow.Description), nameof(TaskRow.StartDate), nameof(TaskRow.DueDate), nameof(TaskRow.EstimatedMinutes),
        nameof(TaskRow.CategoryId), nameof(TaskRow.TeamId), nameof(TaskRow.Tags),
    ];

    private sealed class Move
    {
        public int From { get; set; }
        public int To { get; set; }
    }

    /// <summary>All of the company, or only one.</summary>
    public static List<Workflow> Read(IDbConnection connection, TaskActor actor, int? workflowId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var which = new { actor.CompanyId, workflowId };
        var workflows = connection.Query<Workflow>("""
            SELECT w."WorkflowId", w."ArabicName", w."EnglishName", w."IsDefault", w."OnlyListed", w."Version", COALESCE(r."Reopen", 'anyone') AS "Reopen"
            FROM "TaskWorkflows" w LEFT JOIN "TaskWorkflowRules" r USING ("WorkflowId") WHERE w."CompanyId" = @CompanyId AND (@workflowId::int IS NULL OR w."WorkflowId" = @workflowId) ORDER BY w."IsDefault" DESC, w."ArabicName"
            """, which).ToList();
        var ids = new { ids = workflows.Select(one => one.WorkflowId).ToArray() };
        var statuses = connection.Query<WorkflowStatus>("""
            SELECT "StatusId", "WorkflowId", "ArabicName", "EnglishName", "Category", "Tone", "Position", "IsDefault", "NeedsApproval" FROM "TaskStatuses" WHERE "WorkflowId" = ANY(@ids) ORDER BY "Position", "StatusId"
            """, ids).ToLookup(one => one.WorkflowId);
        var steps = connection.Query<WorkflowStep>("""SELECT "FromStatusId", "ToStatusId", "Needs"::text[] AS "Needs" FROM "TaskTransitions" WHERE "WorkflowId" = ANY(@ids) ORDER BY 1, 2""", ids).ToLookup(one => one.FromStatusId);
        foreach (var workflow in workflows)
            (workflow.Statuses, workflow.Steps) = ([.. statuses[workflow.WorkflowId]], [.. statuses[workflow.WorkflowId].SelectMany(one => steps[one.StatusId!.Value])]);
        return workflows;
    }

    /// <param name="workflowId">Null for a new one.</param>
    /// <param name="replace">For each status that is taken away and has tasks, the key of the one that takes its place.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? workflowId, Workflow wish, IReadOnlyDictionary<int, string>? replace, int? version)
    {
        ArgumentNullException.ThrowIfNull(wish);
        var connection = Begin(uow, actor);
        var before = workflowId is int id ? Stored(connection, actor, id) : null;
        if (before is not null && version is null)
            throw new ValidationError("Required", nameof(Workflow.Version), "Send the Version that was changed.");
        if (before is not null && version != before.Version)
            throw DataValidation.ConcurrencyConflictError(texts);
        Settle(connection, actor, before, wish);

        var values = new { id = workflowId, actor.CompanyId, wish.ArabicName, wish.EnglishName, wish.OnlyListed, now = clock.GetUtcNow(), actor.UserId };
        if (before is null)
            workflowId = connection.Query<int>("""
                INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "EnglishName", "OnlyListed", "InsertDate", "InsertUserId") VALUES (@CompanyId, @ArabicName, @EnglishName, @OnlyListed, @now, @UserId) RETURNING "WorkflowId"
                """, values).Single();
        else
            connection.Execute("""
                UPDATE "TaskWorkflows" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName, "OnlyListed" = @OnlyListed, "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "WorkflowId" = @id
                """, values);
        connection.Execute("""
            INSERT INTO "TaskWorkflowRules" ("WorkflowId", "Reopen") VALUES (@workflowId, @Reopen) ON CONFLICT ("WorkflowId") DO UPDATE SET "Reopen" = EXCLUDED."Reopen"
            """, new { workflowId, wish.Reopen });
        var replaced = WriteStatuses(connection, actor, workflowId!.Value, before, wish, replace, values.now);
        WriteSteps(connection, workflowId.Value, wish);
        Log(connection, before is null ? AuditActions.Insert : AuditActions.Update, before, Stored(connection, actor, workflowId.Value), replaced);
        return workflowId.Value;
    }

    /// <summary>Only one that no project has. Tasks without a project always have the default one.</summary>
    public void Delete(IUnitOfWork uow, TaskActor actor, int workflowId)
    {
        var connection = Begin(uow, actor);
        var before = Stored(connection, actor, workflowId);
        if (before.IsDefault)
            throw Refuse("DefaultStays", null, TaskSettingTexts.DefaultStays);
        // The name of a project would tell of one that this person may not see.
        if (connection.Query<int>("""SELECT 1 FROM "Projects" WHERE "WorkflowId" = @workflowId LIMIT 1""", new { workflowId }).Any())
            throw Refuse("WorkflowInUse", null, TaskSettingTexts.WorkflowHasProjects);
        Log(connection, AuditActions.Delete, before, null, []);
        connection.Execute("""DELETE FROM "TaskWorkflows" WHERE "WorkflowId" = @workflowId""", new { workflowId });
    }

    /// <summary>The tasks without a project change over to it.</summary>
    public void MakeDefault(IUnitOfWork uow, TaskActor actor, int workflowId, IReadOnlyDictionary<int, int>? replace)
    {
        var connection = Begin(uow, actor);
        var before = Stored(connection, actor, workflowId);
        if (before.IsDefault)
            return;
        var now = clock.GetUtcNow();
        Rehome(connection, actor, "t.\"ProjectId\" IS NULL AND t.\"CompanyId\" = @scope", actor.CompanyId, workflowId, replace, now);
        connection.Execute("""UPDATE "TaskWorkflows" SET "IsDefault" = false, "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "CompanyId" = @CompanyId AND "IsDefault" """, new { now, actor.UserId, actor.CompanyId });
        connection.Execute("""UPDATE "TaskWorkflows" SET "IsDefault" = true, "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "WorkflowId" = @workflowId""", new { now, actor.UserId, workflowId });
        Log(connection, AuditActions.Update, before, Stored(connection, actor, workflowId), []);
    }

    /// <summary>Gives tasks the statuses of another workflow: the chosen one for each, or the first with the same meaning.</summary>
    /// <param name="which">A condition on the tasks "t" that names <paramref name="scope"/> as @scope.</param>
    internal void Rehome(IDbConnection connection, TaskActor actor, string which, int scope, int workflowId, IReadOnlyDictionary<int, int>? replace, DateTimeOffset now)
    {
        // Two such changes at once would each count statuses that the other one takes away.
        Lock(connection, actor);
        var own = Read(connection, actor, workflowId).Single().Statuses;
        var used = connection.Query<WorkflowStatus>($"""
            SELECT DISTINCT s."StatusId", s."WorkflowId", s."ArabicName", s."EnglishName", s."Category" FROM "Tasks" t JOIN "TaskStatuses" s USING ("StatusId") WHERE {which} AND s."WorkflowId" <> @workflowId ORDER BY s."StatusId"
            """, new { scope, workflowId }).ToList();
        var moves = used.ConvertAll(status => new Move
        {
            From = status.StatusId!.Value,
            To = (replace is not null && replace.TryGetValue(status.StatusId.Value, out var chosen)
                ? own.FirstOrDefault(one => one.StatusId == chosen) ?? throw Refuse("WrongReplacement", nameof(ProjectWorkflowRequest.Replace), TaskSettingTexts.WrongReplacement)
                : own.FirstOrDefault(one => one.Category == status.Category) ?? throw Refuse("StatusInUse", nameof(ProjectWorkflowRequest.Replace), TaskSettingTexts.StatusInUse, NameOf(status))).StatusId!.Value,
        });
        MoveTasks(connection, actor, which, scope, moves, now);
    }

    private static void MoveTasks(IDbConnection connection, TaskActor actor, string which, int scope, List<Move> moves, DateTimeOffset now)
    {
        if (moves.Count == 0)
            return;
        var pairs = new { scope, from = moves.Select(one => one.From).ToArray(), to = moves.Select(one => one.To).ToArray(), now, user = actor.UserId, kind = TaskEventKinds.Status };
        // Always in the order of their numbers, as every change of several tasks.
        connection.Execute($"""SELECT 1 FROM "Tasks" t WHERE {which} AND t."StatusId" = ANY(@from) ORDER BY t."TaskId" FOR UPDATE""", pairs);
        connection.Execute($"""
            WITH pairs AS (SELECT * FROM unnest(@from, @to) p ("Old", "New")),
            moved AS (
                UPDATE "Tasks" t SET "StatusId" = n."StatusId", "State" = n."Category", "UpdateDate" = @now, "UpdateUserId" = @user,
                    "CompletedDate" = CASE WHEN n."Category" = '{TaskState.Done}' THEN COALESCE(t."CompletedDate", @now) END
                FROM pairs p JOIN "TaskStatuses" o ON o."StatusId" = p."Old" JOIN "TaskStatuses" n ON n."StatusId" = p."New"
                WHERE t."StatusId" = p."Old" AND {which}
                RETURNING t."TaskId", o."StatusId" AS "From", n."StatusId" AS "To", o."Category" AS "FromState", n."Category" AS "ToState")
            INSERT INTO "TaskEvents" ("TaskId", "Time", "UserId", "Kind", "Data")
            SELECT "TaskId", @now, @user, @kind, jsonb_build_object('From', "From"::text, 'To', "To"::text, 'FromState', "FromState", 'ToState', "ToState") FROM moved ORDER BY "TaskId"
            """, pairs);
    }

    private List<(WorkflowStatus Old, WorkflowStatus New)> WriteStatuses(IDbConnection connection, TaskActor actor, int workflowId, Workflow? before, Workflow wish, IReadOnlyDictionary<int, string>? replace, DateTimeOffset now)
    {
        var old = before?.Statuses ?? [];
        var kept = wish.Statuses.Select(one => one.StatusId).OfType<int>().ToHashSet();
        var gone = old.Where(one => !kept.Contains(one.StatusId!.Value)).ToList();
        var changed = old.Where(one => wish.Statuses.FirstOrDefault(other => other.StatusId == one.StatusId) is { } other && other.Category != one.Category).ToList();
        var touched = new { ids = gone.Concat(changed).Select(one => one.StatusId!.Value).ToArray() };
        if (touched.ids.Length > 0)
        {
            // First the tasks and then the statuses, the way every change of a task goes. A task that wants one of these from here on waits.
            connection.Execute("""SELECT 1 FROM "Tasks" WHERE "StatusId" = ANY(@ids) ORDER BY "TaskId" FOR UPDATE""", touched);
            connection.Execute("""SELECT 1 FROM "TaskStatuses" WHERE "StatusId" = ANY(@ids) ORDER BY "StatusId" FOR UPDATE""", touched);
        }
        var used = connection.Query<int>("""SELECT s FROM unnest(@ids) s WHERE EXISTS (SELECT 1 FROM "Tasks" t WHERE t."StatusId" = s)""", touched).ToHashSet();
        if (changed.Find(one => used.Contains(one.StatusId!.Value)) is { } still)
            throw Refuse("MeaningStays", nameof(Workflow.Statuses), TaskSettingTexts.MeaningStays, NameOf(still));

        // Two that swap their names, and a new default, would meet halfway.
        connection.Execute("""UPDATE "TaskStatuses" SET "ArabicName" = '#' || "StatusId", "IsDefault" = false WHERE "WorkflowId" = @workflowId""", new { workflowId });
        for (var i = 0; i < wish.Statuses.Count; i++)
        {
            var one = wish.Statuses[i];
            var values = new { workflowId, id = one.StatusId, one.ArabicName, one.EnglishName, one.Category, one.Tone, position = i + 1, one.IsDefault, one.NeedsApproval };
            if (one.StatusId is null)
                one.StatusId = connection.Query<int>("""
                    INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "EnglishName", "Category", "Tone", "Position", "IsDefault", "NeedsApproval")
                    VALUES (@workflowId, @ArabicName, @EnglishName, @Category, @Tone, @position, @IsDefault, @NeedsApproval) RETURNING "StatusId"
                    """, values).Single();
            else
                connection.Execute("""
                    UPDATE "TaskStatuses" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName, "Category" = @Category, "Tone" = @Tone, "Position" = @position, "IsDefault" = @IsDefault, "NeedsApproval" = @NeedsApproval WHERE "StatusId" = @id
                    """, values);
        }

        var replaced = gone.Where(one => used.Contains(one.StatusId!.Value)).Select(one => (Old: one, New: replace is null || !replace.TryGetValue(one.StatusId!.Value, out var key)
            ? throw Refuse("StatusInUse", nameof(WorkflowSaveRequest.Replace), TaskSettingTexts.StatusInUse, NameOf(one))
            : wish.Statuses.FirstOrDefault(other => other.Key == key) ?? throw Refuse("WrongReplacement", nameof(WorkflowSaveRequest.Replace), TaskSettingTexts.WrongReplacement))).ToList();
        MoveTasks(connection, actor, "@scope = @scope", 0, replaced.ConvertAll(pair => new Move { From = pair.Old.StatusId!.Value, To = pair.New.StatusId!.Value }), now);
        connection.Execute("""DELETE FROM "TaskStatuses" WHERE "StatusId" = ANY(@ids)""", new { ids = gone.Select(one => one.StatusId!.Value).ToArray() });
        return replaced;
    }

    private static void WriteSteps(IDbConnection connection, int workflowId, Workflow wish)
    {
        var ids = wish.Statuses.ToDictionary(one => one.Key!, one => one.StatusId!.Value);
        connection.Execute("""DELETE FROM "TaskTransitions" WHERE "WorkflowId" = @workflowId""", new { workflowId });
        foreach (var step in wish.Steps)
            connection.Execute("""INSERT INTO "TaskTransitions" ("WorkflowId", "FromStatusId", "ToStatusId", "Needs") VALUES (@workflowId, @from, @to, @Needs)""", new { workflowId, from = ids[step.From!], to = ids[step.To!], step.Needs });
    }

    private void Settle(IDbConnection connection, TaskActor actor, Workflow? before, Workflow wish)
    {
        (wish.ArabicName, wish.EnglishName, wish.Reopen) = (wish.ArabicName.TrimToNull(), wish.EnglishName.TrimToNull(), wish.Reopen ?? before?.Reopen ?? TaskReopening.Anyone);
        MustHaveNames(wish.ArabicName, wish.EnglishName);
        if (connection.Query<int>("""SELECT 1 FROM "TaskWorkflows" WHERE "CompanyId" = @CompanyId AND "ArabicName" = @ArabicName AND "WorkflowId" <> @id""", new { actor.CompanyId, wish.ArabicName, id = before?.WorkflowId ?? 0 }).Any())
            throw Refuse("NameTaken", nameof(Workflow.ArabicName), TaskRuleTexts.NameTaken);
        if (!StringEnum.GetValues<TaskReopening>().Contains(wish.Reopen))
            throw Wrong(nameof(Workflow.Reopen));

        var own = (before?.Statuses ?? []).Select(one => one.StatusId!.Value).ToHashSet();
        foreach (var status in wish.Statuses)
        {
            (status.ArabicName, status.EnglishName) = (status.ArabicName.TrimToNull(), status.EnglishName.TrimToNull());
            status.Key = status.Key.TrimToNull() ?? status.StatusId?.ToString(CultureInfo.InvariantCulture);
            status.Tone ??= Tones[0];
            MustHaveNames(status.ArabicName, status.EnglishName);
            if (status.Key is null || !StringEnum.GetValues<TaskState>().Contains(status.Category) || !Tones.Contains(status.Tone) || (status.StatusId is int id && !own.Remove(id)))
                throw Wrong(nameof(Workflow.Statuses));
        }
        if (wish.Statuses.GroupBy(one => one.ArabicName).FirstOrDefault(same => same.Count() > 1) is { } twice)
            throw Refuse("NameTaken", nameof(Workflow.Statuses), TaskSettingTexts.StatusNamedTwice, twice.Key!);
        if (wish.Statuses.Count > MostStatuses || wish.Statuses.Count(one => one.IsDefault) != 1 || !TaskState.IsOpen(wish.Statuses.Single(one => one.IsDefault).Category) || !wish.Statuses.Any(one => one.Category == TaskState.Done))
            throw Refuse("WrongStatuses", nameof(Workflow.Statuses), TaskSettingTexts.WrongStatuses, MostStatuses);
        var keys = wish.Statuses.Select(one => one.Key!).ToHashSet(StringComparer.Ordinal);
        if (keys.Count != wish.Statuses.Count)
            throw Wrong(nameof(Workflow.Statuses));

        foreach (var step in wish.Steps)
        {
            // A page may send back what it got, where a step has the numbers of its statuses.
            step.From ??= step.FromStatusId.ToString(CultureInfo.InvariantCulture);
            step.To ??= step.ToStatusId.ToString(CultureInfo.InvariantCulture);
            step.Needs = [.. (step.Needs ?? []).Distinct()];
            if (step.From == step.To || !keys.Contains(step.From) || !keys.Contains(step.To) || step.Needs.Except(Needed).Any())
                throw Wrong(nameof(Workflow.Steps));
        }
        if (wish.Steps.DistinctBy(step => (step.From, step.To)).Count() != wish.Steps.Count)
            throw Wrong(nameof(Workflow.Steps));
    }

    private void MustHaveNames(string? arabic, string? english)
    {
        if (arabic is null || arabic.Length > LongestName || english?.Length > LongestName)
            throw Refuse("NameNeeded", nameof(Workflow.ArabicName), TaskRuleTexts.NameNeeded, LongestName);
    }

    private IDbConnection Begin(IUnitOfWork uow, TaskActor actor)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        if (!actor.Has(TaskPermissions.Settings))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        Lock(uow.Connection, actor);
        return uow.Connection;
    }

    private static void Lock(IDbConnection connection, TaskActor actor) => connection.Execute("""SELECT pg_advisory_xact_lock(hashtext('Tasks.Workflows'), @CompanyId)""", new { actor.CompanyId });

    private Workflow Stored(IDbConnection connection, TaskActor actor, int workflowId) => Read(connection, actor, workflowId).FirstOrDefault() ?? throw Refuse("EntityNotFound", null, TaskSettingTexts.NoSuchWorkflow);

    private static string NameOf(WorkflowStatus status) => (CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? status.EnglishName : null) ?? status.ArabicName!;

    private void Log(IDbConnection connection, string action, Workflow? before, Workflow? after, List<(WorkflowStatus Old, WorkflowStatus New)> replaced)
    {
        var workflow = after ?? before!;
        var changes = AuditLog.Compare(RowOf(before), RowOf(after))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.Statuses), Statuses(before), Statuses(after)))
            .Concat(FieldChange.OfList(nameof(AuditFieldTexts.StatusSteps), Steps(before), Steps(after)))
            .Concat(replaced.Select(pair => new FieldChange { Field = nameof(AuditFieldTexts.ReplacedStatuses), Old = pair.Old.StatusId, OldText = pair.Old.ArabicName, New = pair.New.StatusId, NewText = pair.New.ArabicName })).ToList();
        if (before?.Reopen != after?.Reopen)
            changes.Add(new() { Field = nameof(AuditFieldTexts.Reopening), Old = before?.Reopen, New = after?.Reopen });
        log.Write(connection, action, TaskWorkflowRow.Fields.RowIdentifier, workflow.WorkflowId, workflow.ArabicName, changes);

        static TaskWorkflowRow? RowOf(Workflow? from) => from is null ? null : new() { WorkflowId = from.WorkflowId, ArabicName = from.ArabicName, EnglishName = from.EnglishName, IsDefault = from.IsDefault, OnlyListed = from.OnlyListed };

        // What a status is stands in its key, so that a change of it is written as well.
        static Dictionary<string, string?> Statuses(Workflow? from) => (from?.Statuses ?? []).ToDictionary(
            one => $"{one.StatusId} {one.Position} {one.Category} {one.Tone}{(one.IsDefault ? " ★" : "")}{(one.NeedsApproval ? " ✓" : "")} {one.ArabicName} {one.EnglishName}", one => (string?)$"{one.Position}. {one.ArabicName} ({one.Category})");

        static Dictionary<string, string?> Steps(Workflow? from)
        {
            var names = (from?.Statuses ?? []).ToDictionary(one => one.StatusId!.Value, one => one.ArabicName);
            return (from?.Steps ?? []).ToDictionary(step => $"{step.FromStatusId}>{step.ToStatusId} {string.Join(",", step.Needs)}", step => (string?)$"{names[step.FromStatusId]} ← {names[step.ToStatusId]} {string.Join(", ", step.Needs)}".Trim());
        }
    }

    private ValidationError Wrong(string field) => Refuse("WrongValue", field, TaskRuleTexts.WrongValue);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

/// <summary>Holds the rule of the workflow about tasks that were completed or cancelled, whichever page, rule or job opens them again.</summary>
public sealed class ReopeningRule(ITextLocalizer texts) : ITaskListener
{
    public void Check(IUnitOfWork uow, TaskActor actor, TaskRow? before, TaskRow after)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(after);
        if (before is null || TaskState.IsOpen(before.State) || !TaskState.IsOpen(after.State))
            return;
        var rule = uow.Connection.Query<string>("""SELECT r."Reopen" FROM "TaskWorkflowRules" r JOIN "TaskStatuses" s USING ("WorkflowId") WHERE s."StatusId" = @StatusId""", new { before.StatusId }).FirstOrDefault();
        if (rule == TaskReopening.Nobody)
            throw new ValidationError("WrongStep", nameof(TaskRow.StatusId), TaskSettingTexts.NeverReopened.ToString(texts));
        if (rule == TaskReopening.Managers && !(TaskAccess.RightsTo(uow.Connection, actor, [before.TaskId!.Value]).TryGetValue(before.TaskId.Value, out var rights) && rights.MayShare))
            throw new ValidationError("AccessDenied", nameof(TaskRow.StatusId), TaskSettingTexts.ReopenedByManagers.ToString(texts));
    }
}
