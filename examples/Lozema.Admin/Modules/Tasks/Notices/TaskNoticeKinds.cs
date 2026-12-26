using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

/// <summary>
/// What a person hears about tasks. <c>{0}</c> is always the task, read with the rights of the reader. The keys are stored and never change.
/// </summary>
[NestedLocalTexts(Prefix = "Site.TaskNoticeKinds.")]
public static class TaskNoticeKinds
{
    public const string Assigned = "TaskAssigned", Review = "TaskReview", Mentioned = "TaskMentioned", Commented = "TaskCommented", Completed = "TaskCompleted", Reopened = "TaskReopened",
        Status = "TaskStatus", Priority = "TaskPriority", Due = "TaskDue", Unblocked = "TaskUnblocked", DueSoon = "TaskDueSoon", Overdue = "TaskOverdue", Escalated = "TaskEscalated",
        Reminder = "TaskReminder", Daily = "TaskDaily", Weekly = "TaskWeekly", Project = "TaskProject",
        Rule = "TaskRule", RuleStopped = "TaskRuleStopped";

    public static readonly LocalText AssignedName = "إسناد مهمة إليّ";
    public static readonly LocalText AssignedText = "أسند إليك {1} المهمة: {0}";
    public static readonly LocalText ReviewName = "اختياري مراجعًا لمهمة";
    public static readonly LocalText ReviewText = "اختارك {1} لمراجعة المهمة: {0}";
    public static readonly LocalText MentionedName = "ذكري في تعليق";
    public static readonly LocalText MentionedText = "ذكرك {1} في تعليق على المهمة: {0}";
    public static readonly LocalText CommentedName = "تعليق على مهمة تخصني";
    public static readonly LocalText CommentedText = "علّق {1} على المهمة: {0}";
    public static readonly LocalText CompletedName = "اكتمال مهمة تخصني";
    public static readonly LocalText CompletedText = "أكمل {1} المهمة: {0}";
    public static readonly LocalText ReopenedName = "إعادة فتح مهمة تخصني";
    public static readonly LocalText ReopenedText = "أعاد {1} فتح المهمة: {0}";
    public static readonly LocalText StatusName = "تغيّر حالة مهمة تخصني";
    public static readonly LocalText StatusText = "غيّر {1} حالة المهمة: {0}";
    public static readonly LocalText PriorityName = "تغيّر أولوية مهمة تخصني";
    public static readonly LocalText PriorityText = "غيّر {1} أولوية المهمة: {0}";
    public static readonly LocalText DueName = "تغيّر موعد مهمة تخصني";
    public static readonly LocalText DueText = "غيّر {1} موعد المهمة: {0}";
    public static readonly LocalText UnblockedName = "اكتمال ما كانت مهمتي تنتظره";
    public static readonly LocalText UnblockedText = "اكتمل ما كانت تنتظره المهمة، ويمكن البدء فيها: {0}";
    public static readonly LocalText DueSoonName = "اقتراب موعد مهمتي";
    public static readonly LocalText DueSoonText = "الموعد {1} للمهمة: {0}";
    public static readonly LocalText OverdueName = "تأخر مهمتي";
    public static readonly LocalText OverdueText = "تأخرت المهمة، وكان موعدها {1}: {0}";
    public static readonly LocalText EscalatedName = "تأخر مهمة في مشروع أديره";
    public static readonly LocalText EscalatedText = "تأخرت مهمة في مشروعك منذ {1}: {0}";
    public static readonly LocalText ReminderName = "تذكير وضعته لنفسي";
    public static readonly LocalText ReminderText = "تذكير بالمهمة: {0}";
    public static readonly LocalText DailyName = "ملخص اليوم";
    public static readonly LocalText DailyText = "مهامك اليوم: {0}، والمتأخرة: {1}";
    public static readonly LocalText WeeklyName = "ملخص الأسبوع";
    public static readonly LocalText WeeklyText = "مهامك في الأيام السبعة القادمة: {0}، والمتأخرة: {1}، وما أكملته في السبعة الماضية: {2}";
    public static readonly LocalText ProjectName = "إضافتي إلى مشروع";
    public static readonly LocalText ProjectText = "أضافك {1} إلى المشروع: {0}";
    public static readonly LocalText RuleName = "إشعار من قاعدة تلقائية";
    public static readonly LocalText RuleText = "{1}، في المهمة: {0}";
    public static readonly LocalText RuleStoppedName = "توقف قاعدة كتبتها";
    public static readonly LocalText RuleStoppedText = "أوقف النظام قاعدتك التلقائية: {0}";

    public static IReadOnlyList<NoticeKind> All =>
    [
        new(Assigned, AssignedName, AssignedText, "check", TaskPermissions.View),
        new(Review, ReviewName, ReviewText, "check", TaskPermissions.View),
        new(Mentioned, MentionedName, MentionedText, "user", TaskPermissions.View),
        new(Commented, CommentedName, CommentedText, "mail", TaskPermissions.View),
        new(Completed, CompletedName, CompletedText, "check", TaskPermissions.View),
        new(Reopened, ReopenedName, ReopenedText, "refresh", TaskPermissions.View),
        new(Status, StatusName, StatusText, "refresh", TaskPermissions.View),
        new(Priority, PriorityName, PriorityText, "alert", TaskPermissions.View),
        new(Due, DueName, DueText, "calendar", TaskPermissions.View),
        new(Unblocked, UnblockedName, UnblockedText, "check", TaskPermissions.View),
        new(DueSoon, DueSoonName, DueSoonText, "clock", TaskPermissions.View),
        new(Overdue, OverdueName, OverdueText, "alert", TaskPermissions.View),
        new(Escalated, EscalatedName, EscalatedText, "alert", TaskPermissions.View),
        new(Reminder, ReminderName, ReminderText, "bell", TaskPermissions.View),
        new(Daily, DailyName, DailyText, "list", TaskPermissions.View),
        new(Weekly, WeeklyName, WeeklyText, "list", TaskPermissions.View),
        new(Project, ProjectName, ProjectText, "users", TaskPermissions.View),
        new(Rule, RuleName, RuleText, "bell", TaskPermissions.View),
        new(RuleStopped, RuleStoppedName, RuleStoppedText, "alert", TaskPermissions.View),
    ];
}

/// <summary>Only what the server says about notices and reminders.</summary>
[NestedLocalTexts(Prefix = "Site.TaskNoticeRules.")]
public static class TaskNoticeTexts
{
    public static readonly LocalText WrongTime = "الوقت بصيغة مثل 08:30.";
    public static readonly LocalText WrongQuiet = "حدد بداية ساعات الهدوء ونهايتها، وهما مختلفتان.";
    public static readonly LocalText WrongReminder = "اختر وقتًا قبل الموعد أو بعده بحد أقصى 31 يومًا، أو يومًا وساعة لم يمرّا بعد.";
    public static readonly LocalText WrongDays = "عدد الأيام من {0} إلى {1}.";
    public static readonly LocalText TooManyReminders = "{0} تذكيرات بحد أقصى.";
    public static readonly LocalText Job = "تذكيرات المهام";
    public static readonly LocalText JobAbout = "يرسل تذكيرات المواعيد والمهام المتأخرة والملخصات، وما تأجل إلى ما بعد ساعات الهدوء.";
    public static readonly LocalText JobResult = "إشعارات أُرسلت: {0}";
}
