namespace Lozema.Admin.Audit;

/// <summary>The words of the audit log page. The page reads them as <c>Site.Audit.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Audit.")]
public static class AuditTexts
{
    public static readonly LocalText Title = "سجل التدقيق";
    public static readonly LocalText Help = "للقراءة فقط. لا تُعرض القيم السرية. الأوقات بتوقيت جهازك.";
    public static readonly LocalText SearchHint = "شخص أو سجل أو قيمة";
    public static readonly LocalText History = "السجل";
    public static readonly LocalText NoHistory = "تعذرت قراءة السجل";
    public static readonly LocalText NothingYet = "لا توجد تغييرات مسجلة.";
    public static readonly LocalText Older = "عرض الأقدم";
    public static readonly LocalText AllPeople = "كل المستخدمين";
    public static readonly LocalText AllActions = "كل الإجراءات";
    public static readonly LocalText AllTypes = "كل الأنواع";
    public static readonly LocalText From = "من تاريخ";
    public static readonly LocalText To = "إلى تاريخ";
    public static readonly LocalText WithArchive = "مع الأرشيف";
    public static readonly LocalText Refresh = "تحديث";
    public static readonly LocalText Field = "الحقل";
    public static readonly LocalText Change = "التغيير";
    public static readonly LocalText Details = "تفاصيل التغيير";
    public static readonly LocalText NoValues = "لا توجد قيم";
    /// <summary>When a command on the server did it and no person.</summary>
    public static readonly LocalText Server = "الخادم";
    public static readonly LocalText ByDay = "السجلات في كل يوم";
    public static readonly LocalText InDays = "عدد السجلات: {0}. عدد الأيام: {1}.";
    public static readonly LocalText Day = "اليوم";
    public static readonly LocalText Entries = "السجلات";
    public static readonly LocalText Close = "إغلاق";
}

/// <summary>What happened, in the words of the reader. The names are the actions as they are stored.</summary>
[NestedLocalTexts(Prefix = "Site.AuditActions.")]
public static class AuditActionTexts
{
    public static readonly LocalText Insert = "إضافة";
    public static readonly LocalText Update = "تعديل";
    public static readonly LocalText Delete = "حذف";
    public static readonly LocalText PermissionChange = "تغيير الصلاحيات";
    public static readonly LocalText PasswordChanged = "تغيير كلمة المرور";
    public static readonly LocalText TwoFactorEnabled = "تفعيل الدخول بخطوتين";
    public static readonly LocalText TwoFactorDisabled = "إيقاف الدخول بخطوتين";
    public static readonly LocalText SessionsRevoked = "إنهاء جلسات";
    public static readonly LocalText Export = "تصدير";
    public static readonly LocalText ModuleInstall = "تثبيت وحدة";
    public static readonly LocalText ModuleUpdate = "تحديث وحدة";
    public static readonly LocalText ModuleRollback = "إعادة وحدة إلى إصدار سابق";
    public static readonly LocalText ModuleRecover = "استعادة وحدة بعد تحديث فشل";
    public static readonly LocalText ModuleActivate = "تشغيل وحدة";
    public static readonly LocalText ModuleDeactivate = "إيقاف وحدة";
    public static readonly LocalText ModuleStop = "إيقاف طارئ لوحدة";
    public static readonly LocalText ModuleApprove = "الموافقة على ما تصل إليه وحدة";
    public static readonly LocalText ModuleConfigure = "تغيير مزايا وحدة من ناشرها";
    public static readonly LocalText ModuleRemove = "إزالة وحدة";
    public static readonly LocalText ModuleErase = "إزالة وحدة وبياناتها";
}

