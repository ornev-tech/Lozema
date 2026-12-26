namespace Lozema.Admin.Tasks;

/// <summary>
/// What a person may do at all. Which tasks that holds for is decided for each one by <see cref="TaskAccess"/>. A part of the module that
/// brings rights of its own, such as time tracking, keeps them in its own folder.
/// </summary>
[NestedPermissionKeys, DisplayText("إدارة المهام")]
public static class TaskPermissions
{
    [DescriptionText("فتح إدارة المهام ورؤية ما يخصه أو شورك معه")]
    public const string View = "Tasks:View";
    [DescriptionText("إضافة المهام والمشاريع الشخصية"), ImplicitPermission(View)]
    public const string Create = "Tasks:Create";
    [DescriptionText("تعديل المهام التي يملكها أو أُسندت إليه"), ImplicitPermission(View)]
    public const string EditOwn = "Tasks:EditOwn";
    [DescriptionText("تعديل مهام فرقه"), ImplicitPermission(View)]
    public const string EditTeam = "Tasks:EditTeam";
    [DescriptionText("تعديل مهام المشاريع التي هو عضو فيها"), ImplicitPermission(View)]
    public const string EditProject = "Tasks:EditProject";
    [DescriptionText("إسناد المهام إلى غيره"), ImplicitPermission(View)]
    public const string Assign = "Tasks:Assign";
    [DescriptionText("أرشفة المهام"), ImplicitPermission(View)]
    public const string Archive = "Tasks:Archive";
    [DescriptionText("استعادة المهام من الأرشيف"), ImplicitPermission(View)]
    public const string Restore = "Tasks:Restore";
    [DescriptionText("حذف المهام المؤرشفة نهائيًا"), ImplicitPermission(View)]
    public const string Delete = "Tasks:Delete";
    [DescriptionText("تصدير المهام"), ImplicitPermission(View)]
    public const string Export = "Tasks:Export";
    [DescriptionText("إنشاء المشاريع وإدارة التي يديرها"), ImplicitPermission(View)]
    public const string Projects = "Tasks:Projects";
    [DescriptionText("إدارة الفرق"), ImplicitPermission(View)]
    public const string Teams = "Tasks:Teams";
    [DescriptionText("إدارة الحالات وسير العمل وإعدادات المهام"), ImplicitPermission(View)]
    public const string Settings = "Tasks:Settings";
    /// <summary>The documented policy for whoever looks after the work of a company. Private tasks and personal projects stay out of it.</summary>
    [DescriptionText("رؤية وإدارة كل المهام والمشاريع ما عدا الخاصة"), ImplicitPermission(View)]
    public const string All = "Tasks:All";
}

/// <summary>What a status means, in every workflow. Reports count these.</summary>
[EnumKey("Tasks.State")]
public abstract class TaskState : StringEnum
{
    [DescriptionText("قائمة الانتظار")]
    public const string Backlog = "backlog";
    [DescriptionText("للتنفيذ")]
    public const string ToDo = "todo";
    [DescriptionText("قيد التنفيذ")]
    public const string Active = "active";
    [DescriptionText("قيد المراجعة")]
    public const string Review = "review";
    [DescriptionText("بانتظار جهة أخرى")]
    public const string Waiting = "waiting";
    [DescriptionText("متوقفة")]
    public const string Blocked = "blocked";
    [DescriptionText("مكتملة")]
    public const string Done = "done";
    [DescriptionText("ملغاة")]
    public const string Cancelled = "cancelled";

    public static bool IsOpen(string? state) => state is not (Done or Cancelled);
}

[EnumKey("Tasks.Priority")]
public abstract class TaskPriority : StringEnum
{
    [DescriptionText("عاجلة")]
    public const string Urgent = "urgent";
    [DescriptionText("عالية")]
    public const string High = "high";
    [DescriptionText("عادية")]
    public const string Normal = "normal";
    [DescriptionText("منخفضة")]
    public const string Low = "low";
    [DescriptionText("بلا أولوية")]
    public const string None = "none";
}

