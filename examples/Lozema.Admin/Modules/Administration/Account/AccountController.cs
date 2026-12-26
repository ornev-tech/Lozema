using Lozema.Admin.Host;
using Lozema.Admin.Host.Identity;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

/// <summary>
/// Signs people in and out.
/// </summary>
[Route("account"), AllowDuringAccountSetup]
public sealed class AccountController(PasswordSignIn passwords, IUserClaimCreator claims, SavedLanguage languages,
    IUserRetrieveService users, SecondFactorService factors) : Controller
{
    private const string Page = "~/Modules/Administration/Account/SignIn.cshtml";

    [HttpGet("sign-in"), AllowAnonymous]
    public IActionResult SignIn(string? returnUrl) => View(Page, new SignInModel(null, Url.SafeReturn(returnUrl), false));

    [HttpPost("sign-in"), AllowAnonymous, ValidateAntiForgeryToken]
    public async Task<IActionResult> SignIn([FromForm] string? username, [FromForm] string? password, [FromForm] string? returnUrl)
    {
        if (passwords.Check(username, password, HttpContext.Connection.RemoteIpAddress) is not string known)
        {
            Response.StatusCode = StatusCodes.Status401Unauthorized;
            return View(Page, new SignInModel(username, Url.SafeReturn(returnUrl), true));
        }

        var principal = claims.CreatePrincipal(known, "Password");
        if (factors.IsOn(((UserDefinition)users.ByUsername(known)!).UserId))
        {
            await HttpContext.SignInAsync(SecondFactorController.BetweenSteps, principal);
            return RedirectToAction("Ask", "SecondFactor", new { returnUrl = Url.SafeReturn(returnUrl) });
        }
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
        return LocalRedirect(Url.SafeReturn(returnUrl));
    }

    [HttpPost("sign-out"), Authorize, ValidateAntiForgeryToken]
    public async Task<IActionResult> SignOutNow()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return LocalRedirect("~/account/sign-in");
    }

    /// <summary>Changes the language and returns to the same address, with its filters.</summary>
    [HttpPost("language"), AllowAnonymous, ValidateAntiForgeryToken]
    public IActionResult Language([FromForm] string? language, [FromForm] string? returnUrl)
    {
        if (LozemaCultures.Known(language) is not string known)
            return BadRequest();
        languages.Save(User, known);
        Response.RememberLanguage(known);
        return LocalRedirect(Url.SafeReturn(returnUrl));
    }
}

public sealed record SignInModel(string? Username, string ReturnUrl, bool Failed);
