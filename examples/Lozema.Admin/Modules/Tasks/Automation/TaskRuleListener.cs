using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

/// <summary>
/// TM-15.1. Writes down, in the transaction of the change itself, which rules it starts. <see cref="TaskRuleRunner"/> carries them out a
/// moment later. So a change is as fast as before, a rule that fails cannot stop it, and a restart loses nothing.
/// </summary>
public sealed class TaskRuleListener(NoticeStore people, ITextLocalizer texts, TimeProvider clock) : ITaskListener
{
    /// <summary>So many rules may follow from each other.</summary>
    public const int Deepest = 5;

    /// <summary>The rules that are at work here, the first one first. Empty when a person makes the change.</summary>
    private static readonly AsyncLocal<int[]?> chain = new();

    private sealed class Candidate
    {
        public int RuleId { get; set; }
        public int OwnerId { get; set; }
        public string Trigger { get; set; } = "";
        public string Conditions { get; set; } = "";
    }

    internal static void Within(int[] rules, Action act)
    {
        var before = chain.Value;
        chain.Value = rules;
        try
        {
            act();
        }
        finally
        {
            chain.Value = before;
        }
    }

    public void Happened(IUnitOfWork uow, TaskActor actor, TaskRow task, IReadOnlyList<TaskEvent> events)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(task);
        ArgumentNullException.ThrowIfNull(events);
        // One change starts a rule once, even when it says the same thing in two ways.
        var started = events.SelectMany(one => TriggersOf(one, task).Select(found => (found.Trigger, found.TaskId, one.EventId))).DistinctBy(one => one.Trigger).ToDictionary(one => one.Trigger);
        if (started.Count == 0)
            return;
        var rules = uow.Connection.Query<Candidate>("""
            SELECT "RuleId", "OwnerId", "Trigger", "Conditions"::text AS "Conditions" FROM "TaskRules" WHERE "CompanyId" = @CompanyId AND "IsOn" AND "Trigger" = ANY(@triggers) ORDER BY "RuleId"
            """, new { actor.CompanyId, triggers = started.Keys.ToArray() }).ToList();
        if (rules.Count == 0)
            return;
        // What the owner of a rule cannot see leaves no trace with them, neither a line nor a number. Whether they still have their rights, the runner asks.
        var owners = rules.Select(rule => rule.OwnerId).Distinct().ToArray();
        var haveAll = people.PeopleWith(uow.Connection, TaskPermissions.All);
        var seeing = started.Values.Select(one => one.TaskId).Distinct().ToDictionary(id => id, id => TaskAccess.WhoSees(uow.Connection, actor.CompanyId, id, owners, haveAll));
        var behind = chain.Value ?? [];
        foreach (var rule in rules)
        {
            var (_, taskId, eventId) = started[rule.Trigger];
            if (!seeing[taskId].Contains(rule.OwnerId) || !TaskRuleTest.Holds(uow.Connection, TaskRuleTest.Conditions(rule.Conditions), taskId))
                continue;
            var (code, message) = behind.Contains(rule.RuleId) ? ("Circle", TaskAutomationTexts.Circle.ToString(texts))
                : behind.Length >= Deepest ? ("TooDeep", string.Format(CultureInfo.CurrentCulture, TaskAutomationTexts.TooDeep.ToString(texts), Deepest)) : ((string?)null, (string?)null);
            uow.Connection.Execute($"""
                INSERT INTO "TaskRuleRuns" ("RuleId", "TaskId", "Key", "Chain", "State", "ErrorCode", "Message", "InsertDate", "NextDate", "EndedDate")
                VALUES (@RuleId, @taskId, @key, @behind, @state, @code, @message, @now, @now, @ended) ON CONFLICT DO NOTHING
                """, new
            {
                rule.RuleId, taskId, key = $"event:{eventId}", behind, state = code is null ? TaskRuleRunState.Waiting : TaskRuleRunState.Skipped, code, message, now = clock.GetUtcNow(),
                ended = code is null ? (DateTimeOffset?)null : clock.GetUtcNow(),
            });
        }
    }

    private static IEnumerable<(string Trigger, int TaskId)> TriggersOf(TaskEvent one, TaskRow task)
    {
        var id = task.TaskId!.Value;
        switch (one.Kind)
        {
            case TaskEventKinds.Created:
                yield return (TaskRuleTrigger.Created, id);
                break;
            case TaskEventKinds.Status:
                yield return (TaskRuleTrigger.Status, id);
                if (one.Data.IsCompletion)
                {
                    yield return (TaskRuleTrigger.Completed, id);
                    if (task.ParentId is int parent)
                        yield return (TaskRuleTrigger.SubtaskDone, parent);
                }
                break;
            case TaskEventKinds.Assigned when one.Data.To is not null:
            case TaskEventKinds.People when one.Data.Role == TaskPersonRole.Assignee && one.Data.Added is { Count: > 0 }:
                yield return (TaskRuleTrigger.Assigned, id);
                break;
            case TaskEventKinds.Priority:
                yield return (TaskRuleTrigger.Priority, id);
                break;
            case TaskApprovalEvents.Asked:
                yield return (TaskRuleTrigger.ApprovalAsked, id);
                break;
            case TaskApprovalEvents.Decided when one.Data.To == Approvals.ApprovalState.Rejected:
                yield return (TaskRuleTrigger.ApprovalRejected, id);
                break;
            // The part for dependencies tells it on the task that became free.
            case "unblocked":
                yield return (TaskRuleTrigger.Unblocked, id);
                break;
            default:
                break;
        }
    }
}
