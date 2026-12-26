using System.Globalization;
using System.Net.Mail;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

/// <summary>The mail server and the latest letters. Saving asks for the password, like the other settings of the system.</summary>
[Route("settings/mail"), PageAuthorize(SettingsPermissions.System)]
public sealed class MailSettingsController(MailSettings settings, MailOutbox outbox, PasswordSignIn passwords, IUserRetrieveService users,
    ITextLocalizer texts) : Controller
{
    private const int LettersShown = 20;

    [HttpGet, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Index() => Show();

    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] MailServerForm form, [FromForm] string? current)
    {
        ArgumentNullException.ThrowIfNull(form);
        var problem = ProblemOf(form) ?? (passwords.Check(User.Identity?.Name, current, HttpContext.Connection.RemoteIpAddress) is null ? AccountTexts.WrongCurrentPassword : null);
        if (problem is not null)
            return Show("danger", problem.ToString(texts), form);
        settings.Save(form);
        return Show("success", SystemSettingsTexts.Saved.ToString(texts));
    }

    /// <summary>Sends a letter to the own address, with the saved settings, and says what the server answered.</summary>
    [HttpPost("test"), ValidateAntiForgeryToken]
    public async Task<IActionResult> Test(CancellationToken cancellationToken)
    {
        var person = (UserDefinition)users.ById(User.GetIdentifier()!)!;
        if (string.IsNullOrEmpty(person.Email))
            return Show("danger", MailTexts.TestNeedsEmail.ToString(texts));
        if (settings.Server() is not MailServer server)
            return Show("danger", MailTexts.TestNeedsServer.ToString(texts));
        string? error;
        try
        {
            error = await MailDelivery.SendNowAsync(server, person.Email, person.DisplayName, MailTexts.TestSubject.ToString(texts),
                new(CultureInfo.CurrentUICulture.Name, [MailTexts.TestBody.ToString(texts)]), cancellationToken);
        }
        // Whatever is wrong with the server, the person who set it up has to read it.
        catch (Exception problem) when (problem is not OperationCanceledException)
        {
            error = problem.Message;
        }
        return error is null
            ? Show("success", string.Format(CultureInfo.CurrentCulture, MailTexts.TestSent.ToString(texts), person.Email))
            : Show("danger", $"{MailTexts.TestFailed.ToString(texts)} {error}");
    }

    [HttpPost("again"), ValidateAntiForgeryToken]
    public IActionResult Again([FromForm] long id) =>
        outbox.TryAgain(id) ? Show("success", MailTexts.WillTryAgain.ToString(texts)) : Show("danger", MailTexts.CannotTryAgain.ToString(texts));

    /// <summary>For a reload or a change of language after one of the buttons.</summary>
    [HttpGet("test"), HttpGet("again")]
    public IActionResult Back() => LocalRedirect("~/settings/mail");

    private static LocalText? ProblemOf(MailServerForm form)
    {
        if (!MailSecurity.All.Contains(form.Security) || form.Port is < 1 or > 65535)
            return MailTexts.WrongPort;
        if (form.IsOn && (form.Host.TrimToNull() is null || form.FromAddress.TrimToNull() is null))
            return MailTexts.Incomplete;
        if (form.Host.TrimToNull() is string host && Uri.CheckHostName(host) == UriHostNameType.Unknown)
            return MailTexts.WrongHost;
        if (form.FromAddress.TrimToNull() is string from && (from.Length > 100 || !MailAddress.TryCreate(from, out var read) || read.Address != from))
            return AccountTexts.WrongEmail;
        if (form.Security == MailSecurity.None && (form.Username.TrimToNull() is not null || !string.IsNullOrEmpty(form.Password)))
            return MailTexts.NoOpenPassword;
        return form.Host?.Length > 200 || form.Username?.Length > 200 || form.Password?.Length > 256 || form.FromName?.Length > 100 ? MailTexts.TooLong : null;
    }

    /// <summary>After a mistake the fields hold what was typed, without the password.</summary>
    private ViewResult Show(string? tone = null, string? message = null, MailServerForm? typed = null)
    {
        if (tone == "danger")
            Response.StatusCode = StatusCodes.Status400BadRequest;
        var row = settings.Read();
        var form = typed ?? new()
        {
            IsOn = row.IsOn == true,
            Host = row.Host,
            Port = row.Port!.Value,
            Security = row.Security,
            Username = row.Username,
            FromAddress = row.FromAddress,
            FromName = row.FromName,
        };
        form.Password = null;
        return View("~/Modules/Settings/Mail/MailSettings.cshtml", new MailSettingsModel(form, settings.HasPassword, row.IsOn == true, outbox.Latest(LettersShown),
            message is null ? null : new(tone!, message)));
    }
}

