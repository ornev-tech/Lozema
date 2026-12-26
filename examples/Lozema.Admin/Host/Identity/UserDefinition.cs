using System.Globalization;

namespace Lozema.Admin.Host.Identity;

/// <summary>What the server keeps in memory about an account. It is never sent to a browser.</summary>
public sealed class UserDefinition : IUserDefinition
{
    public required int UserId { get; init; }
    public required string Username { get; init; }
    public required string DisplayName { get; init; }
    public required short IsActive { get; init; }
    public string? Email { get; init; }
    public string? Language { get; init; }
    public string? PasswordHash { get; init; }
    public string? PasswordSalt { get; init; }
    public bool MustChangePassword { get; init; }

    public string Id => UserId.ToString(CultureInfo.InvariantCulture);
}
