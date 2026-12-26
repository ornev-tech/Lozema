namespace Lozema.Admin.Tasks;

/// <summary>Rules to begin with. Choosing one fills the editor; nothing is stored before the person saves it.</summary>
[NestedLocalTexts(Prefix = "Site.TaskRuleTemplates.")]
public static class TaskRuleTemplates
{
    public static readonly LocalText Overdue = "نبّه المالك عند التأخر";
    public static readonly LocalText OverdueText = "تأخرت المهمة عن موعدها";
    public static readonly LocalText Urgent = "أسرع بالمهام العاجلة";
    public static readonly LocalText UrgentText = "أصبحت المهمة عاجلة";
    public static readonly LocalText Rejected = "أعد العمل بعد رفض الموافقة";
    public static readonly LocalText RejectedText = "رُفضت الموافقة، راجع السبب وأكمل العمل";
    public static readonly LocalText Unblocked = "ابدأ عندما يكتمل ما قبلها";
    public static readonly LocalText Subtask = "أخبر المالك بتقدم المهام الفرعية";
    public static readonly LocalText SubtaskText = "اكتملت مهمة فرعية";
    public static readonly LocalText FollowUp = "تابع بعد الاكتمال";
    public static readonly LocalText FollowUpText = "متابعة: {title}";

    private static readonly string[] Owner = [TaskRulePerson.Owner], Assignee = [TaskRulePerson.Assignee], Both = [TaskRulePerson.Owner, TaskRulePerson.Manager], IsUrgent = [TaskPriority.Urgent];

    public static IReadOnlyList<TaskRuleWish> All(ITextLocalizer texts) =>
    [
        Of(texts, Overdue, TaskRuleTrigger.Overdue, new TaskRuleStep { Kind = TaskRuleAction.Notice, Roles = Owner, Text = OverdueText.ToString(texts) }, new() { Kind = TaskRuleAction.Priority, Priority = TaskPriority.High }),
        new()
        {
            Name = Urgent.ToString(texts), Trigger = TaskRuleTrigger.Priority, Conditions = [new() { Field = TaskRuleTest.Priority, Values = IsUrgent }],
            Actions = [new() { Kind = TaskRuleAction.Due, Days = 1 }, new() { Kind = TaskRuleAction.Notice, Roles = Both, Text = UrgentText.ToString(texts) }],
        },
        Of(texts, Rejected, TaskRuleTrigger.ApprovalRejected, new() { Kind = TaskRuleAction.Status, State = TaskState.Active }, new() { Kind = TaskRuleAction.Notice, Roles = Assignee, Text = RejectedText.ToString(texts) }),
        Of(texts, Unblocked, TaskRuleTrigger.Unblocked, new TaskRuleStep { Kind = TaskRuleAction.Status, State = TaskState.ToDo }),
        Of(texts, Subtask, TaskRuleTrigger.SubtaskDone, new TaskRuleStep { Kind = TaskRuleAction.Notice, Roles = Owner, Text = SubtaskText.ToString(texts) }),
        Of(texts, FollowUp, TaskRuleTrigger.Completed, new TaskRuleStep { Kind = TaskRuleAction.Task, Roles = Owner, Text = FollowUpText.ToString(texts), Days = 7 }),
    ];

    private static TaskRuleWish Of(ITextLocalizer texts, LocalText name, string trigger, params TaskRuleStep[] steps) => new() { Name = name.ToString(texts), Trigger = trigger, Actions = steps };
}