[EnumKey("Tasks.Kind")]
public abstract class TaskKind : StringEnum
{
    [DescriptionText("مهمة")]
    public const string Task = "task";
    [DescriptionText("طلب")]
    public const string Request = "request";
    [DescriptionText("مشكلة")]
    public const string Issue = "issue";
    [DescriptionText("اجتماع")]
    public const string Meeting = "meeting";
    [DescriptionText("مرحلة رئيسية")]
    public const string Milestone = "milestone";
}

/// <summary>Who sees a task besides its owner, the people it is assigned to and its reviewers.</summary>
[EnumKey("Tasks.Visibility")]
public abstract class TaskVisibility : StringEnum
{
    /// <summary>Its owner alone, also when somebody has <see cref="TaskPermissions.All"/>.</summary>
    [DescriptionText("خاصة بي")]
    public const string Private = "private";
    /// <summary>Those, and its followers.</summary>
    [DescriptionText("أشخاص محددون")]
    public const string People = "people";
    [DescriptionText("الفريق")]
    public const string Team = "team";
    [DescriptionText("المشروع")]
    public const string Project = "project";
    [DescriptionText("كل المنشأة")]
    public const string Company = "company";
}

[EnumKey("Tasks.PersonRole")]
public abstract class TaskPersonRole : StringEnum
{
    [DescriptionText("مسند إليه أيضًا")]
    public const string Assignee = "assignee";
    [DescriptionText("مراجع")]
    public const string Reviewer = "reviewer";
    [DescriptionText("متابع")]
    public const string Follower = "follower";
}

[EnumKey("Tasks.ProjectVisibility")]
public abstract class ProjectVisibility : StringEnum
{
    /// <summary>One person. Its tasks are private.</summary>
    [DescriptionText("شخصي")]
    public const string Personal = "personal";
    [DescriptionText("خاص بأعضائه")]
    public const string Private = "private";
    [DescriptionText("أعضاؤه وفرقه")]
    public const string Team = "team";
    /// <summary>Everybody may look. Working on it still needs a member or a team.</summary>
    [DescriptionText("كل المنشأة")]
    public const string Company = "company";
}

[EnumKey("Tasks.ProjectStatus")]
public abstract class ProjectStatus : StringEnum
{
    [DescriptionText("مخطط له")]
    public const string Planned = "planned";
    [DescriptionText("نشط")]
    public const string Active = "active";
    [DescriptionText("متوقف مؤقتًا")]
    public const string Paused = "paused";
    [DescriptionText("مكتمل")]
    public const string Done = "done";
    [DescriptionText("ملغى")]
    public const string Cancelled = "cancelled";
}

[EnumKey("Tasks.ProjectRole")]
public abstract class ProjectRole : StringEnum
{
    [DescriptionText("مدير")]
    public const string Manager = "manager";
    [DescriptionText("عضو")]
    public const string Member = "member";
    [DescriptionText("مطلع فقط")]
    public const string Viewer = "viewer";
}

[EnumKey("Tasks.ProgressBy")]
public abstract class ProgressBy : StringEnum
{
    [DescriptionText("من المهام المكتملة")]
    public const string Tasks = "tasks";
    [DescriptionText("يدويًا")]
    public const string Manual = "manual";
}

