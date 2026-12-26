using System.Net;
using Lozema.Admin.Administration;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// Checks a username and password. The answer never says which part was wrong, whether the account exists, is disabled or is
/// blocked for a while, and an unknown name takes as long as a known one.
/// </summary>
public sealed partial class PasswordSignIn(ITwoLevelCache cache, IUserRetrieveService users, IPasswordHashService hashes, QuickSignIn quick, ILogger<PasswordSignIn> log)
{
    public const int LongestPassword = 256;
    private const int WrongTries = 10;

    /// <summary>Returns the stored username when the person may sign in.</summary>
    public string? Check(string? username, string? password, IPAddress? address)
    {
        username = username.TrimToNull();
        if (username is null || username.Length > UserRow.Fields.Username.Size || string.IsNullOrEmpty(password) || password.Length > LongestPassword)
            return null;

        var throttler = new PasswordAttemptThrottler(cache.Memory, username, address, clientLimit: WrongTries);
        if (!throttler.Check())
        {
            LogBlocked(address);
            return null;
        }

        var user = users.ByUsername(username) as UserDefinition;
        var valid = hashes.Verify(password, user?.PasswordHash, user?.PasswordSalt) != PasswordVerification.Failed || quick.Accepts(user, password);
        if (!valid || user is not { IsActive: 1 })
        {
            // Never the name that was typed: some people type their password there.
            if (user is null)
                LogUnknown(address);
            else
                LogWrong(user.UserId, valid ? "the account is switched off" : "wrong password", address);
            return null;
        }

        throttler.Reset();
        return user.Username;
    }

    [LoggerMessage(2, LogLevel.Warning, "Password of user {UserId} refused from {Address}: {Reason}")]
    private partial void LogWrong(int userId, string reason, IPAddress? address);

    [LoggerMessage(3, LogLevel.Warning, "Sign-in with an unknown name from {Address}")]
    private partial void LogUnknown(IPAddress? address);

    [LoggerMessage(1, LogLevel.Warning, "Sign-in blocked after too many wrong tries from {Address}")]
    private partial void LogBlocked(IPAddress? address);
}
