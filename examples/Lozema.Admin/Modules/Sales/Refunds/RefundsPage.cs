using Lozema.Admin.Host.Services;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>What the script of the page needs to know of the server, in the language of the reader.</summary>
public sealed class RefundsPageModel
{
    public required IReadOnlyDictionary<string, string> RefundStatuses { get; init; }
    public required IReadOnlyDictionary<string, string> Payments { get; init; }
    /// <summary>The page hides what the reader may not do. The service refuses it in any case.</summary>
    public bool MayRecordPayments { get; init; }
    public bool MayApproveRefunds { get; init; }
    public bool MayCompleteRefunds { get; init; }
    public required SavedViewsResponse Views { get; init; }
}

/// <summary>All refunds in one list, for those who approve them and those who pay them out. Everybody else sees them on the page of the order.</summary>
[PageAuthorize(Right)]
public sealed class RefundsPage(ITextLocalizer texts, IPermissionService permissions, SavedViews views) : Controller
{
    public const string Address = "/refunds";
    public const string Right = OrderPermissions.ApproveRefunds + "|" + OrderPermissions.CompleteRefunds + "|" + OrderPermissions.Payments;

    [HttpGet("~" + Address)]
    public IActionResult Index() => View("~/Modules/Sales/Refunds/RefundsPage.cshtml", new RefundsPageModel
    {
        RefundStatuses = EnumNames.Of(typeof(RefundStatus), texts),
        Payments = EnumNames.Of(typeof(Payment), texts),
        MayRecordPayments = permissions.HasPermission(OrderPermissions.Payments),
        MayApproveRefunds = permissions.HasPermission(OrderPermissions.ApproveRefunds),
        MayCompleteRefunds = permissions.HasPermission(OrderPermissions.CompleteRefunds),
        Views = views.Read(User, "refunds"),
    });
}

/// <summary>The pages show these for the money of an order. What the server refuses is in <see cref="MoneyTexts"/>.</summary>
[NestedLocalTexts(Prefix = "Site.Refunds.")]
public static class RefundTexts
{
    public static readonly LocalText List = "طلبات الاسترداد";
    public static readonly LocalText SearchHint = "العميل أو رقم الطلب";
    public static readonly LocalText From = "طُلب من تاريخ";
    public static readonly LocalText To = "إلى تاريخ";
    public static readonly LocalText All = "الكل";
    public static readonly LocalText OpenOrder = "فتح الطلب {0}";
    public static readonly LocalText NotFound = "طلب الاسترداد غير موجود.";
    public static readonly LocalText Title = "المبالغ";
    public static readonly LocalText Tax = "الضريبة";
    public static readonly LocalText Total = "الإجمالي";
    public static readonly LocalText Original = "الإجمالي الأصلي";
    public static readonly LocalText Cancelled = "منتجات أُلغيت";
    public static readonly LocalText Returned = "منتجات أُرجعت";
    public static readonly LocalText ShippingBack = "شحن خُصم";
    public static readonly LocalText Adjusted = "الإجمالي بعد التسويات";
    public static readonly LocalText Paid = "دفع العميل";
    public static readonly LocalText Refunded = "رُدّ للعميل";
    public static readonly LocalText WaitsForApproval = "استرداد ينتظر الموافقة";
    public static readonly LocalText WaitsForPaying = "استرداد ينتظر الدفع";
    public static readonly LocalText Outstanding = "المتبقي على العميل";
    public static readonly LocalText Unclaimed = "مبلغ مستحق للعميل بلا طلب استرداد";
    public static readonly LocalText Payments = "المدفوعات";
    public static readonly LocalText Voided = "أُلغي تسجيلها";
    public static readonly LocalText Refunds = "الاسترداد";
    public static readonly LocalText Refund = "الاسترداد {0}";
    public static readonly LocalText History = "سجل التسويات المالية";
    public static readonly LocalText System = "النظام";
    public static readonly LocalText Amount = "المبلغ";
    public static readonly LocalText Reason = "السبب";
    public static readonly LocalText ReasonNeeded = "اكتب السبب.";
    public static readonly LocalText Requested = "طُلب";
    public static readonly LocalText ApprovedOn = "وُوفق عليه";
    public static readonly LocalText RefusedOn = "رُفض";
    public static readonly LocalText RefusalReason = "سبب الرفض";
    public static readonly LocalText PaidBy = "طريقة الدفع";
    public static readonly LocalText PaidOn = "يوم الدفع";
    public static readonly LocalText PaidBackBy = "طريقة رد المبلغ";
    public static readonly LocalText PaidBackOn = "يوم رد المبلغ";
    public static readonly LocalText Reference = "المرجع";
    public static readonly LocalText ReferenceHint = "رقم الحوالة أو الإيصال. لا تكتب رقم بطاقة.";
    public static readonly LocalText Pay = "تسجيل دفعة";
    public static readonly LocalText PayQuestion = "تسجيل دفعة من العميل";
    public static readonly LocalText PayMeaning = "يسجل النظام أن العميل دفع. لا يسحب أي مبلغ.";
    public static readonly LocalText VoidPayment = "إلغاء التسجيل";
    public static readonly LocalText VoidPaymentQuestion = "إلغاء تسجيل الدفعة {0}؟";
    public static readonly LocalText VoidPaymentMeaning = "لدفعة سُجلت بالخطأ. تبقى الدفعة وإلغاؤها في السجل.";
    public static readonly LocalText RequestRefund = "طلب استرداد";
    public static readonly LocalText RequestRefundQuestion = "طلب استرداد للعميل";
    public static readonly LocalText RequestRefundMeaning = "ينتظر الطلب موافقة شخص له صلاحية مالية.";
    public static readonly LocalText ApproveRefund = "موافقة";
    public static readonly LocalText ApproveRefundQuestion = "الموافقة على الاسترداد {0}؟";
    public static readonly LocalText ApproveRefundMeaning = "بعد الموافقة يُدفع المبلغ للعميل خارج النظام ثم يُسجل هنا.";
    public static readonly LocalText RefuseRefund = "رفض";
    public static readonly LocalText RefuseRefundQuestion = "رفض الاسترداد {0}؟";
    public static readonly LocalText RefuseRefundMeaning = "لا يُرد المبلغ للعميل، ويظهر في الطلب مستحقًا بلا طلب استرداد.";
    public static readonly LocalText CompleteRefund = "تسجيل رد المبلغ";
    public static readonly LocalText CompleteRefundQuestion = "تسجيل رد الاسترداد {0}";
    public static readonly LocalText CompleteRefundMeaning = "سجّل المبلغ بعد دفعه للعميل. لا يحوّل النظام أي مبلغ.";
    public static readonly LocalText Goods = "المنتجات قبل الضريبة";
    public static readonly LocalText DiscountShare = "حصتها من الخصم";
    public static readonly LocalText Shipping = "الشحن";
    public static readonly LocalText LowersBy = "يقل إجمالي الطلب";
    public static readonly LocalText WillRefund = "يُطلب استرداده للعميل";
    public static readonly LocalText DiscountAndShipping = "الخصم والشحن";
    public static readonly LocalText DiscountHint = "على الطلب كله قبل الضريبة. يُوزع على المنتجات بنسبة أسعارها.";
    public static readonly LocalText Damaged = "تالف: {0}";
    public static readonly LocalText InQuarantine = "تالف في الحجر: {0}";
}
