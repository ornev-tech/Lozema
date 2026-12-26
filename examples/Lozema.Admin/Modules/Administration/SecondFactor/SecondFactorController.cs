using Lozema.Admin.Host;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Net.Codecrete.QrCodeGenerator;

namespace Lozema.Admin.Administration;

/// <summary>Asks for the code after the password, and lets people turn the second step on and off. Every change asks for the password again.</summary>
[Route("account"), Authorize, AllowDuringAccountSetup]
public sealed class SecondFactorController(SecondFactorService factors, PasswordSignIn passwords, IUserRetrieveService users, IUserClaimCreator claims,
    SystemSettings settings, ITextLocalizer texts) : Controller
{
    /// <summary>The cookie between password and code. It opens no page of the application and lasts five minutes.</summary>
    public const string BetweenSteps = "BetweenSteps";

    private const string Folder = "~/Modules/Administration/SecondFactor/";
    /// <summary>How a session began that asked for the second step. It is stored with the session.</summary>
    public const string Method = "Password and code";

    private UserDefinition Account => (UserDefinition)users.ById(User.GetIdentifier()!)!;

    [HttpGet("second-step"), AllowAnonymous]
    public async Task<IActionResult> Ask(string? returnUrl) => await WaitingAsync() is null
        ? LocalRedirect("~/account/sign-in")
        : View(Folder + "SecondStep.cshtml", new SecondStepModel(Url.SafeReturn(returnUrl), false));

    [HttpPost("second-step"), AllowAnonymous, ValidateAntiForgeryToken]
    public async Task<IActionResult> Ask([FromForm] string? code, [FromForm] string? returnUrl)
    {
        if (await WaitingAsync() is not { } account)
            return LocalRedirect("~/account/sign-in");
        if (!factors.Check(account, code, HttpContext.Connection.RemoteIpAddress))
        {
            Response.StatusCode = StatusCodes.Status401Unauthorized;
            return View(Folder + "SecondStep.cshtml", new SecondStepModel(Url.SafeReturn(returnUrl), true));
        }
        await HttpContext.SignOutAsync(BetweenSteps);
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, claims.CreatePrincipal(account.Username, Method));
        return LocalRedirect(Url.SafeReturn(returnUrl));
    }

    [HttpGet("second-factor")]
    public IActionResult Show() => Page();

    [HttpPost("second-factor/begin"), ValidateAntiForgeryToken]
    public IActionResult Begin([FromForm] string? password)
    {
        if (!KnowsPassword(password))
            return Refused(AccountTexts.WrongCurrentPassword);
        return factors.Begin(Account.UserId) is string key ? Page(key: key) : LocalRedirect("~/account/second-factor");
    }

    [HttpPost("second-factor/confirm"), ValidateAntiForgeryToken]
    public IActionResult Confirm([FromForm] string? code)
    {
        if (factors.Confirm(Account, code, User.GetSessionId(), HttpContext.Connection.RemoteIpAddress) is not { } codes)
            return Refused(SecondFactorTexts.WrongAppCode, askAgain: true);
        RequestKnown.Forget(HttpContext);
        return Page(codes: codes);
    }

    [HttpPost("second-factor/recovery-codes"), ValidateAntiForgeryToken]
    public IActionResult NewCodes([FromForm] string? password, [FromForm] string? code) =>
        Allowed(password, code) is { } problem ? Refused(problem) : Page(codes: factors.NewRecoveryCodes(Account));

    [HttpPost("second-factor/off"), ValidateAntiForgeryToken]
    public IActionResult Off([FromForm] string? password, [FromForm] string? code)
    {
        if (settings.NeedsSecondStep(Account.UserId))
            return Refused(SystemSettingsTexts.CannotTurnOff);
        if (Allowed(password, code) is { } problem)
            return Refused(problem);
        factors.TurnOff(Account);
        return LocalRedirect("~/account/second-factor");
    }

    private async Task<UserDefinition?> WaitingAsync() =>
        (await HttpContext.AuthenticateAsync(BetweenSteps)).Principal?.GetIdentifier() is { Length: > 0 } id && users.ById(id) is UserDefinition { IsActive: 1 } account
            ? account
            : null;

    private bool KnowsPassword(string? password) => passwords.Check(Account.Username, password, HttpContext.Connection.RemoteIpAddress) is not null;

    /// <summary>Password first, so that a wrong password does not use up a code.</summary>
    private LocalText? Allowed(string? password, string? code) =>
        !KnowsPassword(password) ? AccountTexts.WrongCurrentPassword
        : !factors.Check(Account, code, HttpContext.Connection.RemoteIpAddress) ? SecondFactorTexts.WrongCode
        : null;

    private ViewResult Refused(LocalText problem, bool askAgain = false)
    {
        Response.StatusCode = StatusCodes.Status400BadRequest;
        return Page(problem.ToString(texts), askAgain: askAgain);
    }

    private ViewResult Page(string? problem = null, string? key = null, IReadOnlyList<string>? codes = null, bool askAgain = false)
    {
        // The page may hold a secret, so no browser or proxy keeps it.
        Response.Headers.CacheControl = "no-store";
        var account = Account;
        return View(Folder + "SecondFactor.cshtml", new SecondFactorModel(factors.IsOn(account.UserId), factors.RecoveryCodesLeft(account.UserId), account.Username, problem, key, codes, askAgain, settings.MustSetUpSecondStep(User)));
    }
}

public sealed record SecondStepModel(string ReturnUrl, bool Failed);

public sealed record SecondFactorModel(bool IsOn, int CodesLeft, string Username, string? Problem, string? Key, IReadOnlyList<string>? Codes, bool AskAgain, bool MustSetUp)
{
    /// <summary>The address that an authenticator app on the same phone opens.</summary>
    public string AppAddress => $"otpauth://totp/Lozema:{Uri.EscapeDataString(Username)}?secret={Key}&issuer=Lozema";

    /// <summary>The same address as a picture for the camera of a phone. It is drawn here and stands inside the page, so the key goes to no other server and into no address or log.</summary>
    public QrCode Picture => QrCode.EncodeText(AppAddress, QrCode.Ecc.Medium);
}
