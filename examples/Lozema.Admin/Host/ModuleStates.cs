using Lozema.Admin.AddOns;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Inventory;
using Lozema.Admin.Jobs;
using Lozema.Admin.Notices;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Lozema.Admin.Tasks;
using Lozema.Admin.Texts;

namespace Lozema.Admin.Host;

public enum ModuleState
{
    /// <summary>Everything the plan asks of it works here.</summary>
    Ready,
    /// <summary>It can be used, and parts are missing.</summary>
    Incomplete,
    /// <summary>There is no page to open yet.</summary>
    Unavailable,
}

/// <param name="Address">Where to open it. Null when there is no page.</param>
/// <param name="Note">What works and what is missing.</param>
/// <param name="Right">Who may open it. Null when everyone may.</param>
public sealed record ModuleEntry(LocalText Name, ModuleState State, string? Address, LocalText? Note, string? Right = null);

/// <summary>
/// The real state of every module, for whoever reviews the application. Change the line in the pull request that changes the module;
/// a test opens each address and fails when a module without a page has one.
/// </summary>
[NestedLocalTexts(Prefix = "Site.Modules.")]
public static class ModuleStates
{
    public const string Address = "/module-states";

    public static readonly LocalText Title = "حالة الوحدات";
    public static readonly LocalText Help = "هذا هو التطبيق الحقيقي وهو قيد البناء، والبيانات فيه خيالية.";
    public static readonly LocalText Ready = "جاهزة";
    public static readonly LocalText Incomplete = "غير مكتملة";
    public static readonly LocalText Unavailable = "غير متاحة بعد";

    public static readonly LocalText SignIn = "الدخول والجلسات";
    public static readonly LocalText SignInNote = "يعمل الدخول والجلسات وتغيير كلمة المرور والاسم والبريد.";
    public static readonly LocalText SecondStep = "الدخول بخطوتين";
    public static readonly LocalText SecondStepNote = "يعمل بتطبيق المصادقة، بمسح رمز QR أو كتابة المفتاح، وبرموز الاسترداد.";
    public static readonly LocalText Appearance = "المظهر";
    public static readonly LocalText AppearanceNote = "يعمل: السمات والداكن مع الجهاز والتباين العالي وكثافة الجداول وتخطيط صفحة المنتج.";
    public static readonly LocalText Dashboard = "لوحة المعلومات";
    public static readonly LocalText DashboardNote = "الأرقام والرسم البياني للمبيعات وأحدث الطلبات وأعلى الفئات والمنتجات التي تحتاج توريدًا حقيقية.";
    public static readonly LocalText Products = "المنتجات";
    public static readonly LocalText Tasks = "إدارة المهام";
    public static readonly LocalText TasksNote = "تعمل النظرة العامة وصفحة مهامي وصفحة المهمة وإضافة مهمة من أي صفحة. بقية الصفحات قيد البناء.";
    public static readonly LocalText Orders = "الطلبات";
    public static readonly LocalText ProductsNote = "يعمل البحث والتصفية والتفاصيل وتغيير حالة عدة منتجات وحذفها والتصدير والاستيراد من Excel وCSV، على الحاسوب والهاتف.";
    public static readonly LocalText CategoriesNote = "تعمل الشجرة والبحث والترتيب ونقل فئة تحت أخرى. لا يمكن حذف فئة بعد.";
    public static readonly LocalText OrdersNote = "تعمل القائمة والتصدير وخطوات الطلب بحجز المخزون والشحن والإلغاء والمرتجعات كليًا أو جزئيًا. يُكتب إلى العميل بالبريد إذا كان بريده في الطلب، ولا تخرج رسالة قبل ضبط خادم البريد. تُسجل المدفوعات وطلبات الاسترداد والموافقة عليها هنا، ولا يخرج مال من هنا.";
    public static readonly LocalText Stock = "المخزون والمستودعات";
    public static readonly LocalText StockNote = "تعمل الكميات الموجودة والمحجوزة والمتاحة لكل مستودع، والاستلام والجرد والنقل، والتالف في الحجر، وسجل الحركات والتصدير.";
    public static readonly LocalText Reports = "التقارير";
    public static readonly LocalText ReportsNote = "تقرير الطلبات وتقرير مبيعات المنتجات، بالصفوف والأعمدة التي تختارها، مع الحفظ والتنزيل.";
    public static readonly LocalText People = "المستخدمون والأدوار والصلاحيات";
    public static readonly LocalText Jobs = "المهام المجدولة";
    public static readonly LocalText JobsNote = "تعمل المهام في مواعيدها، ويظهر كل تشغيل ونتيجته، ويمكن تشغيلها فورًا.";
    public static readonly LocalText PeopleNote = "تعمل الحسابات والأدوار والصلاحيات والدعوات. تصل الدعوات بالبريد بعد ضبط خادم البريد.";
    public static readonly LocalText AuditLog = "سجل التدقيق";
    public static readonly LocalText AuditNote = "يعمل بالتصفية والقيم قبل التغيير وبعده والتصدير ورسم يومي والأرشيف ومدة الحفظ وتعليق الحذف. لا يُحذف أي سجل.";
    public static readonly LocalText ProductPage = "صفحة المنتج";
    public static readonly LocalText ProductPageNote = "تعمل الإضافة والتعديل والصور والسجل بالتخطيطين، تبويبات وكلاسيكي. تنتظر الحقول المقترحة قرار المالك.";
    public static readonly LocalText Texts = "اللغة والنصوص";
    public static readonly LocalText System = "إعدادات النظام";
    public static readonly LocalText SystemNote = "تعمل مدة الجلسة وإلزام الجميع بالتحقق بخطوتين وبيانات المنشأة وإعداد البريد المرسل.";
    public static readonly LocalText NoticesNote = "تعمل مع اختيار ما يصلك. لا تصل بالبريد قبل ضبط خادم البريد.";
    public static readonly LocalText TextsNote = "تعمل. تظهر النصوص المعدلة على الخوادم الأخرى بعد إعادة تشغيلها.";

