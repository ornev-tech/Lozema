namespace Lozema.Admin.Administration;

[NestedLocalTexts(Prefix = "Site.Access.")]
public static class AccessTexts
{
    public static readonly LocalText OwnAccess = "لا يمكنك تغيير أدوارك أو صلاحياتك أو كلمة مرورك أو حالة حسابك من هنا.";
    public static readonly LocalText MoreThanOwn = "لا يمكنك إدارة صلاحيات ليست لديك.";
    public static readonly LocalText LastAdministrator = "يجب أن يبقى مدير نظام نشط واحد على الأقل.";
    public static readonly LocalText AdministratorRole = "لا يمكن تغيير صلاحيات دور مدير النظام أو حذفه.";
    public static readonly LocalText RoleInUse = "هذا الدور مستخدم. أزله من المستخدمين أولًا.";
    public static readonly LocalText UnknownRight = "إحدى الصلاحيات غير معروفة.";
    public static readonly LocalText NoSuchPerson = "المستخدم غير موجود.";
    public static readonly LocalText NoSuchRole = "الدور غير موجود.";
    public static readonly LocalText NoSuchWarehouse = "المستودع غير موجود.";
    public static readonly LocalText InvalidRoleKey = "يبدأ المفتاح بحرف لاتيني صغير، ويحتوي على حروف لاتينية صغيرة وأرقام وشرطات فقط.";
    public static readonly LocalText InvalidUsername = "يبدأ اسم المستخدم بحرف لاتيني، ويحتوي على حروف لاتينية وأرقام والرموز . - _ @ فقط.";
    public static readonly LocalText UsernameTaken = "اسم المستخدم مستخدم من قبل.";
    public static readonly LocalText EmailTaken = "البريد الإلكتروني مستخدم من قبل.";
}