/// <summary>Fields that entries name and no table has.</summary>
[NestedLocalTexts(Prefix = "Site.AuditFields.")]
public static class AuditFieldTexts
{
    public static readonly LocalText Roles = "الدور";
    public static readonly LocalText Rights = "الصلاحية";
    public static readonly LocalText GrantedRights = "صلاحية ممنوحة";
    public static readonly LocalText RefusedRights = "صلاحية ممنوعة";
    public static readonly LocalText RecoveryCodes = "رموز الاسترداد";
    public static readonly LocalText ExportedRecords = "عدد السجلات المصدّرة";
    public static readonly LocalText ExportFormat = "نوع الملف";
    public static readonly LocalText Pictures = "الصور";
    public static readonly LocalText PictureOrder = "ترتيب الصور";
    public static readonly LocalText ModuleVersion = "إصدار الوحدة";
    public static readonly LocalText ModuleConfiguration = "إصدار الضبط من الناشر";
    public static readonly LocalText ModuleFeatures = "المزايا التي تغيرت";
    /// <summary>Not a field: the name for a module as the thing that was changed.</summary>
    public static readonly LocalText Module = "وحدة";
    public static readonly LocalText Stock = "الموجود";
    public static readonly LocalText Quarantined = "الحجر";
    public static readonly LocalText AdjustedTotal = "الإجمالي بعد التعديل";
    public static readonly LocalText PaymentReceived = "دفعة مستلمة";
    public static readonly LocalText PaymentVoided = "دفعة أُلغي تسجيلها";
    public static readonly LocalText RefundRequested = "طلب استرداد";
    public static readonly LocalText RefundStatus = "حالة الاسترداد";
    public static readonly LocalText RefundReference = "مرجع التحويل";
    public static readonly LocalText OrderedGoods = "المنتجات";
    public static readonly LocalText ShippedGoods = "شُحن";
    public static readonly LocalText DeliveredShipment = "شحنة سُلّمت";
    public static readonly LocalText CancelledGoods = "أُلغي";
    public static readonly LocalText ReturnedGoods = "مرتجع";
    public static readonly LocalText ReturnStatus = "حالة المرتجع";
    public static readonly LocalText Reason = "السبب";
    public static readonly LocalText AssigneeIds = "مسند إليهم أيضًا";
    public static readonly LocalText ReviewerIds = "المراجعون";
    public static readonly LocalText FollowerIds = "المتابعون";
    public static readonly LocalText Tags = "الوسوم";
    public static readonly LocalText LinkedRecords = "السجلات المرتبطة";
    public static readonly LocalText Members = "الأعضاء";
    public static readonly LocalText Warehouses = "المستودعات";
    public static readonly LocalText MemberTeams = "الفرق";
    public static readonly LocalText Sections = "الأقسام";
    public static readonly LocalText Milestones = "المراحل";
    public static readonly LocalText Statuses = "الحالات";
    public static readonly LocalText StatusSteps = "الخطوات بين الحالات";
    public static readonly LocalText ReplacedStatuses = "حالة حلّت محل أخرى";
    public static readonly LocalText TemplateContent = "محتوى القالب";
    /// <summary>A field that the company added to its tasks. An entry has its number, as in "Own:12", and its name then stands in the value.</summary>
    public static readonly LocalText Own = "حقل أضافته الشركة";
    public static readonly LocalText FieldChoices = "الاختيارات";
    public static readonly LocalText ReplacedCategory = "تصنيف حلّ محل آخر";
    public static readonly LocalText Reopening = "من يعيد فتح المهام";
    public static readonly LocalText CommentAdded = "تعليق جديد";
    public static readonly LocalText CommentEdited = "تعليق عُدّل";
    public static readonly LocalText CommentRemoved = "تعليق حُذف";
    public static readonly LocalText AttachedFiles = "الملفات المرفقة";
    public static readonly LocalText LargestFile = "أكبر حجم لملف مرفق (م.ب.)";
    public static readonly LocalText SeparateDuties = "منع الموافقة على العمل الشخصي";
    public static readonly LocalText ApprovalStandIn = "نائب في الموافقات";
    public static readonly LocalText TaskRule = "قاعدة تلقائية للمهام";
    public static readonly LocalText EscalateAfter = "إبلاغ مدير المشروع بعد تأخر المهمة (أيام)";
    public static readonly LocalText CompanyZone = "المنطقة الزمنية للشركة";
    public static readonly LocalText MostFiles = "أقصى عدد ملفات للمهمة";
    public static readonly LocalText FileKinds = "أنواع الملفات المسموحة";
}