    public static readonly LocalText AddOnsNote = "يعمل التثبيت والموافقة والتحديث والعودة إلى إصدار سابق والتشغيل والإيقاف والإزالة. وحدات غير الموثوقين تعمل في عملية مغلقة إن سمح الخادم بذلك.";

    /// <summary>Made on each call, because the framework puts the translated texts into the fields above after they were first set.</summary>
    public static IReadOnlyList<ModuleEntry> All =>
    [
        new(SignIn, ModuleState.Ready, "~/account/sessions", SignInNote),
        new(SecondStep, ModuleState.Ready, "~/account/second-factor", SecondStepNote),
        new(Appearance, ModuleState.Ready, "~/account/appearance", AppearanceNote),
        new(NoticeTexts.Title, ModuleState.Ready, "~" + NoticePages.Address, NoticesNote),
        new(Dashboard, ModuleState.Ready, "~/dashboard", DashboardNote, OrderPermissions.View + "|" + ProductPermissions.View),
        new(Products, ModuleState.Ready, "~/products", ProductsNote, ProductPermissions.View),
        new(CategoryTexts.Title, ModuleState.Incomplete, "~/categories", CategoriesNote, ProductPermissions.View),
        new(ProductPage, ModuleState.Incomplete, "~/products/new", ProductPageNote, ProductPermissions.Edit + "&" + ProductPermissions.Price),
        new(Tasks, ModuleState.Incomplete, TaskPages.Overview, TasksNote, TaskPermissions.View),
        new(Orders, ModuleState.Incomplete, "~/orders", OrdersNote, OrderPermissions.View),
        new(Stock, ModuleState.Ready, "~/stock-movements", StockNote, InventoryPermissions.View),
        new(Reports, ModuleState.Ready, "~/reports", ReportsNote, OrderPermissions.View),
        new(People, ModuleState.Incomplete, "~/people", PeopleNote, AdministrationPermissions.Security),
        new(Jobs, ModuleState.Ready, "~/jobs", JobsNote, JobPermissions.View),
        new(AddOnTexts.Title, ModuleState.Incomplete, "~/modules", AddOnsNote, AddOnPermissions.Manage),
        new(AuditLog, ModuleState.Incomplete, "~/audit", AuditNote, AuditPermissions.Read),
        new(Texts, ModuleState.Incomplete, "~/texts", TextsNote, TextPermissions.Translate),
        new(System, ModuleState.Ready, "~/settings", SystemNote, SettingsPermissions.System),
    ];

    public static LocalText NameOf(ModuleState state) => state switch
    {
        ModuleState.Ready => Ready,
        ModuleState.Incomplete => Incomplete,
        _ => Unavailable,
    };
}
