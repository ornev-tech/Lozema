using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Dashboard;

/// <summary>What the script of the page needs to know of the server, in the language of the reader.</summary>
public sealed class DashboardPageModel
{
    public required IReadOnlyDictionary<string, string> OrderStatuses { get; init; }
    public required IReadOnlyDictionary<string, string> StockStates { get; init; }
    public required IReadOnlyDictionary<string, string> AuditActions { get; init; }
    public required IReadOnlyDictionary<string, string> RecordTypes { get; init; }
    /// <summary>The parts that the reader may see. The services refuse the others in any case.</summary>
    public required IReadOnlyList<string> Allowed { get; init; }
    /// <summary>As the reader arranged them. Null for the standard dashboard.</summary>
    public IReadOnlyList<PlacedPart>? Board { get; init; }
}

[PageAuthorize(OrderPermissions.View + "|" + ProductPermissions.View)]
public sealed class DashboardPage(ITextLocalizer texts, DashboardBoards boards, AuditNamesReader names) : Controller
{
    [HttpGet("~/dashboard")]
    public IActionResult Index()
    {
        var found = names.Read();
        return View("~/Modules/Dashboard/DashboardPage.cshtml", new DashboardPageModel
        {
            OrderStatuses = EnumNames.Of(typeof(OrderStatus), texts),
            StockStates = EnumNames.Of(typeof(StockStates), texts),
            AuditActions = found.Actions,
            RecordTypes = found.Types.ToDictionary(type => type.Key, type => type.Value.Name),
            Allowed = boards.Allowed(),
            Board = boards.Read(User),
        });
    }
}

/// <summary>The words of the page. It reads them as <c>Site.Dashboard.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Dashboard.")]
public static class DashboardTexts
{
    public static readonly LocalText Title = "لوحة المعلومات";
    public static readonly LocalText Period = "الفترة حتى اليوم";
    public static readonly LocalText Days = "{0} يومًا";
    public static readonly LocalText Week = "7 أيام";
    public static readonly LocalText Year = "12 شهرًا";
    public static readonly LocalText Sales = "المبيعات شاملة الضريبة";
    public static readonly LocalText Orders = "عدد الطلبات";
    public static readonly LocalText Average = "متوسط الطلب";
    public static readonly LocalText Restock = "منتجات تحتاج توريدًا";
    public static readonly LocalText Before = "الفترة السابقة: {0}";
    public static readonly LocalText NotCounted = "الطلبات الملغاة غير محسوبة. تُحسب بقية الطلبات بإجماليها الأصلي، قبل الإلغاء الجزئي والمرتجعات.";
    public static readonly LocalText LatestOrders = "أحدث الطلبات";
    public static readonly LocalText TopCategories = "أعلى الفئات مبيعًا";
    public static readonly LocalText BeforeTax = "قبل الضريبة";
    public static readonly LocalText AllOrders = "كل الطلبات";
    public static readonly LocalText AllProducts = "كل المنتجات";
    public static readonly LocalText NoOrders = "لا توجد طلبات بعد.";
    public static readonly LocalText NoSales = "لا توجد مبيعات في هذه الفترة.";
    public static readonly LocalText EnoughStock = "المخزون كافٍ لكل المنتجات النشطة.";
    public static readonly LocalText SalesOverTime = "المبيعات عبر الفترة";
    public static readonly LocalText ThisPeriod = "هذه الفترة";
    public static readonly LocalText PeriodBefore = "الفترة السابقة";
    public static readonly LocalText ChartSummary = "المبيعات {0} من {1} طلبًا، وفي الفترة السابقة {2}.";
    public static readonly LocalText Day = "اليوم";
    public static readonly LocalText WeekFrom = "الأسبوع من";
    public static readonly LocalText Month = "الشهر";
    public static readonly LocalText Longer = "عرض آخر 12 شهرًا";
    public static readonly LocalText ByStatus = "الطلبات حسب الحالة";
    public static readonly LocalText Progress = "تقدّم الطلبات";
    public static readonly LocalText Placed = "كل الطلبات";
    public static readonly LocalText NotYet = "لم تصل بعد:";
    public static readonly LocalText Enough = "منتجات بمخزون كافٍ";
    public static readonly LocalText OfActive = "من المنتجات النشطة";
    public static readonly LocalText OfLimit = "المتاح من الحد الأدنى";
    public static readonly LocalText NoProducts = "لا توجد منتجات نشطة.";
    public static readonly LocalText Activity = "أحدث التغييرات";
    public static readonly LocalText AllActivity = "سجل التدقيق";
    public static readonly LocalText NoActivity = "لا توجد تغييرات بعد.";
    public static readonly LocalText Arrange = "ترتيب اللوحة";
    public static readonly LocalText ArrangeHelp = "حرّك كل جزء بالأزرار أو بالسحب، وغيّر عرضه، وأضف ما تحتاجه. يُحفظ كل تغيير فورًا، ولا يراه غيرك.";
    public static readonly LocalText AddPart = "إضافة جزء";
    public static readonly LocalText Standard = "الترتيب الأصلي";
    public static readonly LocalText StopArranging = "إنهاء الترتيب";
    public static readonly LocalText EmptyBoard = "لا توجد أجزاء في اللوحة.";
    public static readonly LocalText Earlier = "نقل للأمام";
    public static readonly LocalText Later = "نقل للخلف";
    public static readonly LocalText Remove = "إزالة";
    public static readonly LocalText WidthOf = "العرض: {0}";
    public static readonly LocalText Quarter = "ربع الصفحة";
    public static readonly LocalText Half = "نصف الصفحة";
    public static readonly LocalText ThreeQuarters = "ثلاثة أرباع الصفحة";
    public static readonly LocalText FullWidth = "عرض الصفحة كله";
    public static readonly LocalText PlaceOf = "{0}: الموضع {1} من {2}";
    public static readonly LocalText PartAdded = "أُضيف: {0}";
    public static readonly LocalText PartRemoved = "أُزيل: {0}";
    public static readonly LocalText NotSaved = "لم يُحفظ الترتيب";
    public static readonly LocalText Failed = "تعذر عرض هذا الجزء";
    public static readonly LocalText Again = "إعادة المحاولة";
}
