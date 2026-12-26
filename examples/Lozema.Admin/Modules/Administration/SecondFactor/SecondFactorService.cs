using System.Data;
using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.DataProtection;

namespace Lozema.Admin.Administration;

/// <summary>
/// The second step of signing in. The secret is encrypted with the keys of the server, which are not in the database, so a copy
/// of the database makes no codes. Each code works once, also when two requests bring it at the same moment.
/// </summary>
public sealed partial class SecondFactorService(ISqlConnections connections, IDataProtectionProvider protection, ITwoLevelCache cache,
    IAccountSessionManager sessions, TimeProvider clock, AuditLog audit,
    ILogger<SecondFactorService> log)
{
    public const int RecoveryCodeCount = 10;
    private const int SecretBytes = 20;
    private const int WrongTriesFromOneAddress = 10;
    private const int WrongTriesInAll = 50;
    // 32 letters and digits without 0, 1, i and o. 24 of them are 120 random bits, too many to guess from a plain hash.
    private const string RecoveryLetters = "abcdefghjklmnpqrstuvwxyz23456789";
    private const int RecoveryLength = 24;
    /// <summary>Until 2026-12-24. People keep the codes that they wrote down.</summary>
    private const int OldRecoveryLength = 16;

    private readonly IDataProtector protector = protection.CreateProtector("Lozema.Admin.SecondFactor.v1");

    public bool IsOn(int userId)
    {
        using var connection = Open();
        return connection.Query<long>("""SELECT count(*) FROM "SecondFactors" WHERE "UserId" = @userId AND "ConfirmedDate" IS NOT NULL""", new { userId }).Single() > 0;
    }

    public int RecoveryCodesLeft(int userId)
    {
        using var connection = Open();
        return (int)connection.Query<long>("""SELECT count(*) FROM "RecoveryCodes" WHERE "UserId" = @userId AND "UsedDate" IS NULL""", new { userId }).Single();
    }

    /// <summary>Makes a new secret, which does nothing until a code confirms it. Returns null when the second step is on already.</summary>
    public string? Begin(int userId)
    {
        var secret = RandomNumberGenerator.GetBytes(SecretBytes);
        using var connection = Open();
        var changed = connection.Execute("""
            INSERT INTO "SecondFactors" ("UserId", "ProtectedSecret", "CreatedDate") VALUES (@userId, @secret, @now)
            ON CONFLICT ("UserId") DO UPDATE SET "ProtectedSecret" = excluded."ProtectedSecret", "CreatedDate" = excluded."CreatedDate", "LastUsedStep" = 0
            WHERE "SecondFactors"."ConfirmedDate" IS NULL
            """, new { userId, secret = Convert.ToBase64String(protector.Protect(secret)), now = Now });
        return changed == 1 ? TimeCode.ToBase32(secret) : null;
    }

    /// <summary>Turns the second step on when the code is right, ends the other sessions and returns the recovery codes. They are never shown again.</summary>
    public IReadOnlyList<string>? Confirm(UserDefinition account, string? code, string? currentSession, IPAddress? address)
    {
        ArgumentNullException.ThrowIfNull(account);
        if (!Guarded(account, address, () => UseTimeCode(account.UserId, Plain(code), confirmed: false)))
            return null;
        using var connection = Open();
        using var work = new UnitOfWork(connection);
        if (connection.Execute("""UPDATE "SecondFactors" SET "ConfirmedDate" = @now WHERE "UserId" = @userId AND "ConfirmedDate" IS NULL""", new { userId = account.UserId, now = Now }) != 1)
            return null;
        var codes = ReplaceRecoveryCodes(connection, account.UserId);
        Note(connection, AccountEventKind.TwoFactorEnabled, account);
        work.Commit();
        sessions.EndAll(account.Id, AccountSessionEndReason.RevokedByUser, currentSession);
        return codes;
    }

    /// <summary>Checks a code of the app or a recovery code, and uses it up.</summary>
    public bool Check(UserDefinition account, string? code, IPAddress? address)
    {
        ArgumentNullException.ThrowIfNull(account);
        var plain = Plain(code);
        return Guarded(account, address, () => plain.Length == TimeCode.Digits
            ? UseTimeCode(account.UserId, plain, confirmed: true)
            : UseRecoveryCode(account.UserId, plain));
    }

    /// <summary>Makes new recovery codes; the old ones stop working.</summary>
    public IReadOnlyList<string> NewRecoveryCodes(UserDefinition account)
    {
        ArgumentNullException.ThrowIfNull(account);
        using var connection = Open();
        using var work = new UnitOfWork(connection);
        var codes = ReplaceRecoveryCodes(connection, account.UserId);
        audit.Write(connection, AuditActions.Update, UserRow.Fields.RowIdentifier, account.UserId, account.Username,
            [new() { Field = "RecoveryCodes", Type = FieldChange.Secret }]);
        work.Commit();
        return codes;
    }

    /// <summary>Removes the secret and the recovery codes. Returns false when there was nothing to remove.</summary>
    public bool TurnOff(UserDefinition account)
    {
        ArgumentNullException.ThrowIfNull(account);
        using var connection = Open();
        using var work = new UnitOfWork(connection);
        if (!TurnOff(connection, account.UserId, account.Username))
            return false;
        work.Commit();
        return true;
    }

    /// <summary>The same in the transaction of somebody else, who has checked that it is allowed.</summary>
    public bool TurnOff(IDbConnection connection, int userId, string username)
    {
        if (connection.Execute("""DELETE FROM "SecondFactors" WHERE "UserId" = @userId""", new { userId }) != 1)
            return false;
        audit.Write(connection, AuditActions.ForAccountEvent(AccountEventKind.TwoFactorDisabled), UserRow.Fields.RowIdentifier, userId, username, []);
        return true;
    }

    /// <summary>That it happened, without the secret or a code.</summary>
    private void Note(IDbConnection connection, AccountEventKind what, UserDefinition account) =>
        audit.Write(connection, AuditActions.ForAccountEvent(what), UserRow.Fields.RowIdentifier, account.UserId, account.Username, []);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private IDbConnection Open() => connections.NewFor<UserRow>();

    /// <summary>Counts wrong codes, or somebody who knows the password could try all of them.</summary>
    private bool Guarded(UserDefinition account, IPAddress? address, Func<bool> check)
    {
        // No username contains a colon, so this never meets the count of passwords.
        var throttler = new PasswordAttemptThrottler(cache.Memory, "second-step:" + account.Username, address, WrongTriesFromOneAddress, WrongTriesInAll);
        if (!throttler.Check())
        {
            LogBlocked(account.UserId, address);
            return false;
        }
        if (!check())
        {
            LogWrong(account.UserId, address);
            return false;
        }
        throttler.Reset();
        return true;
    }

    private bool UseTimeCode(int userId, string code, bool confirmed)
    {
        using var connection = Open();
        var stored = connection.Query<string>("""
            SELECT "ProtectedSecret" FROM "SecondFactors" WHERE "UserId" = @userId AND ("ConfirmedDate" IS NOT NULL) = @confirmed
            """, new { userId, confirmed }).FirstOrDefault();
        if (stored is null)
            return false;
        byte[] secret;
        try
        {
            secret = protector.Unprotect(Convert.FromBase64String(stored));
        }
        catch (CryptographicException error)
        {
            LogUnreadable(error, userId);
            return false;
        }
        // Only a later step than the last one is taken, so no code works twice, not even the one before it.
        return TimeCode.Match(secret, code, clock.GetUtcNow()) is long step
            && connection.Execute("""UPDATE "SecondFactors" SET "LastUsedStep" = @step WHERE "UserId" = @userId AND "LastUsedStep" < @step""", new { userId, step }) == 1;
    }

    private bool UseRecoveryCode(int userId, string code)
    {
        if (code.Length is not (RecoveryLength or OldRecoveryLength))
            return false;
        using var connection = Open();
        return connection.Execute("""
            UPDATE "RecoveryCodes" SET "UsedDate" = @now
            WHERE "CodeHash" = @hash AND "UsedDate" IS NULL
                AND "UserId" = (SELECT "UserId" FROM "SecondFactors" WHERE "UserId" = @userId AND "ConfirmedDate" IS NOT NULL)
            """, new { userId, hash = Hash(code), now = Now }) == 1;
    }

    private static List<string> ReplaceRecoveryCodes(IDbConnection connection, int userId)
    {
        connection.Execute("""DELETE FROM "RecoveryCodes" WHERE "UserId" = @userId""", new { userId });
        var codes = new List<string>();
        for (var i = 0; i < RecoveryCodeCount; i++)
        {
            var code = RandomNumberGenerator.GetString(RecoveryLetters, RecoveryLength);
            connection.Execute("""INSERT INTO "RecoveryCodes" ("UserId", "CodeHash") VALUES (@userId, @hash)""", new { userId, hash = Hash(code) });
            codes.Add(string.Join('-', code.Chunk(4).Select(part => new string(part))));
        }
        return codes;
    }

    private static string Hash(string code) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(code)));

    /// <summary>Without spaces and dashes, in small letters, and with Arabic digits read as 0 to 9.</summary>
    private static string Plain(string? typed) => string.Concat((typed ?? "").Take(100).Where(char.IsLetterOrDigit)
        .Select(c => char.IsDigit(c) ? CharUnicodeInfo.GetDecimalDigitValue(c).ToString(CultureInfo.InvariantCulture) : char.ToLowerInvariant(c).ToString()));

    [LoggerMessage(1, LogLevel.Warning, "Second step blocked for user {UserId} after too many wrong codes, last from {Address}")]
    private partial void LogBlocked(int userId, IPAddress? address);

    [LoggerMessage(3, LogLevel.Warning, "Wrong code for the second step of user {UserId} from {Address}")]
    private partial void LogWrong(int userId, IPAddress? address);

    [LoggerMessage(2, LogLevel.Error, "The second step of user {UserId} cannot be read. Were the keys in DataProtection:FolderPath lost?")]
    private partial void LogUnreadable(Exception error, int userId);
}
