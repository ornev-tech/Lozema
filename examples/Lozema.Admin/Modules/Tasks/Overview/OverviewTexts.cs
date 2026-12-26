namespace Lozema.Admin.Tasks;

/// <summary>The words of the first page of the tasks.</summary>
[NestedLocalTexts(Prefix = "Site.TaskOverview.")]
public static class OverviewTexts
{
    public static readonly LocalText Title = "نظرة عامة على المهام";
    public static readonly LocalText Mine = "المسندة إليّ";
    public static readonly LocalText Overdue = "متأخرة";
    public static readonly LocalText Today = "مستحقة اليوم";
    public static readonly LocalText Week = "خلال سبعة أيام";
    public static readonly LocalText NoDate = "بلا تاريخ";
    public static readonly LocalText Reviewing = "بانتظار مراجعتي";
    public static readonly LocalText Delegated = "أسندتها لغيري";
    public static readonly LocalText Show = "عرض المهام";
    public static readonly LocalText Next = "أقرب المواعيد";
    public static readonly LocalText AllMine = "كل مهامي";
    public static readonly LocalText NothingNext = "لا مهام مفتوحة مسندة إليك بتاريخ استحقاق.";
    public static readonly LocalText Latest = "آخر ما تغيّر";
    public static readonly LocalText NothingLatest = "لم تتغير أي مهمة بعد.";
    public static readonly LocalText Projects = "المشاريع";
    public static readonly LocalText NoProjects = "لا مشاريع مفتوحة تراها.";
    public static readonly LocalText DoneOf = "المهام المكتملة: {0} من {1}";
    public static readonly LocalText NoTasks = "بلا مهام";
    public static readonly LocalText NotLoaded = "لم يُحمّل هذا الجزء.";
}