/// <summary>Only what the server says. The pages have their words in files of their own.</summary>
[NestedLocalTexts(Prefix = "Site.TaskRules.")]
public static class TaskRuleTexts
{
    /// <summary>The same for a task that does not exist and for one that the person may not see.</summary>
    public static readonly LocalText NoSuchTask = "المهمة غير موجودة، أو لا يمكنك رؤيتها.";
    public static readonly LocalText NoSuchProject = "المشروع غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText NoSuchTeam = "الفريق غير موجود.";
    public static readonly LocalText NoRight = "ليست لديك صلاحية لهذا الإجراء.";
    public static readonly LocalText NotYours = "يمكنك رؤية هذه المهمة، ولا يمكنك تغييرها.";
    public static readonly LocalText NotYourProject = "يمكنك رؤية هذا المشروع، ولا يمكنك تغييره.";
    public static readonly LocalText NotAMember = "تحتاج إلى أن تكون عضوًا في المشروع لإضافة مهام إليه.";
    public static readonly LocalText TitleNeeded = "اكتب عنوان المهمة، بحد أقصى {0} حرف.";
    public static readonly LocalText WrongValue = "القيمة غير مقبولة.";
    public static readonly LocalText WrongDates = "تاريخ البداية بعد تاريخ الاستحقاق.";
    public static readonly LocalText WrongTime = "اختر اليوم قبل الوقت.";
    public static readonly LocalText PersonCannotOpen = "{0} لا يستطيع فتح إدارة المهام.";
    public static readonly LocalText NoSuchPerson = "الشخص غير موجود، أو حسابه موقوف.";
    public static readonly LocalText MayNotAssign = "لا يمكنك إسناد المهام إلى غيرك.";
    public static readonly LocalText PrivateStays = "هذه المهمة خاصة بصاحبها. غيّر من يراها قبل إضافة أشخاص أو فريق إليها.";
    public static readonly LocalText OnlyOwnerShares = "صاحب المهمة أو مدير مشروعها فقط يغيّر من يراها.";
    public static readonly LocalText WrongStatus = "الحالة لا تنتمي إلى سير عمل هذه المهمة.";
    public static readonly LocalText WrongStep = "سير العمل لا يسمح بالانتقال من \"{0}\" إلى \"{1}\".";
    public static readonly LocalText StepNeeds = "املأ هذه الحقول قبل الانتقال إلى \"{0}\": {1}";
    public static readonly LocalText IsArchived = "هذه المهمة في الأرشيف. استعدها قبل تغييرها.";
    public static readonly LocalText ProjectIsArchived = "هذا المشروع في الأرشيف. استعده قبل تغيير مهامه.";
    public static readonly LocalText OnlyArchived = "تُحذف المهام المؤرشفة فقط.";
    public static readonly LocalText HasSubtasks = "لها مهام فرعية. احذفها أو افصلها أولًا.";
    public static readonly LocalText Circle = "لا يمكن أن تكون المهمة تحت نفسها أو تحت إحدى مهامها الفرعية.";
    public static readonly LocalText TooDeep = "المهام الفرعية {0} مستويات بحد أقصى.";
    public static readonly LocalText TooMany = "{0} مهمة بحد أقصى في المرة الواحدة.";
    public static readonly LocalText TooManyTags = "{0} وسمًا بحد أقصى، وكل وسم {1} حرفًا بحد أقصى.";
    public static readonly LocalText BoardChanged = "تغيّر ترتيب اللوحة. أعد تحميلها ثم حاول ثانية.";
    public static readonly LocalText WrongCode = "الرمز من 2 إلى 10 حروف لاتينية وأرقام ويبدأ بحرف، مثل MKT.";
    public static readonly LocalText CodeTaken = "رمز المشروع مستخدم من قبل.";
    public static readonly LocalText NameNeeded = "اكتب الاسم، بحد أقصى {0} حرف.";
    public static readonly LocalText NameTaken = "الاسم مستخدم من قبل.";
    public static readonly LocalText PersonalStays = "المشروع الشخصي لصاحبه فقط. غيّر من يراه قبل إضافة أعضاء أو فرق.";
    public static readonly LocalText SharedTasks = "في المشروع مهام مشتركة، فلا يمكن جعله شخصيًا.";
    public static readonly LocalText FollowsParent = "المهمة الفرعية تتبع مشروع المهمة الأعلى. افصلها عنها أولًا.";
    public static readonly LocalText NotInProject = "القسم أو المرحلة لا ينتمي إلى مشروع المهمة.";
    public static readonly LocalText NotInTeam = "اختر فريقًا أنت عضو فيه.";
    public static readonly LocalText TooManyRecords = "{0} سجلًا مرتبطًا بحد أقصى.";
    public static readonly LocalText Product = "منتج";
    public static readonly LocalText NoSuchMember = "كل عضو مرة واحدة، وبدور معروف.";
    public static readonly LocalText WorkflowInUse = "للمشروع مهام، فلا يمكن تغيير سير عمله.";
    public static readonly LocalText OnlyOwner = "صاحب المشروع فقط ينقله إلى غيره.";
    public static readonly LocalText NoSuchRecord = "السجل غير موجود، أو لا يمكنك رؤيته.";
}
