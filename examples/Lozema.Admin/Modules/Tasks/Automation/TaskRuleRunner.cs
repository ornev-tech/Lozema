using System.Data;
using System.Net;
using Lozema.Admin.Approvals;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>
/// TM-15.1. Carries out what rules began. Each run has a transaction of its own with everything it does and the note that it is done, so
/// after a restart nothing is missing and nothing happens twice. All actions of a run happen, or none of them.
/// </summary>
public sealed partial class TaskRuleRunner(TaskActors actors, TaskDesk desk, TaskEvents events, TaskComments comments, ApprovalDesk approvals, TaskNotices notices, ILogger<TaskRuleRunner> journal, ITextLocalizer texts, TimeProvider clock)
{
    /// <summary>Of one rule in an hour. The rest waits.</summary>
    public const int MostInHour = 200;
    /// <summary>So many refusals in a row turn a rule off.</summary>
    public const int MostFailures = 10;
    /// <summary>Whoever starts a rule for more tasks than it can work through has made a mistake.</summary>
    public const int MostWaiting = 1000;
    private const int MostTries = 5, DaysKept = 90, LongestMessage = 500, OneLook = 500;
    /// <summary>A server that stood still for longer does not act on what became due before that.</summary>
    private const int DaysBack = 7;

    private sealed class Rule
    {
        public int RuleId { get; set; }
        public int OwnerId { get; set; }
        public string Name { get; set; } = "";
        public string Trigger { get; set; } = "";
        public int? Days { get; set; }
        public string Conditions { get; set; } = "";
        public string Actions { get; set; } = "";
        public DateTime SinceDate { get; set; }
        public bool IsActive { get; set; }
        public string? Language { get; set; }
    }

    private sealed class Run
    {
        public long RunId { get; set; }
        public int RuleId { get; set; }
        public int TaskId { get; set; }
        public int[] Chain { get; set; } = [];
        public int Attempts { get; set; }
    }

    private sealed class Busy
    {
        public int Waiting { get; set; }
        public int Hour { get; set; }
    }

    private const string RuleColumns = """
        r."RuleId", r."OwnerId", r."Name", r."Trigger", r."Days", r."Conditions"::text AS "Conditions", r."Actions"::text AS "Actions", r."SinceDate", u."IsActive" = 1 AS "IsActive", u."Language"
        """;

    /// <summary>Finds the tasks that became due since the last look, for the rules that wait for that.</summary>
    public void Watch(IUnitOfWork uow)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var (connection, now) = (uow.Connection, clock.GetUtcNow());
        connection.Execute("""DELETE FROM "TaskRuleRuns" WHERE "EndedDate" < @old""", new { old = now.AddDays(-DaysKept) });
        foreach (var rule in connection.Query<Rule>($"""
            SELECT {RuleColumns} FROM "TaskRules" r JOIN "Users" u ON u."UserId" = r."OwnerId" WHERE r."IsOn" AND r."Trigger" IN ('{TaskRuleTrigger.DueSoon}', '{TaskRuleTrigger.Overdue}') ORDER BY r."RuleId"
            """).ToList())
        {
            if (ActorOf(connection, rule) is not { } actor)
                continue;
            var settings = TaskNotices.SettingsOf(connection, rule.OwnerId);
            // A task with a time is due at that moment. One with only a day is due on that morning, and overdue on the next.
            var days = rule.Trigger == TaskRuleTrigger.Overdue ? 0 : rule.Days ?? 0;
            var later = rule.Trigger == TaskRuleTrigger.Overdue ? 1 : 0;
            var values = new Dictionary<string, object?>
            {
                ["rule"] = rule.RuleId, ["now"] = now, ["zone"] = TaskNotices.ZoneOf(connection, rule.OwnerId), ["morning"] = settings.Morning, ["days"] = days, ["later"] = later,
                ["from"] = Later(rule.SinceDate, now.AddDays(-DaysBack).UtcDateTime), ["most"] = OneLook,
            };
            var conditions = TaskRuleTest.Of(TaskRuleTest.Conditions(rule.Conditions), values);
            connection.Execute($"""
                INSERT INTO "TaskRuleRuns" ("RuleId", "TaskId", "Key", "Chain", "InsertDate", "NextDate")
                SELECT @rule, d."TaskId", d."Key", ARRAY[]::int[], @now, @now FROM (
                    SELECT t."TaskId", 'due:' || t."TaskId" || ':' || to_char(t."DueDate", 'YYYY-MM-DD') || COALESCE(' ' || t."DueTime", '') AS "Key",
                        COALESCE(t."DueAt" - make_interval(days => @days), (t."DueDate" - @days + @later + @morning::time) AT TIME ZONE @zone) AS "Moment"
                    FROM "Tasks" t LEFT JOIN "Projects" p USING ("ProjectId")
                    WHERE t."DueDate" BETWEEN @now::date - {DaysBack + 3} AND @now::date + 33 AND t."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND t."ArchivedDate" IS NULL AND p."ArchivedDate" IS NULL
                        AND {TaskAccess.SeesTask(actor, "t")} AND {conditions}) d
                WHERE d."Moment" > @from AND d."Moment" <= @now ORDER BY d."Moment" LIMIT @most ON CONFLICT DO NOTHING
                """, values);
        }

