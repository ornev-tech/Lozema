using System.Data;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>TM-15.1. Writes the rules of a person. What they do is in <see cref="TaskRuleRunner"/>.</summary>
public sealed class TaskRules(AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    public const string Address = "/tasks/automation";
    public const int LongestName = 100, LongestText = 1000, MostRules = 50, MostConditions = 10, MostActions = 10, MostDays = 30, MostLater = 365, MostPeople = 20;

    private static readonly string[] States = [TaskState.Backlog, TaskState.ToDo, TaskState.Active, TaskState.Review, TaskState.Waiting, TaskState.Blocked, TaskState.Done, TaskState.Cancelled];
    private static readonly string[] Priorities = [TaskPriority.Urgent, TaskPriority.High, TaskPriority.Normal, TaskPriority.Low, TaskPriority.None];

    private sealed class Stored
    {
        public int RuleId { get; set; }
        public int OwnerId { get; set; }
        public string OwnerName { get; set; } = "";
        public string Name { get; set; } = "";
        public string Trigger { get; set; } = "";
        public int? Days { get; set; }
        public string Conditions { get; set; } = "";
        public string Actions { get; set; } = "";
        public bool IsOn { get; set; }
        public string? StopReason { get; set; }
        public int Version { get; set; }
        public DateTime? LastRunDate { get; set; }
        public string? LastRunState { get; set; }
        public int Runs { get; set; }
    }

    /// <summary>The person's own, and for whoever looks after all tasks those of everybody.</summary>
    public IReadOnlyList<TaskRule> List(IDbConnection connection, TaskActor actor) => Read(connection, actor, null);

    public TaskRule One(IDbConnection connection, TaskActor actor, int ruleId) => Read(connection, actor, ruleId).FirstOrDefault() ?? throw Refuse("EntityNotFound", null, TaskAutomationTexts.NoSuchRule);

    private List<TaskRule> Read(IDbConnection connection, TaskActor actor, int? ruleId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        // Runs with a task that the reader does not see are not counted either.
        return [.. connection.Query<Stored>($"""
            SELECT r."RuleId", r."OwnerId", u."DisplayName" AS "OwnerName", r."Name", r."Trigger", r."Days", r."Conditions"::text AS "Conditions", r."Actions"::text AS "Actions", r."IsOn", r."StopReason", r."Version",
                n."EndedDate" AS "LastRunDate", n."State" AS "LastRunState", (SELECT count(*)::int FROM "TaskRuleRuns" x WHERE x."RuleId" = r."RuleId" AND x."EndedDate" > @week AND {SeesTaskOf(actor, "x")}) AS "Runs"
            FROM "TaskRules" r JOIN "Users" u ON u."UserId" = r."OwnerId"
            LEFT JOIN LATERAL (SELECT x."EndedDate", x."State" FROM "TaskRuleRuns" x WHERE x."RuleId" = r."RuleId" AND x."EndedDate" IS NOT NULL AND {SeesTaskOf(actor, "x")} ORDER BY x."RunId" DESC LIMIT 1) n ON true
            WHERE r."CompanyId" = @CompanyId AND (@ruleId::int IS NULL OR r."RuleId" = @ruleId) AND (@HasAll OR r."OwnerId" = @UserId) ORDER BY r."OwnerId" <> @UserId, r."Name", r."RuleId"
            """, new { actor.CompanyId, actor.UserId, actor.HasAll, ruleId, week = clock.GetUtcNow().AddDays(-7) }).Select(one => new TaskRule
        {
            RuleId = one.RuleId, OwnerId = one.OwnerId, OwnerName = one.OwnerName, Name = one.Name, Trigger = one.Trigger, Days = one.Days, Conditions = TaskRuleTest.Conditions(one.Conditions), Actions = TaskRuleTest.Actions(one.Actions),
            IsOn = one.IsOn, StopReason = one.StopReason, Version = one.Version, LastRunDate = one.LastRunDate is { } last ? DateTime.SpecifyKind(last, DateTimeKind.Utc) : null, LastRunState = one.LastRunState, Runs = one.Runs,
            MayEdit = one.OwnerId == actor.UserId, MayStop = true,
        })];
    }

    /// <param name="ruleId">Null for a new rule.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? ruleId, int? version, TaskRuleWish wish)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        wish = Checked(wish);
        connection.Execute("SELECT pg_advisory_xact_lock(hashtext('TaskRules'), @UserId)", new { actor.UserId });
        TaskRule? before = null;
        if (ruleId is int id)
        {
            connection.Execute("""SELECT 1 FROM "TaskRules" WHERE "RuleId" = @id FOR UPDATE""", new { id });
            before = One(connection, actor, id);
            // A rule acts with the rights of its owner, so nobody else ever says what it does.
            if (!before.MayEdit)
                throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
            if (before.Version != version)
                throw DataValidation.ConcurrencyConflictError(texts);
        }
        else if (connection.Query<int>("""SELECT count(*)::int FROM "TaskRules" WHERE "OwnerId" = @UserId""", new { actor.UserId }).Single() >= MostRules)
            throw Refuse("TooManyRules", null, TaskAutomationTexts.TooManyRules, MostRules);

        var values = new
        {
            id = ruleId, actor.CompanyId, actor.UserId, wish.Name, wish.Trigger, wish.Days, wish.IsOn, now = clock.GetUtcNow(),
            conditions = JsonSerializer.Serialize(wish.Conditions, TaskRuleTest.Form), actions = JsonSerializer.Serialize(wish.Actions, TaskRuleTest.Form),
        };
        if (before is null)
            ruleId = connection.Query<int>("""
                INSERT INTO "TaskRules" ("CompanyId", "OwnerId", "Name", "Trigger", "Days", "Conditions", "Actions", "IsOn", "SinceDate", "InsertDate")
                VALUES (@CompanyId, @UserId, @Name, @Trigger, @Days, @conditions::jsonb, @actions::jsonb, @IsOn, @now, @now) RETURNING "RuleId"
                """, values).Single();
        else
        {
            // What the old rule had begun does not go on with the new actions.
            connection.Execute("""DELETE FROM "TaskRuleRuns" WHERE "RuleId" = @id AND "State" = 'waiting'""", new { id = ruleId });
            connection.Execute("""
                UPDATE "TaskRules" SET "Name" = @Name, "Trigger" = @Trigger, "Days" = @Days, "Conditions" = @conditions::jsonb, "Actions" = @actions::jsonb, "IsOn" = @IsOn, "StopReason" = NULL, "Failures" = 0,
                    "SinceDate" = @now, "UpdateDate" = @now, "Version" = "Version" + 1 WHERE "RuleId" = @id
                """, values);
        }
        Log(connection, actor.UserId, before, wish);
        return ruleId!.Value;
    }

    /// <summary>Turns a rule on or off. On is for its owner alone.</summary>
    public void Switch(IUnitOfWork uow, TaskActor actor, int ruleId, bool isOn)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var rule = One(uow.Connection, actor, ruleId);
        if (isOn && !rule.MayEdit)
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        if (rule.IsOn == isOn)
            return;
        if (isOn)
            uow.Connection.Execute("""
                UPDATE "TaskRules" SET "IsOn" = true, "StopReason" = NULL, "Failures" = 0, "SinceDate" = @now, "UpdateDate" = @now, "Version" = "Version" + 1 WHERE "RuleId" = @ruleId
                """, new { ruleId, now = clock.GetUtcNow() });
        else
            TurnOff(uow.Connection, ruleId, null, clock.GetUtcNow());
        Log(uow.Connection, rule.OwnerId, rule, new() { Name = rule.Name, Trigger = rule.Trigger, Days = rule.Days, Conditions = rule.Conditions, Actions = rule.Actions, IsOn = isOn });
    }

    /// <summary>False when it was off already.</summary>
    internal static bool TurnOff(IDbConnection connection, int ruleId, string? reason, DateTimeOffset now)
    {
        connection.Execute("""DELETE FROM "TaskRuleRuns" WHERE "RuleId" = @ruleId AND "State" = 'waiting'""", new { ruleId });
        return connection.Execute("""UPDATE "TaskRules" SET "IsOn" = false, "StopReason" = @reason, "UpdateDate" = @now, "Version" = "Version" + 1 WHERE "RuleId" = @ruleId AND "IsOn" """, new { ruleId, reason, now }) == 1;
    }

    public void Remove(IUnitOfWork uow, TaskActor actor, int ruleId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var rule = One(uow.Connection, actor, ruleId);
        uow.Connection.Execute("""DELETE FROM "TaskRules" WHERE "RuleId" = @ruleId""", new { ruleId });
        Log(uow.Connection, rule.OwnerId, rule, null);
    }

    private static string SeesTaskOf(TaskActor actor, string run) => $"""EXISTS (SELECT 1 FROM "Tasks" t WHERE t."TaskId" = {run}."TaskId" AND {TaskAccess.SeesTask(actor, "t")})""";

    /// <summary>The newest first. A run with a task that the reader does not see is left out.</summary>
    public IReadOnlyList<TaskRuleRun> Runs(IDbConnection connection, TaskActor actor, int ruleId, long? before)
    {
        One(connection, actor, ruleId);
        return [.. connection.Query<TaskRuleRun>($"""
            SELECT n."RunId", n."TaskId", t."Title", n."State", n."ErrorCode", n."Message", n."InsertDate", n."EndedDate"
            FROM "TaskRuleRuns" n JOIN "Tasks" t ON t."TaskId" = n."TaskId" WHERE n."RuleId" = @ruleId AND {TaskAccess.SeesTask(actor, "t")} AND (@before::bigint IS NULL OR n."RunId" < @before) ORDER BY n."RunId" DESC LIMIT 50
            """, new { ruleId, before }).Select(one =>
        {
            one.InsertDate = DateTime.SpecifyKind(one.InsertDate, DateTimeKind.Utc);
            one.EndedDate = one.EndedDate is { } ended ? DateTime.SpecifyKind(ended, DateTimeKind.Utc) : null;
            return one;
        })];
    }

    /// <summary>The rule as it may be stored, or a refusal that names the place.</summary>
    public TaskRuleWish Checked(TaskRuleWish? wish)
    {
        var name = wish?.Name.TrimToNull();
        if (wish is null || name is null || name.Length > LongestName)
            throw Refuse("NameNeeded", nameof(wish.Name), TaskAutomationTexts.NameNeeded, LongestName);
        if (!TaskRuleTrigger.All.Contains(wish.Trigger) || (wish.Trigger == TaskRuleTrigger.DueSoon) != (wish.Days is not null) || wish.Days is < 0 or > MostDays)
            throw Refuse("TriggerNeeded", nameof(wish.Trigger), TaskAutomationTexts.TriggerNeeded, MostDays);
        if (wish.Conditions.Count > MostConditions)
            throw Refuse("TooManyConditions", nameof(wish.Conditions), TaskAutomationTexts.TooManyConditions, MostConditions);
        for (var i = 0; i < wish.Conditions.Count; i++)
            if (!TaskRuleTest.IsRight(wish.Conditions[i]))
                throw Refuse("WrongCondition", nameof(wish.Conditions), TaskAutomationTexts.WrongCondition, i + 1);
        if (wish.Actions.Count is 0 or > MostActions)
            throw Refuse("ActionsNeeded", nameof(wish.Actions), TaskAutomationTexts.ActionsNeeded, MostActions);
        for (var i = 0; i < wish.Actions.Count; i++)
            if (!IsRight(wish.Actions[i]))
                throw Refuse("WrongAction", nameof(wish.Actions), TaskAutomationTexts.WrongAction, i + 1);
        return new() { Name = name, Trigger = wish.Trigger, Days = wish.Days, Conditions = wish.Conditions, Actions = wish.Actions, IsOn = wish.IsOn };
    }

    private static bool IsRight(TaskRuleStep one)
    {
        var people = one.UserIds.Count + one.Roles.Count;
        if (people > MostPeople || !one.Roles.All(TaskRulePerson.All.Contains) || one.Text?.Length > LongestText || one.Days is < 0 or > MostLater)
            return false;
        return one.Kind switch
        {
            TaskRuleAction.Assign => people == 1,
            TaskRuleAction.Status => States.Contains(one.State),
            TaskRuleAction.Priority => Priorities.Contains(one.Priority),
            TaskRuleAction.Due => one.Days is not null,
            TaskRuleAction.Follow or TaskRuleAction.Approval => people > 0,
            TaskRuleAction.Task or TaskRuleAction.Subtask => people <= 1 && !string.IsNullOrWhiteSpace(one.Text) && one.Text.Length <= TaskDesk.LongestTitle,
            TaskRuleAction.Comment => !string.IsNullOrWhiteSpace(one.Text),
            TaskRuleAction.Notice => people > 0 && !string.IsNullOrWhiteSpace(one.Text) && one.Text.Length <= 300,
            _ => false,
        };
    }

    /// <summary>With the person whose rights it uses, because that is what matters about a rule.</summary>
    private void Log(IDbConnection connection, int ownerId, TaskRuleWish? before, TaskRuleWish? after) => log.Write(connection, AuditActions.Update, UserRow.Fields.RowIdentifier, ownerId,
        connection.Query<string>("""SELECT "Username" FROM "Users" WHERE "UserId" = @ownerId""", new { ownerId }).Single(),
        [new() { Field = nameof(AuditFieldTexts.TaskRule), Old = Said(before), New = Said(after) }]);

    private static string? Said(TaskRuleWish? rule) => rule is null ? null
        : $"{rule.Name} ({(rule.IsOn ? "+" : "-")}): {rule.Trigger}{(rule.Days is int days ? $" {days}" : "")}; {JsonSerializer.Serialize(rule.Conditions, TaskRuleTest.Form)}; {JsonSerializer.Serialize(rule.Actions, TaskRuleTest.Form)}";

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] values) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), values));
}
