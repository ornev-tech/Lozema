using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

/// <summary>The page with what holds for everyone. It changes how people sign in, so saving asks for the password; wrong tries count like those of signing in.</summary>
[Route("settings"), PageAuthorize(SettingsPermissions.System)]
public sealed class SystemSettingsController(SystemSettings settings, PasswordSignIn passwords, ITextLocalizer texts) : Controller
{
    [HttpGet]
    public IActionResult Index() => Show(settings.Read());

    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] int sessionMinutes, [FromForm] bool needsSecondStep, [FromForm] string? shippingRefund, [FromForm] bool refundsDamaged,
        [FromForm] bool refundNeedsSecond, [FromForm] string? current)
    {
        if (!SystemSettings.SessionLengths.Contains(sessionMinutes) || !StringEnum.GetValues<ShippingRefund>().Contains(shippingRefund ?? ""))
            return BadRequest();
        var chosen = new SystemSettingsRow
        {
            SessionMinutes = sessionMinutes,
            NeedsSecondStep = needsSecondStep,
            ShippingRefund = shippingRefund,
            RefundsDamaged = refundsDamaged,
            RefundNeedsSecond = refundNeedsSecond,
        };
        if (passwords.Check(User.Identity?.Name, current, HttpContext.Connection.RemoteIpAddress) is null)
        {
            Response.StatusCode = StatusCodes.Status400BadRequest;
            return Show(chosen, new("danger", AccountTexts.WrongCurrentPassword.ToString(texts)));
        }
        settings.Save(chosen);
        return Show(settings.Read(), new("success", SystemSettingsTexts.Saved.ToString(texts)));
    }

    private ViewResult Show(SystemSettingsRow shown, AccountMessage? message = null) =>
        View("~/Modules/Settings/SystemSettings.cshtml", new SystemSettingsModel(shown.SessionMinutes!.Value, shown.NeedsSecondStep!.Value, shown.ShippingRefund!, shown.RefundsDamaged!.Value,
            shown.RefundNeedsSecond!.Value, settings.AdministratorsNeedSecondStep, message));
}

/// <summary>After a mistake it holds what was chosen.</summary>
public sealed record SystemSettingsModel(int SessionMinutes, bool NeedsSecondStep, string ShippingRefund, bool RefundsDamaged, bool RefundNeedsSecond, bool AdministratorsNeedSecondStep, AccountMessage? Message);

[NestedLocalTexts(Prefix = "Site.SystemSettings.")]
public static class SystemSettingsTexts
{
    public static readonly LocalText Title = "إعدادات النظام";
    public static readonly LocalText Help = "تؤثر في كل المستخدمين، وتُطبق فور حفظها.";
    public static readonly LocalText SessionLength = "مدة الجلسة";
    public static readonly LocalText SessionLengthHelp = "ينتهي الدخول بعد هذه المدة دون نشاط.";
    public static readonly LocalText Minutes15 = "15 دقيقة";
    public static readonly LocalText Minutes30 = "30 دقيقة";
    public static readonly LocalText Minutes60 = "ساعة";
    public static readonly LocalText Minutes120 = "ساعتان";
    public static readonly LocalText NeedsSecondStep = "إلزام الجميع بالتحقق بخطوتين";
    public static readonly LocalText NeedsSecondStepHelp = "من لم يفعّله بعد، وأنت منهم، يُطلب منه إعداده قبل فتح أي صفحة أخرى. ولا يستطيع أحد إيقافه لحسابه.";
    public static readonly LocalText AdministratorsNeedIt = "دور مدير النظام ملزم به دائمًا، حتى لو كان هذا الاختيار متوقفًا.";
    public static readonly LocalText OffByDefault = "الافتراضي: متوقف.";
    public static readonly LocalText OnByDefault = "الافتراضي: يعمل.";
    public static readonly LocalText ShippingRefund = "رد مبلغ الشحن للعميل";
    public static readonly LocalText ShippingRefundHelp = "إذا أُلغي الطلب كله قبل شحن أي شيء، فلا يدفع العميل الشحن في كل الأحوال.";
    public static readonly LocalText RefundsDamaged = "رد ثمن المرتجع التالف";
    public static readonly LocalText RefundsDamagedHelp = "إذا أُوقف، يُحسب للعميل من المرتجع المعتمد ما يصلح للبيع فقط.";
    public static readonly LocalText RefundNeedsSecond = "موافقة شخص آخر على الاسترداد";
    public static readonly LocalText RefundNeedsSecondHelp = "من طلب الاسترداد، أو ألغى الطلب المدفوع أو وافق على مرتجعه، لا يوافق عليه بنفسه.";
    public static readonly LocalText Save = "حفظ الإعدادات";
    public static readonly LocalText Saved = "حُفظت الإعدادات.";
    public static readonly LocalText SetUpNow = "التحقق بخطوتين مطلوب لحسابك. فعّله لتكمل.";
    public static readonly LocalText CannotTurnOff = "التحقق بخطوتين مطلوب لحسابك، فلا يمكن إيقافه.";

    public static LocalText LengthOf(int minutes) => minutes switch { 15 => Minutes15, 30 => Minutes30, 60 => Minutes60, _ => Minutes120 };
}
