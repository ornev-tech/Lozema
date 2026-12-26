using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Reports;

/// <summary>What the script of the page needs to know of the server, in the language of the reader.</summary>
public sealed class ReportsPageModel
{
    public required IReadOnlyDictionary<string, string> Statuses { get; init; }
    public required IReadOnlyDictionary<string, string> Payments { get; init; }
    public required SavedViewsResponse Views { get; init; }
    /// <summary>The page leaves out a report that the reader may not see. The service refuses it in any case.</summary>
    public bool MaySeeProducts { get; init; }
}

[PageAuthorize(OrderPermissions.View)]
public sealed class ReportsPage(ITextLocalizer texts, IPermissionService permissions, SavedViews views) : Controller
{
    [HttpGet("~/reports")]
    public IActionResult Index() => View("~/Modules/Reports/ReportsPage.cshtml", new ReportsPageModel
    {
        Statuses = EnumNames.Of(typeof(OrderStatus), texts),
        Payments = EnumNames.Of(typeof(Payment), texts),
        Views = views.Read(User, "reports"),
        MaySeeProducts = permissions.HasPermission(ProductPermissions.View),
    });
}

/// <summary>The words of the page. It reads them as <c>Site.Reports.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Reports.")]
public static class ReportTexts
{
    public static readonly LocalText Title = "التقارير";
    public static readonly LocalText Report = "التقرير";
    public static readonly LocalText Orders = "الطلبات";
    public static readonly LocalText OrdersHint = "عدد الطلبات وإجماليها الأصلي شاملًا الضريبة، قبل الإلغاء الجزئي والمرتجعات";
    public static readonly LocalText Products = "مبيعات المنتجات";
    public static readonly LocalText ProductsHint = "الكميات والمبالغ قبل الضريبة، وقبل الإلغاء الجزئي والمرتجعات";
    public static readonly LocalText Period = "الفترة";
    public static readonly LocalText ThisMonth = "هذا الشهر";
    public static readonly LocalText LastMonth = "الشهر الماضي";
    public static readonly LocalText Last90 = "آخر 90 يومًا";
    public static readonly LocalText ThisYear = "هذه السنة";
    public static readonly LocalText LastYear = "السنة الماضية";
    public static readonly LocalText OwnDays = "من تاريخ إلى تاريخ";
    public static readonly LocalText Dates = "التواريخ";
    public static readonly LocalText Cancelled = "مع الطلبات الملغاة";
    public static readonly LocalText From = "من {0} إلى {1}";
    public static readonly LocalText Status = "حالة الطلب";
    public static readonly LocalText Payment = "الدفع";
    public static readonly LocalText Month = "الشهر";
    public static readonly LocalText WeekDay = "يوم الأسبوع";
    public static readonly LocalText Day = "اليوم";
    public static readonly LocalText Category = "الفئة";
    public static readonly LocalText Product = "المنتج";
    public static readonly LocalText Total = "الإجمالي شاملًا الضريبة";
    public static readonly LocalText Quantity = "الكمية";
    public static readonly LocalText Amount = "المبلغ قبل الضريبة";
    public static readonly LocalText OrderCount = "عدد الطلبات";
    public static readonly LocalText LineCount = "عدد مرات البيع";
    public static readonly LocalText Deleted = "منتجات محذوفة";
    public static readonly LocalText Running = "جارٍ إعداد التقرير";
    public static readonly LocalText Ready = "التقرير جاهز";
    public static readonly LocalText ChooseDates = "اختر تاريخ البداية وتاريخ النهاية.";
    public static readonly LocalText Failed = "تعذر إعداد التقرير";
    public static readonly LocalText Again = "إعادة المحاولة";
    public static readonly LocalText TooMany = "التقرير أطول من {0} سطر. اختر فترة أقصر.";
}