/// <summary>The words of the pages of people and roles. A page reads them as <c>Site.People.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.People.")]
public static class PeopleTexts
{
    public static readonly LocalText People = "المستخدمون";
    public static readonly LocalText Roles = "الأدوار والصلاحيات";
    public static readonly LocalText Search = "بحث";
    public static readonly LocalText PeopleHint = "الاسم أو اسم المستخدم أو البريد";
    public static readonly LocalText RoleHint = "اسم الدور";
    public static readonly LocalText Role = "الدور";
    public static readonly LocalText AllRoles = "كل الأدوار";
    public static readonly LocalText Status = "الحالة";
    public static readonly LocalText AllStatuses = "كل الحالات";
    public static readonly LocalText Active = "نشط";
    public static readonly LocalText Off = "معطل";
    public static readonly LocalText On = "مفعّل";
    public static readonly LocalText NotOn = "غير مفعّل";
    /// <summary>A short name for a narrow column. The whole one is the name of the field.</summary>
    public static readonly LocalText TwoSteps = "بخطوتين";
    public static readonly LocalText AddPerson = "إضافة مستخدم";
    public static readonly LocalText AddRole = "إضافة دور";
    public static readonly LocalText Account = "الحساب";
    public static readonly LocalText FirstPassword = "كلمة مرور أولى";
    public static readonly LocalText NewPassword = "كلمة مرور جديدة";
    public static readonly LocalText PasswordHint = "يختار المستخدم كلمة مرور أخرى عند الدخول التالي.";
    public static readonly LocalText NewPasswordHint = "اتركها فارغة لتبقى كما هي. كلمة المرور الجديدة تنهي كل جلسات المستخدم.";
    public static readonly LocalText ActiveHint = "المستخدم المعطل لا يدخل، ويبقى اسمه على ما فعله.";
    public static readonly LocalText OwnAccount = "هذا حسابك. لا يمكنك تغيير أدوارك أو صلاحياتك أو كلمة مرورك أو حالة حسابك من هنا.";
    public static readonly LocalText OwnRights = "صلاحيات خاصة";
    public static readonly LocalText OwnRightsHelp = "تضاف إلى صلاحيات الأدوار أو تمنعها عن هذا المستخدم.";
    public static readonly LocalText Warehouses = "المستودعات";
    public static readonly LocalText WarehousesHint = "تحدد الطلبات التي يراها من له صلاحية «عرض طلبات مستودعاته».";
    public static readonly LocalText FromRoles = "حسب الأدوار";
    public static readonly LocalText Given = "ممنوحة";
    public static readonly LocalText Refused = "ممنوعة";
    public static readonly LocalText Rights = "الصلاحيات";
    public static readonly LocalText AllRights = "لهذا الدور كل الصلاحيات، ولا يمكن تغييرها.";
    public static readonly LocalText KeyHint = "لا يتغير بعد الحفظ، مثل sales-team.";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText Saved = "حُفظت التغييرات.";
    public static readonly LocalText DeleteRole = "حذف الدور";
    public static readonly LocalText DeleteRoleQuestion = "حذف الدور {0}؟";
    public static readonly LocalText DeleteRoleMeaning = "لا يمكن الرجوع عن الحذف. الدور المستخدم لا يُحذف.";
    public static readonly LocalText KeepRole = "إبقاء الدور";
    public static readonly LocalText RolePeople = "من لديهم دور {0}";
    public static readonly LocalText RolePeopleOpen = "عرض من لديهم دور {0}";
    public static readonly LocalText ChoosePeople = "اختيار مستخدمين لدور {0}";
    public static readonly LocalText AddPeople = "إضافة مستخدمين";
    public static readonly LocalText NobodyYet = "لا يوجد مستخدم بهذا الدور بعد.";
    public static readonly LocalText NobodyFound = "لا يوجد مستخدم بهذا البحث.";
    public static readonly LocalText You = "أنت. لا يغيّر أحد أدواره بنفسه.";
    public static readonly LocalText TakeRole = "إزالة الدور من {0}";
    public static readonly LocalText RoleGiven = "أُعطي الدور لعدد {0} من المستخدمين.";
    public static readonly LocalText RoleTaken = "أُزيل الدور من {0}.";
    public static readonly LocalText Undo = "تراجع";
    public static readonly LocalText ShowMore = "عرض المزيد";
    public static readonly LocalText RoleDeleted = "حُذف الدور.";
    public static readonly LocalText RuleLength = "{0} حرفًا على الأقل";
    public static readonly LocalText RuleDigit = "رقم واحد على الأقل";
    public static readonly LocalText RuleLower = "حرف إنجليزي صغير واحد على الأقل";
    public static readonly LocalText RuleUpper = "حرف إنجليزي كبير واحد على الأقل";
    public static readonly LocalText RuleSymbol = "رمز واحد على الأقل، مثل !";
    public static readonly LocalText Copy = "نسخ {0}";
    public static readonly LocalText OpenPerson = "تعديل الحساب";
    public static readonly LocalText CopyEmail = "نسخ البريد الإلكتروني";
    public static readonly LocalText EmailCopied = "نُسخ البريد الإلكتروني.";
    public static readonly LocalText EmailNotCopied = "تعذّر النسخ.";
    public static readonly LocalText TurnOff = "تعطيل الحساب";
    public static readonly LocalText TurnOn = "تفعيل الحساب";
    public static readonly LocalText TurnOffPerson = "تعطيل حساب {0}؟";
    public static readonly LocalText TurnOffPersonMeaning = "تنتهي كل جلساته الآن ولا يدخل مرة أخرى. يبقى اسمه على ما فعله، ويمكنك تفعيل الحساب في أي وقت.";
    public static readonly LocalText KeepActive = "إبقاؤه نشطًا";
    public static readonly LocalText IsTurnedOff = "عُطّل حساب {0}.";
    public static readonly LocalText IsTurnedOn = "فُعّل حساب {0}.";
    public static readonly LocalText Actions = "إجراءات";
    public static readonly LocalText NameNeeded = "أدخل الاسم.";
    public static readonly LocalText UsernameNeeded = "أدخل اسم المستخدم.";
    public static readonly LocalText PasswordNeeded = "أدخل كلمة مرور أولى.";
    public static readonly LocalText KeyNeeded = "أدخل المفتاح.";
    public static readonly LocalText AskPassword = "تأكيد كلمة المرور";
    public static readonly LocalText AskPasswordHelp = "أدخل كلمة مرورك مرة أخرى قبل تغيير المستخدمين أو الأدوار أو الصلاحيات.";
    public static readonly LocalText Password = "كلمة المرور";
    public static readonly LocalText Continue = "متابعة";
    public static readonly LocalText NotNow = "ليس الآن";
    public static readonly LocalText SecondStepOn = "التحقق بخطوتين مفعّل لهذا المستخدم.";
    public static readonly LocalText TurnOffSecondStep = "إيقاف التحقق بخطوتين";
    public static readonly LocalText TurnOffQuestion = "إيقاف التحقق بخطوتين لدى {0}؟";
    public static readonly LocalText TurnOffMeaning = "لمن فقد هاتفه ورموز الاسترداد معًا. تنتهي كل جلساته، ثم تكفي كلمة المرور للدخول إلى أن يفعّله من جديد. تأكد أولًا أن الطلب منه فعلًا.";
    public static readonly LocalText KeepSecondStep = "إبقاؤه مفعّلًا";
    public static readonly LocalText SecondStepIsOff = "أُوقف التحقق بخطوتين.";
    public static readonly LocalText PasswordNotGiven = "لم تُحفظ التغييرات، لأن كلمة المرور لم تُؤكَّد.";
}
