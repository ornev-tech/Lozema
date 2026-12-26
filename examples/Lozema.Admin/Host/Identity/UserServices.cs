using System.Security.Claims;
using Lozema.Admin.Administration;

namespace Lozema.Admin.Host.Identity;

/// <summary>The signed-in person of the request.</summary>
public sealed class UserAccessor(IHttpContextAccessor context) : IUserAccessor, IImpersonator
{
    private readonly ImpersonatingUserAccessor impersonator = new(new HttpContextUserAccessor(context), new HttpContextItemsAccessor(context));

    public ClaimsPrincipal? User => impersonator.User;

    public void Impersonate(ClaimsPrincipal user) => impersonator.Impersonate(user);

    public void UndoImpersonate() => impersonator.UndoImpersonate();
}

public sealed class UserRetrieveService(ITwoLevelCache cache, ISqlConnections connections) : BaseUserRetrieveService<UserRow>(cache, connections)
{
    protected override IUserDefinition ToUserDefinition(UserRow user)
    {
        ArgumentNullException.ThrowIfNull(user);
        return new UserDefinition
        {
            UserId = user.UserId!.Value,
            Username = user.Username!,
            DisplayName = user.DisplayName!,
            Email = user.Email,
            Language = user.Language,
            IsActive = user.IsActive!.Value,
            PasswordHash = user.PasswordHash,
            PasswordSalt = user.PasswordSalt,
            MustChangePassword = user.MustChangePassword == true,
        };
    }
}
