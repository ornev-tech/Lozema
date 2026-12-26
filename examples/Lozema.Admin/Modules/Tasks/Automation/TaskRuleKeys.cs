namespace Lozema.Admin.Tasks;

[NestedPermissionKeys, DisplayText("إدارة المهام")]
public static class TaskRulePermissions
{
    [DescriptionText("كتابة قواعد تعمل على المهام تلقائيًا بصلاحياته"), ImplicitPermission(TaskPermissions.View)]
    public const string Automate = "Tasks:Automate";
}

/// <summary>What starts a rule.</summary>
[EnumKey("Tasks.RuleTrigger")]
public abstract class TaskRuleTrigger : StringEnum
{
    [DescriptionText("إضافة مهمة")]
    public const string Created = "created";
    [DescriptionText("تغيّر الحالة")]
    public const string Status = "status";
    [DescriptionText("إسناد المهمة")]
    public const string Assigned = "assigned";
    [DescriptionText("تغيّر الأولوية")]
    public const string Priority = "priority";
    [DescriptionText("اقتراب الموعد")]
    public const string DueSoon = "dueSoon";
    [DescriptionText("تأخر المهمة")]
    public const string Overdue = "overdue";
    [DescriptionText("اكتمال المهمة")]
    public const string Completed = "completed";
    [DescriptionText("طلب موافقة")]
    public const string ApprovalAsked = "approvalAsked";
    [DescriptionText("رفض الموافقة")]
    public const string ApprovalRejected = "approvalRejected";
    [DescriptionText("اكتمال ما كانت المهمة تنتظره")]
    public const string Unblocked = "unblocked";
    [DescriptionText("اكتمال مهمة فرعية")]
    public const string SubtaskDone = "subtaskDone";

    public static readonly IReadOnlyList<string> All = [Created, Status, Assigned, Priority, DueSoon, Overdue, Completed, ApprovalAsked, ApprovalRejected, Unblocked, SubtaskDone];
}

/// <summary>What a rule does. All of it stays inside the application: no script, no letter, no call to another server.</summary>
[EnumKey("Tasks.RuleAction")]
public abstract class TaskRuleAction : StringEnum
{
    [DescriptionText("إسناد المهمة")]
    public const string Assign = "assign";
    [DescriptionText("تغيير الحالة")]
    public const string Status = "status";
    [DescriptionText("تغيير الأولوية")]
    public const string Priority = "priority";
    [DescriptionText("تحديد الموعد")]
    public const string Due = "due";
    [DescriptionText("إضافة متابعين")]
    public const string Follow = "follow";
    [DescriptionText("إضافة مهمة")]
    public const string Task = "task";
    [DescriptionText("إضافة مهمة فرعية")]
    public const string Subtask = "subtask";
    [DescriptionText("كتابة تعليق")]
    public const string Comment = "comment";
    [DescriptionText("إرسال إشعار داخلي")]
    public const string Notice = "notice";
    [DescriptionText("طلب موافقة")]
    public const string Approval = "approval";
}

/// <summary>People whom a rule finds in the task when it runs.</summary>
[EnumKey("Tasks.RulePerson")]
public abstract class TaskRulePerson : StringEnum
{
    [DescriptionText("مالك المهمة")]
    public const string Owner = "owner";
    [DescriptionText("المسندة إليه")]
    public const string Assignee = "assignee";
    [DescriptionText("المراجعون")]
    public const string Reviewer = "reviewer";
    [DescriptionText("المتابعون")]
    public const string Follower = "follower";
    [DescriptionText("مدير المشروع")]
    public const string Manager = "manager";

    public static readonly IReadOnlyList<string> All = [Owner, Assignee, Reviewer, Follower, Manager];
}

[EnumKey("Tasks.RuleRun")]
public abstract class TaskRuleRunState : StringEnum
{
    [DescriptionText("في الانتظار")]
    public const string Waiting = "waiting";
    [DescriptionText("نُفّذت")]
    public const string Done = "done";
    [DescriptionText("لم تُنفّذ")]
    public const string Failed = "failed";
    [DescriptionText("تُركت")]
    public const string Skipped = "skipped";
}

[EnumKey("Tasks.RuleStop")]
public abstract class TaskRuleStop : StringEnum
{
    [DescriptionText("لم تعد لدى صاحبها الصلاحية")]
    public const string Rights = "rights";
    [DescriptionText("رُفضت مرات متتالية كثيرة")]
    public const string Failures = "failures";
    [DescriptionText("انتظرت مهام أكثر من الحد")]
    public const string Flood = "flood";
}

public static class TaskRuleEvents
{
    /// <summary>A rule acts now. "To" is its key, and what it did follows as events of their own.</summary>
    public const string Acted = "ruleActed";
}

[NestedLocalTexts(Prefix = "Site.TaskAutomation.")]
public static class TaskAutomationTexts
{
    public static readonly LocalText NoSuchRule = "القاعدة غير موجودة.";
    public static readonly LocalText NameNeeded = "اكتب اسمًا للقاعدة بحد أقصى {0} حرف.";
    public static readonly LocalText TriggerNeeded = "اختر متى تعمل القاعدة. واقتراب الموعد يحتاج إلى عدد أيام من 0 إلى {0}.";
    public static readonly LocalText WrongCondition = "الشرط رقم {0} غير مكتمل.";
    public static readonly LocalText WrongAction = "الإجراء رقم {0} غير مكتمل.";
    public static readonly LocalText ActionsNeeded = "اختر من إجراء واحد إلى {0} إجراءات.";
    public static readonly LocalText TooManyConditions = "{0} شروط بحد أقصى.";
    public static readonly LocalText TooManyRules = "لديك {0} قاعدة، وهذا هو الحد الأقصى.";
    public static readonly LocalText NobodyFound = "لا أحد في المهمة بهذا الدور.";
    public static readonly LocalText NoSuchStatus = "سير عمل هذه المهمة ليست فيه هذه الحالة.";
    public static readonly LocalText Circle = "بدأت هذه القاعدة السلسلة نفسها، فتوقفت حتى لا تدور بلا نهاية.";
    public static readonly LocalText TooDeep = "سلسلة القواعد أطول من {0}، فتوقفت هنا.";
    public static readonly LocalText NoLonger = "لم تعد الشروط متحققة عند التنفيذ.";
    public static readonly LocalText Technical = "تعذر التنفيذ بسبب عطل. حاولنا {0} مرات.";
    public static readonly LocalText Job = "قواعد المهام";
    public static readonly LocalText JobAbout = "ينفّذ ما بدأته القواعد، ويراقب المواعيد لها.";
    public static readonly LocalText JobResult = "مرات عمل القواعد: {0}";
}
