using System.Globalization;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

/// <summary>Shows what a usage report holds and where it goes, and takes the consent. Saving asks for the password, like the other settings of the system.</summary>
[Route("settings/usage-report"), PageAuthorize(SettingsPermissions.System)]
public sealed class UsageReportController(UsageReport report, PasswordSignIn passwords, ITextLocalizer texts) : Controller
{
    [HttpGet, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Index() => Show();

    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] UsageReportForm form, [FromForm] string? current)
    {
        ArgumentNullException.ThrowIfNull(form);
        // Without a receiver a consent can still be ended.
        if (form.IsOn && report.Receiver is null)
            return Show("danger", UsageReportTexts.NoReceiver.ToString(texts), form);
        // Agreed is what was on the page. The settings of the server may have changed since then.
        if (form.IsOn && form.Receiver != report.Receiver!.AbsoluteUri)
            return Show("danger", UsageReportTexts.OtherReceiver.ToString(texts), form);
        var country = form.Country.TrimToNull()?.ToUpperInvariant();
        if (country is not null && (country.Length != 2 || !country.All(char.IsAsciiLetterUpper)))
            return Show("danger", UsageReportTexts.WrongCountry.ToString(texts), form);
        if (passwords.Check(User.Identity?.Name, current, HttpContext.Connection.RemoteIpAddress) is null)
            return Show("danger", AccountTexts.WrongCurrentPassword.ToString(texts), form);
        if (form.IsOn)
        {
            report.Agree(form.WithModules, country);
            return Show("success", UsageReportTexts.Agreed.ToString(texts));
        }
        return report.Withdraw() is { } number
            ? Show("success", string.Format(CultureInfo.CurrentCulture, UsageReportTexts.Withdrawn.ToString(texts), number))
            : Show("success", SystemSettingsTexts.Saved.ToString(texts));
    }

    /// <summary>After a mistake the fields hold what was typed.</summary>
    private ViewResult Show(string? tone = null, string? message = null, UsageReportForm? typed = null)
    {
        if (tone == "danger")
            Response.StatusCode = StatusCodes.Status400BadRequest;
        var consent = report.Read();
        var maySend = report.MaySend(consent);
        return View("~/Modules/Settings/Usage/UsageReport.cshtml", new UsageReportModel(
            typed ?? new() { IsOn = maySend, WithModules = consent.WithModules == true, Country = consent.Country }, consent, report.Receiver, maySend, report.Next(consent).ToJson(),
            message is null ? null : new(tone!, message)));
    }
}

public sealed class UsageReportForm
{
    public bool IsOn { get; set; }
    public bool WithModules { get; set; }
    public string? Country { get; set; }
    /// <summary>The receiver that the page named.</summary>
    public string? Receiver { get; set; }
}

/// <param name="MaySend">Whether reports leave, as saved and not as typed.</param>
/// <param name="Next">The next report, letter for letter.</param>
public sealed record UsageReportModel(UsageReportForm Form, UsageReportRow Consent, Uri? Receiver, bool MaySend, string Next, AccountMessage? Message);

[NestedLocalTexts(Prefix = "Site.UsageReport.")]
public static class UsageReportTexts
{
    public static readonly LocalText Title = "تقرير الاستخدام";
    public static readonly LocalText Help = "تقرير يومي قصير يساعد من يطوّر النظام على معرفة عدد التركيبات والإصدارات المستخدمة. اختياري، ولا يتغير شيء في عمل التطبيق بدونه.";
    public static readonly LocalText Open = "عرض ما يُرسل، والموافقة أو سحبها";
    public static readonly LocalText IsOff = "الإرسال متوقف. لا يُرسل أي تقرير.";
    public static readonly LocalText NoReceiver = "لم يحدد مالك الخادم مستلمًا للتقرير، فلا يمكن إرسال شيء.";
    public static readonly LocalText AskAgain = "تغيّر المستلم أو محتوى التقرير منذ موافقتك، فتوقف الإرسال. راجع ما يلي ووافق من جديد إن أردت.";
    public static readonly LocalText OtherReceiver = "تغيّر المستلم في إعدادات الخادم. راجع العنوان الجديد ثم احفظ من جديد.";
    public static readonly LocalText Receiver = "المستلم";
    public static readonly LocalText ReceiverHint = "يحدده مالك الخادم في إعداداته. يرى المستلم أيضًا عنوان IP لخادمك، كأي موقع تتصل به.";
    public static readonly LocalText LastSent = "آخر إرسال:";
    public static readonly LocalText NotSentYet = "لم يُرسل أي تقرير بعد. يُرسل الأول خلال يوم.";
    public static readonly LocalText LastFailed = "لم يصل آخر تقرير:";
    public static readonly LocalText IsOn = "أوافق على إرسال تقرير يومي";
    public static readonly LocalText WithModules = "إضافة أسماء الوحدات المشغّلة وإصداراتها";
    public static readonly LocalText WithModulesHint = "اتركه فارغًا إذا كان اسم إحدى وحداتك يدل على منشأتك.";
    public static readonly LocalText Country = "الدولة (اختياري)";
    public static readonly LocalText CountryHint = "حرفان مثل SA. لا نخمّنها إذا تركت الحقل فارغًا.";
    public static readonly LocalText WrongCountry = "اكتب رمز الدولة بحرفين لاتينيين مثل SA، أو اترك الحقل فارغًا.";
    public static readonly LocalText Next = "التقرير القادم كما يُرسل حرفيًا";
    public static readonly LocalText Fullest = "أقصى ما قد يحتويه التقرير";
    public static readonly LocalText FullestHint = "لا تُضاف الوحدات والدولة إلا إذا اخترتهما. عند الموافقة يُضاف رقم عشوائي للتركيب، ويُنسى عند سحب الموافقة.";
    public static readonly LocalText Accounts = "العددان في accounts هما الحسابات التي استُخدمت خلال آخر 24 ساعة (day) وآخر 30 يومًا (month).";
    public static readonly LocalText Never = "لا يحتوي التقرير أبدًا على أسماء أو عناوين بريد أو اسم المنشأة أو أي من سجلاتك.";
    public static readonly LocalText Agreed = "حُفظت موافقتك. يمكنك سحبها هنا في أي وقت.";
    public static readonly LocalText Withdrawn = "سُحبت الموافقة ولن يُرسل شيء بعد الآن. لطلب حذف التقارير السابقة أعط المستلم هذا الرقم، فلن يظهر مرة أخرى هنا: {0}";
    public static readonly LocalText JobAbout = "يرسل تقرير الاستخدام، فقط إذا وافق عليه أحد المسؤولين.";
    public static readonly LocalText JobResult = "التقارير المرسلة: {0}";
}
