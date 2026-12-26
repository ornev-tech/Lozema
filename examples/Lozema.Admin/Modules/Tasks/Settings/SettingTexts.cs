namespace Lozema.Admin.Tasks;

/// <summary>What the server says about workflows, categories and own fields.</summary>
[NestedLocalTexts(Prefix = "Site.TaskSettingRules.")]
public static class TaskSettingTexts
{
    public static readonly LocalText NoSuchWorkflow = "سير العمل غير موجود.";
    public static readonly LocalText WrongStatuses = "يحتاج سير العمل إلى حالة مفتوحة تبدأ بها المهام، وإلى حالة مكتملة، و{0} حالة بحد أقصى.";
    public static readonly LocalText StatusNamedTwice = "لكل حالة اسم مختلف: {0}";
    public static readonly LocalText MeaningStays = "في الحالة \"{0}\" مهام، فلا يتغير معناها. أضف حالة جديدة وانقل المهام إليها.";
    public static readonly LocalText StatusInUse = "في الحالة \"{0}\" مهام. اختر الحالة التي تنتقل إليها.";
    public static readonly LocalText WrongReplacement = "الحالة البديلة ليست في سير العمل الجديد.";
    public static readonly LocalText DefaultStays = "هذا سير العمل الأساسي. اجعل غيره الأساسي أولًا.";
    public static readonly LocalText WorkflowHasProjects = "مشاريع تستخدم سير العمل هذا، فلا يمكن حذفه.";
    public static readonly LocalText ReopenedByManagers = "صاحب المهمة أو مدير مشروعها فقط يعيد فتحها.";
    public static readonly LocalText NeverReopened = "سير العمل لا يسمح بإعادة فتح المهام المنتهية.";
}