        static DateTimeOffset Later(DateTime since, DateTime back)
        {
            var known = DateTime.SpecifyKind(since, DateTimeKind.Utc);
            return known > back ? known : back;
        }
    }

    /// <summary>Carries out the next run that is due. False when there is none.</summary>
    public bool Next(IUnitOfWork uow)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var (connection, now) = (uow.Connection, clock.GetUtcNow());
        var run = connection.Query<Run>("""
            SELECT n."RunId", n."RuleId", n."TaskId", n."Chain", n."Attempts" FROM "TaskRuleRuns" n WHERE n."State" = 'waiting' AND n."NextDate" <= @now ORDER BY n."NextDate", n."RunId" LIMIT 1 FOR UPDATE SKIP LOCKED
            """, new { now }).FirstOrDefault();
        if (run is null)
            return false;
        var rule = connection.Query<Rule>($"""SELECT {RuleColumns} FROM "TaskRules" r JOIN "Users" u ON u."UserId" = r."OwnerId" WHERE r."RuleId" = @RuleId AND r."IsOn" """, new { run.RuleId }).FirstOrDefault();
        if (rule is null)
        {
            // Turned off a moment ago.
            Forget(connection, run.RunId);
            return true;
        }
        if (ActorOf(connection, rule) is not { } actor)
        {
            Stop(uow, rule, TaskRuleStop.Rights);
            return true;
        }
        var busy = connection.Query<Busy>("""
            SELECT count(*) FILTER (WHERE "State" = 'waiting')::int AS "Waiting", count(*) FILTER (WHERE "State" IN ('done', 'failed') AND "EndedDate" > @hour)::int AS "Hour" FROM "TaskRuleRuns" WHERE "RuleId" = @RuleId
            """, new { rule.RuleId, hour = now.AddHours(-1) }).Single();
        if (busy.Waiting > MostWaiting)
        {
            Stop(uow, rule, TaskRuleStop.Flood);
            return true;
        }
        if (busy.Hour >= MostInHour)
        {
            connection.Execute("""UPDATE "TaskRuleRuns" SET "NextDate" = @later WHERE "RuleId" = @RuleId AND "State" = 'waiting' AND "NextDate" < @later""", new { rule.RuleId, later = now.AddMinutes(10) });
            return true;
        }
        if (!TaskAccess.RightsTo(connection, actor, [run.TaskId]).ContainsKey(run.TaskId))
        {
            // The history of a rule must not say that there is a task which its owner cannot see.
            Forget(connection, run.RunId);
            return true;
        }
        var before = CultureInfo.CurrentUICulture;
        try
        {
            // What the history says is for the owner.
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo(rule.Language is "en" ? "en" : "ar");
            if (!TaskRuleTest.Holds(connection, TaskRuleTest.Conditions(rule.Conditions), run.TaskId))
                End(connection, run, TaskRuleRunState.Skipped, "NoLonger", TaskAutomationTexts.NoLonger.ToString(texts));
            else
                Carry(uow, actor, rule, run);
        }
        finally
        {
            CultureInfo.CurrentUICulture = before;
        }
        return true;
    }

    private void Carry(IUnitOfWork uow, TaskActor actor, Rule rule, Run run)
    {
        var connection = uow.Connection;
        connection.Execute("SAVEPOINT one_run");
        try
        {
            TaskRuleListener.Within([.. run.Chain, rule.RuleId], () =>
            {
                events.Tell(uow, actor, desk.Seen(connection, actor, run.TaskId, null), [(TaskRuleEvents.Acted, new() { To = Text(rule.RuleId) })]);
                foreach (var step in TaskRuleTest.Actions(rule.Actions))
                    Act(uow, actor, run.TaskId, step);
            });
            connection.Execute("RELEASE SAVEPOINT one_run");
            End(connection, run, TaskRuleRunState.Done, null, null);
            connection.Execute("""UPDATE "TaskRules" SET "Failures" = 0 WHERE "RuleId" = @RuleId AND "Failures" > 0""", new { rule.RuleId });
        }
        catch (ValidationError error)
        {
            connection.Execute("ROLLBACK TO SAVEPOINT one_run");
            End(connection, run, TaskRuleRunState.Failed, error.ErrorCode, error.Message);
            if (connection.Query<int>("""UPDATE "TaskRules" SET "Failures" = "Failures" + 1 WHERE "RuleId" = @RuleId RETURNING "Failures" """, new { rule.RuleId }).Single() >= MostFailures)
                Stop(uow, rule, TaskRuleStop.Failures);
        }
        catch (Exception error) when (error is not OperationCanceledException and not OutOfMemoryException)
        {
            // Such as two changes that waited for each other. When the connection itself is gone, this fails too, and the run stays as it was.
            connection.Execute("ROLLBACK TO SAVEPOINT one_run");
            LogFault(journal, error, run.RunId, rule.RuleId);
            var tries = run.Attempts + 1;
            if (tries >= MostTries)
                End(connection, run, TaskRuleRunState.Failed, "Technical", string.Format(CultureInfo.CurrentCulture, TaskAutomationTexts.Technical.ToString(texts), MostTries));
            else
                connection.Execute("""UPDATE "TaskRuleRuns" SET "Attempts" = @tries, "NextDate" = @next WHERE "RunId" = @RunId""", new { run.RunId, tries, next = clock.GetUtcNow().AddMinutes(1 << tries) });
        }
    }

    /// <summary>Does everything with a real task, says how it went, and takes all of it back.</summary>
    public (bool Holds, IReadOnlyList<TaskRuleTry> Steps) Try(IUnitOfWork uow, TaskActor actor, TaskRuleWish rule, int taskId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(rule);
        desk.Seen(uow.Connection, actor, taskId, null);
        var steps = new List<TaskRuleTry>();
        uow.Connection.Execute("SAVEPOINT trial");
        try
        {
            foreach (var step in rule.Actions)
            {
                try
                {
                    Act(uow, actor, taskId, step);
                    steps.Add(new(step.Kind, true, null, null));
                }
                catch (ValidationError error)
                {
                    // A real run would end here and take back what came before.
                    steps.Add(new(step.Kind, false, error.ErrorCode, error.Message));
                    break;
                }
            }
        }
        finally
        {
            uow.Connection.Execute("ROLLBACK TO SAVEPOINT trial");
        }
        return (TaskRuleTest.Holds(uow.Connection, rule.Conditions, taskId), steps);
    }

    private void Act(IUnitOfWork uow, TaskActor actor, int taskId, TaskRuleStep step)
    {
        var connection = uow.Connection;
        var task = desk.Seen(connection, actor, taskId, null);
        switch (step.Kind)
        {
            case TaskRuleAction.Assign:
                desk.Update(uow, actor, taskId, new() { AssigneeId = People(connection, task, step)[0] }, null);
                break;
            case TaskRuleAction.Status:
                desk.Update(uow, actor, taskId, new() { StatusId = StatusOf(connection, task, step.State!) }, null);
                break;
            case TaskRuleAction.Priority:
                desk.Update(uow, actor, taskId, new() { Priority = step.Priority }, null);
                break;
            case TaskRuleAction.Due:
                desk.Update(uow, actor, taskId, new() { DueDate = Day(connection, actor, step.Days!.Value) }, null);
                break;
            case TaskRuleAction.Follow:
                desk.Update(uow, actor, taskId, new() { FollowerIds = [.. (task.FollowerIds ?? []).Union(People(connection, task, step))] }, null);
                break;
            case TaskRuleAction.Task or TaskRuleAction.Subtask:
                var title = Filled(step.Text!, task);
                var wish = new TaskRow { Title = title.Length > TaskDesk.LongestTitle ? title[..TaskDesk.LongestTitle] : title };
                if (step.Kind == TaskRuleAction.Subtask)
                    wish.ParentId = taskId;
                else if (task.ProjectId is int project)
                    wish.ProjectId = project;
                if (step.UserIds.Count + step.Roles.Count > 0)
                    wish.AssigneeId = People(connection, task, step)[0];
                if (step.Days is int days)
                    wish.DueDate = Day(connection, actor, days);
                desk.Create(uow, actor, wish);
                break;
            case TaskRuleAction.Comment:
                comments.Add(uow, actor, taskId, new() { Html = $"<p>{WebUtility.HtmlEncode(Filled(step.Text!, task)).Replace("\n", "<br>", StringComparison.Ordinal)}</p>" }, byRule: true);
                break;
            case TaskRuleAction.Notice:
                foreach (var id in notices.Seeing(connection, actor.CompanyId, taskId, People(connection, task, step)))
                    notices.Tell(connection, id, [TaskNotices.About(taskId, TaskNoticeKinds.Rule, Filled(step.Text!, task))]);
                break;
            case TaskRuleAction.Approval:
                approvals.Ask(uow, new(actor.UserId, actor.CompanyId, actor.Has), TaskSubject.Named, taskId, People(connection, task, step), step.InOrder, step.Text is null ? null : Filled(step.Text, task));
                break;
            default:
                throw new InvalidOperationException($"Unknown action {step.Kind}.");
        }
    }

    /// <summary>The named people first. At least one.</summary>
    private List<int> People(IDbConnection connection, TaskRow task, TaskRuleStep step)
    {
        List<int> found = [.. step.UserIds.Concat(step.Roles.SelectMany(role => role switch
        {
            TaskRulePerson.Owner => [task.OwnerId!.Value],
            TaskRulePerson.Assignee => [.. new[] { task.AssigneeId }.OfType<int>(), .. task.AssigneeIds ?? []],
            TaskRulePerson.Reviewer => task.ReviewerIds ?? [],
            TaskRulePerson.Follower => task.FollowerIds ?? [],
            _ => task.ProjectId is null ? [] : connection.Query<int>("""SELECT COALESCE("ManagerId", "OwnerId") FROM "Projects" WHERE "ProjectId" = @ProjectId""", new { task.ProjectId }),
        })).Distinct()];
        return found.Count > 0 ? found : throw new ValidationError("NobodyFound", null, TaskAutomationTexts.NobodyFound.ToString(texts));
    }

    /// <summary>Its status when that means the same already, otherwise the first one of its workflow.</summary>
    private int StatusOf(IDbConnection connection, TaskRow task, string state) => task.State == state ? task.StatusId!.Value : connection.Query<int?>("""
        SELECT "StatusId" FROM "TaskStatuses" WHERE "WorkflowId" = (SELECT "WorkflowId" FROM "TaskStatuses" WHERE "StatusId" = @StatusId) AND "Category" = @state ORDER BY "Position", "StatusId" LIMIT 1
        """, new { task.StatusId, state }).FirstOrDefault() ?? throw new ValidationError("NoSuchStatus", null, TaskAutomationTexts.NoSuchStatus.ToString(texts));

    private DateOnly Day(IDbConnection connection, TaskActor actor, int days) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), ReaderZone.Of(TaskNotices.ZoneOf(connection, actor.UserId))).DateTime).AddDays(days);

    private static string Filled(string text, TaskRow task) => text.Replace("{number}", $"T-{task.TaskId}", StringComparison.Ordinal).Replace("{title}", task.Title, StringComparison.Ordinal);

    /// <summary>The owner as they are now. Null when they left or may no longer have rules.</summary>
    private TaskActor? ActorOf(IDbConnection connection, Rule rule) => rule.IsActive && actors.Of(connection, rule.OwnerId) is { } actor && actor.Has(TaskRulePermissions.Automate) ? actor : null;

    private void Stop(IUnitOfWork uow, Rule rule, string reason)
    {
        if (!TaskRules.TurnOff(uow.Connection, rule.RuleId, reason, clock.GetUtcNow()))
            return;
        if (rule.IsActive)
            notices.Tell(uow.Connection, rule.OwnerId, [new(TaskNoticeKinds.RuleStopped, TaskRules.Address, [rule.Name])]);
    }

    private void End(IDbConnection connection, Run run, string state, string? code, string? message) => connection.Execute("""
        UPDATE "TaskRuleRuns" SET "State" = @state, "ErrorCode" = @code, "Message" = @message, "EndedDate" = @now, "Attempts" = @tries WHERE "RunId" = @RunId
        """, new { run.RunId, state, code, message = message?.Length > LongestMessage ? message[..LongestMessage] : message, now = clock.GetUtcNow(), tries = run.Attempts + 1 });

    private static void Forget(IDbConnection connection, long runId) => connection.Execute("""DELETE FROM "TaskRuleRuns" WHERE "RunId" = @runId""", new { runId });

    private static string Text(int number) => number.ToString(CultureInfo.InvariantCulture);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Run {RunId} of rule {RuleId} met a fault and is tried again")]
    private static partial void LogFault(ILogger logger, Exception exception, long runId, int ruleId);
}

public sealed class TaskRuleJob(TaskRuleRunner runner, ISqlConnections connections) : IJob
{
    /// <summary>In one minute. The rest comes in the next.</summary>
    private const int MostAtOnce = 500;

    public string Key => "task-rules";
    public LocalText Name => TaskAutomationTexts.Job;
    public LocalText About => TaskAutomationTexts.JobAbout;
    public LocalText Result => TaskAutomationTexts.JobResult;
    public TimeSpan Every => TimeSpan.FromMinutes(1);

    public Task<int> RunAsync(CancellationToken cancellationToken)
    {
        using var connection = connections.NewFor<TaskRow>();
        using (var work = new UnitOfWork(connection))
        {
            runner.Watch(work);
            work.Commit();
        }
        var count = 0;
        while (count < MostAtOnce && !cancellationToken.IsCancellationRequested)
        {
            using var work = new UnitOfWork(connection);
            if (!runner.Next(work))
                break;
            work.Commit();
            count++;
        }
        return Task.FromResult(count);
    }
}
