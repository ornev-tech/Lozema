namespace Lozema.Admin.Tasks;

/// <summary>The words that pages of the tasks share. A page reads them as <c>Site.Tasks.*</c>. A part of the module keeps its own in its folder.</summary>
[NestedLocalTexts(Prefix = "Site.Tasks.")]
public static class TaskTexts
{
    public static readonly LocalText Section = "إدارة المهام";
    public static readonly LocalText Mine = "مهامي";
    public static readonly LocalText New = "مهمة جديدة";
    public static readonly LocalText Views = "أي المهام";
    public static readonly LocalText Assigned = "مسندة إليّ";
    public static readonly LocalText AllAssigned = "عرض كل المسندة إليّ";
    public static readonly LocalText Created = "أنشأتها";
    public static readonly LocalText Delegated = "أسندتها لغيري";
    public static readonly LocalText Watching = "أتابعها";
    public static readonly LocalText Reviewing = "بانتظار مراجعتي";
    public static readonly LocalText Blocked = "المتوقفة";
    public static readonly LocalText Completed = "المكتملة";
    public static readonly LocalText Favorites = "المفضلة";
    public static readonly LocalText Seen = "شوهدت حديثًا";
    public static readonly LocalText Overdue = "متأخرة";
    public static readonly LocalText Today = "اليوم";
    public static readonly LocalText Tomorrow = "غدًا";
    public static readonly LocalText Week = "هذا الأسبوع";
    public static readonly LocalText Upcoming = "لاحقًا";
    public static readonly LocalText NoDate = "بلا تاريخ";
    public static readonly LocalText Complete = "إكمال: {0}";
    public static readonly LocalText CompleteAll = "إكمال";
    public static readonly LocalText Reopen = "إعادة فتح: {0}";
    public static readonly LocalText Choose = "تحديد: {0}";
    public static readonly LocalText Done = "اكتملت: {0}";
    public static readonly LocalText Undo = "تراجع";
    public static readonly LocalText Open = "فتح المهمة";
    public static readonly LocalText SetStatus = "الحالة";
    public static readonly LocalText SetPriority = "الأولوية";
    public static readonly LocalText SetDue = "تاريخ الاستحقاق";
    public static readonly LocalText NextWeek = "بعد أسبوع";
    public static readonly LocalText OtherDay = "يوم آخر…";
    public static readonly LocalText ClearDate = "إزالة التاريخ";
    public static readonly LocalText Delegate = "إسناد إلى…";
    public static readonly LocalText Assign = "إسناد";
    public static readonly LocalText AddFavorite = "إضافة إلى المفضلة";
    public static readonly LocalText RemoveFavorite = "إزالة من المفضلة";
    public static readonly LocalText Up = "نقل إلى أعلى";
    public static readonly LocalText Down = "نقل إلى أسفل";
    public static readonly LocalText Archive = "أرشفة";
    public static readonly LocalText Archived = "أُرشفت المهام: {0}";
    public static readonly LocalText Changed = "تغيّرت المهام: {0}";
    public static readonly LocalText NotChanged = "لم تتغير المهام: {0}";
    public static readonly LocalText Chosen = "المهام المحددة: {0}";
    public static readonly LocalText ClearChosen = "إلغاء التحديد";
    public static readonly LocalText Moved = "{0}: في الموضع {1} من {2}";
    public static readonly LocalText Private = "خاصة بي";
    public static readonly LocalText IsFavorite = "في المفضلة";
    public static readonly LocalText SubtasksOf = "المهام الفرعية المكتملة: {0} من {1}";
    public static readonly LocalText More = "عرض المزيد";
    public static readonly LocalText Reload = "إعادة المحاولة";
    public static readonly LocalText NotLoaded = "لم تُحمّل المهام.";
    public static readonly LocalText Nothing = "لا مهام هنا";
    public static readonly LocalText NothingText = "أضف مهمة لنفسك، أو اختر عرضًا آخر.";
    public static readonly LocalText NothingAssigned = "لا مهام مفتوحة مسندة إليك";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText Day = "اليوم المطلوب";
    public static readonly LocalText DayNeeded = "اختر يومًا.";
    public static readonly LocalText PersonNeeded = "اختر شخصًا.";
    public static readonly LocalText Person = "الشخص";
}

/// <summary>The words of the small form that opens over every page. The server sends them with it, so no page loads them before.</summary>
[NestedLocalTexts(Prefix = "Site.TaskQuick.")]
public static class QuickTexts
{
    public static readonly LocalText Title = "مهمة جديدة";
    public static readonly LocalText What = "ما المطلوب؟";
    public static readonly LocalText Needed = "اكتب عنوان المهمة.";
    public static readonly LocalText Due = "تاريخ الاستحقاق";
    public static readonly LocalText Priority = "الأولوية";
    public static readonly LocalText Assignee = "المسند إليه";
    public static readonly LocalText Project = "المشروع";
    public static readonly LocalText NoProject = "بلا مشروع";
    public static readonly LocalText Sees = "من يراها";
    public static readonly LocalText SeesHint = "من تُسند إليه المهمة يراها دائمًا.";
    public static readonly LocalText ByRule = "حسب المشروع والمسند إليه";
    public static readonly LocalText More = "حقول أكثر";
    public static readonly LocalText Less = "حقول أقل";
    public static readonly LocalText Add = "إضافة";
    public static readonly LocalText Another = "إضافة مهمة أخرى بعدها";
    public static readonly LocalText Added = "أُضيفت المهمة T-{0}";
    public static readonly LocalText Open = "فتح";
    public static readonly LocalText NotSent = "لم تُضف المهمة. تحقق من الاتصال ثم حاول ثانية.";
    public static readonly LocalText BadDate = "صحح التاريخ أولًا.";
}
