using System.Net;
using System.Security.Claims;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Host.Identity;

/// <summary>Changes the password of the signed-in person and signs them out everywhere else.</summary>
public sealed class PasswordChange(PasswordSignIn passwords, IPasswordHashService hashes, NewPassword rules, IUserRetrieveService users,
    ISqlConnections connections, ITwoLevelCache cache, IAccountSessionManager sessions, AuditLog log,
    ITextLocalizer texts)
{
    /// <summary>Returns what is wrong, in the language of the reader, or null when the password was changed.</summary>
    public string? Change(ClaimsPrincipal person, string? current, string? wanted, string? repeated, IPAddress? address)
    {
        ArgumentNullException.ThrowIfNull(person);
        var account = users.ById(person.GetIdentifier() ?? "") as UserDefinition ?? throw new InvalidOperationException("Nobody is signed in.");
        // The same limit on wrong tries as signing in, so an open screen does not help anyone to guess.
        if (passwords.Check(account.Username, current, address) is null)
            return AccountTexts.WrongCurrentPassword.ToString(texts);
        if (wanted != repeated)
            return AccountTexts.PasswordsDiffer.ToString(texts);
        if (wanted == current)
            return AccountTexts.PasswordIsTheSame.ToString(texts);
        try
        {
            rules.Validate(wanted, account.Username);
        }
        catch (ValidationError error)
        {
            return error.Message;
        }

        var (hash, salt) = hashes.Hash(wanted!);
        var fields = UserRow.Fields;
        using (var connection = connections.NewFor<UserRow>())
        using (var work = new UnitOfWork(connection))
        {
            new SqlUpdate(fields.TableName)
                .Set(fields.PasswordHash, hash).Set(fields.PasswordSalt, salt).Set(fields.MustChangePassword, false)
                .Set(fields.UpdateDate, DateTime.UtcNow).Set(fields.UpdateUserId, account.UserId)
                .WhereEqual(fields.UserId, account.UserId).Execute(connection, ExpectedRows.One);
            log.Write(connection, AuditActions.ForAccountEvent(AccountEventKind.PasswordChanged), fields.RowIdentifier, account.UserId, account.Username,
                [new() { Field = nameof(UserRow.Password), Type = FieldChange.Secret }]);
            cache.InvalidateOnCommit(work, fields);
            work.Commit();
        }
        sessions.EndAll(account.Id, AccountSessionEndReason.PasswordChanged, person.GetSessionId());
        return null;
    }
}