/// <param name="IsOn">Whether sending is on as saved, not as typed.</param>
public sealed record MailSettingsModel(MailServerForm Form, bool HasPassword, bool IsOn, IReadOnlyList<MailLine> Letters, AccountMessage? Message);

[NestedLocalTexts(Prefix = "Site.Mail.")]
public static class MailTexts
{
    public static readonly LocalText Title = "البريد المرسل";
    public static readonly LocalText Help = "الخادم الذي يرسل الدعوات والإشعارات بالبريد. يؤثر في كل المستخدمين.";
    public static readonly LocalText IsOff = "الإرسال متوقف. تنتظر الرسائل هنا حتى تفعّله، ويمكنك في الأثناء نسخ رابط الدعوة وإرساله بنفسك.";
    public static readonly LocalText IsOn = "إرسال البريد";
    public static readonly LocalText Host = "عنوان الخادم";
    public static readonly LocalText HostHint = "مثل smtp.example.com";
    public static readonly LocalText Port = "المنفذ";
    public static readonly LocalText PortHint = "الافتراضي: {0}.";
    public static readonly LocalText Security = "حماية الاتصال";
    public static readonly LocalText StartTls = "STARTTLS، غالبًا المنفذ 587";
    public static readonly LocalText Tls = "TLS، غالبًا المنفذ 465";
    public static readonly LocalText None = "بدون حماية، لخادم داخلي لا يطلب كلمة مرور";
    public static readonly LocalText Username = "اسم المستخدم لدى الخادم";
    public static readonly LocalText Password = "كلمة مرور الخادم";
    public static readonly LocalText PasswordSaved = "كلمة المرور محفوظة ولا تُعرض. اترك الحقل فارغًا لتبقى كما هي. إذا غيّرت الخادم أو اسم المستخدم فاكتبها من جديد.";
    public static readonly LocalText PasswordNone = "تُحفظ مشفرة، ولا تُعرض بعد الحفظ.";
    public static readonly LocalText ForgetPassword = "حذف كلمة المرور المحفوظة";
    public static readonly LocalText FromAddress = "بريد المرسل";
    public static readonly LocalText FromName = "اسم المرسل";
    public static readonly LocalText Test = "إرسال رسالة تجربة إلى بريدي";
    public static readonly LocalText TestSubject = "رسالة تجربة";
    public static readonly LocalText TestBody = "وصلت هذه الرسالة، فإعدادات البريد صحيحة.";
    public static readonly LocalText TestSent = "أُرسلت رسالة تجربة إلى {0}.";
    public static readonly LocalText TestFailed = "لم تُرسل رسالة التجربة. ردّ الخادم:";
    public static readonly LocalText TestNeedsEmail = "أضف بريدك في صفحة الاسم والبريد الإلكتروني أولًا.";
    public static readonly LocalText TestNeedsServer = "فعّل الإرسال واحفظ الإعدادات أولًا.";
    public static readonly LocalText WrongPort = "اختر حماية الاتصال، واكتب منفذًا بين 1 و65535.";
    public static readonly LocalText WrongHost = "عنوان الخادم غير صحيح. اكتبه مثل smtp.example.com دون https.";
    public static readonly LocalText Incomplete = "اكتب عنوان الخادم وبريد المرسل لتفعيل الإرسال.";
    public static readonly LocalText NoOpenPassword = "لا تُرسل كلمة مرور عبر اتصال بلا حماية. اختر STARTTLS أو TLS، أو احذف اسم المستخدم وكلمة المرور.";
    public static readonly LocalText TooLong = "أحد الحقول أطول من المسموح.";
    public static readonly LocalText Letters = "آخر الرسائل";
    public static readonly LocalText NoLetters = "لا توجد رسائل بعد.";
    public static readonly LocalText Waiting = "في الانتظار";
    public static readonly LocalText Sent = "أُرسلت";
    public static readonly LocalText Failed = "لم تُرسل";
    public static readonly LocalText Cancelled = "أُلغيت";
    public static readonly LocalText Expired = "انتهت صلاحيتها";
    public static readonly LocalText Held = "محجوبة عن العميل";
    public static readonly LocalText TryAgain = "إعادة المحاولة";
    public static readonly LocalText WillTryAgain = "ستُرسل الرسالة من جديد خلال دقيقة إذا كان الإرسال مفعّلًا.";
    public static readonly LocalText CannotTryAgain = "لم تعد هذه الرسالة قابلة للإرسال.";

    public static LocalText NameOf(string state) => state switch
    {
        MailOutbox.Sent => Sent,
        MailOutbox.Failed => Failed,
        MailOutbox.Cancelled => Cancelled,
        MailOutbox.Expired => Expired,
        MailOutbox.Held => Held,
        _ => Waiting,
    };
}
