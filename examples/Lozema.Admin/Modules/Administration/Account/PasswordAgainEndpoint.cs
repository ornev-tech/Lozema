using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

public sealed class PasswordAgainRequest : ServiceRequest
{
    public string? Password { get; set; }
}

/// <summary>What the page <c>/account/confirm-password</c> does, for a page that must not lose what was typed. It concerns only the own session, so it needs no right.</summary>
[Route("Services/Administration/PasswordAgain/[action]")]
[ConnectionKey("Default"), ServiceAuthorize]
public sealed class PasswordAgainEndpoint(RecentPassword recent, ITextLocalizer texts) : ServiceEndpoint
{
    [HttpPost]
    public ServiceResponse Confirm(PasswordAgainRequest request) =>
        recent.Confirm(User, request?.Password, HttpContext.Connection.RemoteIpAddress)
            ? new()
            : throw new ValidationError("WrongPassword", nameof(PasswordAgainRequest.Password), AccountTexts.WrongCurrentPassword.ToString(texts));
}
