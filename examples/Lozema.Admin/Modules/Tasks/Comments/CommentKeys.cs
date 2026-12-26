namespace Lozema.Admin.Tasks;

/// <summary>What a person may do with the comments of a task that they see. See docs/tasks/permissions.md.</summary>
[NestedPermissionKeys, DisplayText("إدارة المهام")]
public static class TaskCommentPermissions
{
    [DescriptionText("كتابة التعليقات وإرفاق الملفات في المهام التي يراها"), ImplicitPermission(TaskPermissions.View)]
    public const string Write = "Tasks:Comment";
    /// <summary>Reading and writing them. Whoever lacks it is not told that there are any.</summary>
    [DescriptionText("قراءة الملاحظات الداخلية وكتابتها"), ImplicitPermission(Write)]
    public const string Internal = "Tasks:InternalNotes";
}

/// <summary>Stored, so none of them ever changes its name.</summary>
public static class TaskCommentEvents
{
    /// <summary>"To" of the event is the key of the comment, or of the file. An internal note has no event, because the history is read by everybody who sees the task.</summary>
    public const string Commented = "commented", CommentRemoved = "commentRemoved", FileAdded = "fileAdded", FileRemoved = "fileRemoved";
}

[EnumKey("Tasks.CommentReaction")]
public abstract class CommentReaction : StringEnum
{
    [DescriptionText("موافق")]
    public const string Agree = "agree";
    [DescriptionText("شكرًا")]
    public const string Thanks = "thanks";
    [DescriptionText("تم")]
    public const string Done = "done";
    [DescriptionText("اطلعت")]
    public const string Seen = "seen";
    [DescriptionText("لدي سؤال")]
    public const string Question = "question";
}

/// <summary>Only what the server says.</summary>
[NestedLocalTexts(Prefix = "Site.TaskCommentRules.")]
public static class TaskCommentTexts
{
    public static readonly LocalText NoSuchComment = "التعليق غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText TextNeeded = "اكتب تعليقًا، بحد أقصى {0} حرف.";
    public static readonly LocalText CannotMention = "{0} لا يستطيع رؤية هذا التعليق، فلا يمكن ذكره فيه.";
    public static readonly LocalText TooManyMentions = "{0} شخصًا بحد أقصى في التعليق الواحد.";
    public static readonly LocalText OnlyAuthor = "كاتب التعليق فقط يعدّله.";
    public static readonly LocalText OnlyAuthorOrManager = "كاتب التعليق أو صاحب المهمة أو مدير مشروعها فقط يحذفه.";
    public static readonly LocalText IsRemoved = "حُذف هذا التعليق.";
    public static readonly LocalText OnlyFirst = "تُثبّت التعليقات وليس الردود، و{0} تعليقات بحد أقصى في المهمة.";
    public static readonly LocalText NoSuchFile = "الملف غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText FileTooLarge = "الملف أكبر من {0} م.ب.";
    public static readonly LocalText FileEmpty = "الملف فارغ.";
    public static readonly LocalText WrongKind = "هذا النوع من الملفات غير مسموح، أو أن محتواه لا يطابق اسمه. المسموح: {0}.";
    public static readonly LocalText NoScanner = "تُقبل الصور فقط الآن، لأن الخادم بلا فاحص فيروسات. يضبطه مسؤول الخادم.";
    public static readonly LocalText ScannerSilent = "تعذر فحص الملف من الفيروسات، فلم يُحفظ. حاول بعد قليل.";
    public static readonly LocalText Virus = "وجد الفاحص فيروسًا في الملف، فلم يُحفظ.";
    public static readonly LocalText TooManyFiles = "{0} ملفًا بحد أقصى في المهمة الواحدة.";
    public static readonly LocalText OnlySender = "من أرفق الملف أو من يستطيع تعديل المهمة فقط يحذفه.";
    public static readonly LocalText WrongLimits = "اختر حجمًا من 1 إلى {0} م.ب.، وعددًا من 1 إلى {1}، ونوعًا واحدًا على الأقل.";
}
