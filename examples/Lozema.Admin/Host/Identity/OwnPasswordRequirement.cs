using System.Security.Claims;
using Lozema.Admin.Administration;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// Somebody else knows a password that an administrator set. Until the person chooses their own, every page leads to the password
/// page and every service refuses, except what has <see cref="AllowDuringAccountSetupAttribute"/>.
/// </summary>
public sealed class OwnPasswordRequirement(IUserRetrieveService users) : IAccountSetupRequirement
{
    public int Order => 10;

    public string SetupUrl => "~/account/password";

    public bool IsRequired(ClaimsPrincipal user) =>
        user.GetIdentifier() is { Length: > 0 } id && users.ById(id) is UserDefinition { MustChangePassword: true };

    public string GetMessage(ITextLocalizer localizer) => AccountTexts.ChooseOwnPassword.ToString(localizer);
}
