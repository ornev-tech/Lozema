using System.Globalization;
using Lozema.Admin.Host.Identity;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

/// <summary>The list for administrators, and the page that the link of an invitation opens for a visitor.</summary>
public sealed class InvitationPages(InvitationService invitations, IUserClaimCreator claims, ITextLocalizer texts) : Controller
{
    private const string Folder = "~/Modules/Administration/Invitations/";

    [HttpGet("~/invitations"), PageAuthorize(AdministrationPermissions.Security)]
    public IActionResult Index() => View(Folder + "InvitationsPage.cshtml");

    /// <param name="seen">Set once the language of the invitation was tried, so that a browser without cookies does not go round in circles.</param>
    [HttpGet("~" + InvitationService.Page), AllowAnonymous, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Accept(string? token, bool seen)
    {
        if (User.Identity?.IsAuthenticated == true)
            return Show(new(null, null, null, null, null, InvitationTexts.SignedInAlready.ToString(texts)));
        if (invitations.Find(token) is not InvitationRow invitation)
            return NoSuchLink();
        if (!seen && !Request.Cookies.ContainsKey(LozemaLanguage.CookieName) && invitation.Language != CultureInfo.CurrentUICulture.Name)
        {
            Response.RememberLanguage(invitation.Language!);
            return RedirectToAction(nameof(Accept), new { token, seen = true });
        }
        return Show(new(token, invitation.Email, invitation.DisplayName, null, null, null));
    }

    [HttpPost("~" + InvitationService.Page), AllowAnonymous, ValidateAntiForgeryToken, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Accept([FromForm] string? token, [FromForm] string? displayName, [FromForm] string? username, [FromForm] string? wanted, [FromForm] string? repeated)
    {
        if (User.Identity?.IsAuthenticated == true)
            return Show(new(null, null, null, null, null, InvitationTexts.SignedInAlready.ToString(texts)));
        if (invitations.Find(token) is not InvitationRow invitation)
            return NoSuchLink();
        var (problem, field) = invitations.Accept(token, displayName, username, wanted, repeated, CultureInfo.CurrentUICulture.Name);
        if (problem is not null)
        {
            Response.StatusCode = StatusCodes.Status400BadRequest;
            return Show(new(token, invitation.Email, displayName, username, field, problem));
        }
        // They chose the password a moment ago, so they need not type it again.
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, claims.CreatePrincipal(username!.Trim(), "Password"));
        return LocalRedirect("~/");
    }

    private ViewResult NoSuchLink()
    {
        Response.StatusCode = StatusCodes.Status404NotFound;
        return Show(new(null, null, null, null, null, InvitationTexts.NoSuchLink.ToString(texts)));
    }

    private ViewResult Show(AcceptModel model) => View(Folder + "Accept.cshtml", model);
}

/// <summary>Without a token the page shows only the message.</summary>
public sealed record AcceptModel(string? Token, string? Email, string? DisplayName, string? Username, string? WrongField, string? Problem);
