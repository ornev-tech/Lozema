using Lozema.Admin.Administration;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Host.Identity;

/// <summary>Creates the first administrator. No migration does it, so no account with a known password ever exists.</summary>
public sealed class FirstAdministrator(ISqlConnections connections, IPasswordHashService hashes, NewPassword rules, AuditLog log)
{
    /// <summary>Returns the password: the given one, or a new random one when none is given.</summary>
    public string Create(string username, string? password)
    {
        if (!UserNames.IsValid(username))
            throw new ValidationError("InvalidUsername", "Username", "A username starts with a Latin letter and has only Latin letters, digits and . - _ @");
        if (password is null)
            password = Passwords.Random();
        else
            rules.Validate(password, username);

        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        var links = UserRoleRow.Fields;
        // Held until the end of the transaction, so that two commands cannot both see an empty table.
        connection.Execute($"""LOCK TABLE "{links.TableName}" IN SHARE ROW EXCLUSIVE MODE""");
        var role = connection.First<RoleRow>(q => q.Select(RoleRow.Fields.RoleId).Where(RoleRow.Fields.RoleKey == RoleKeys.Administrator));
        if (connection.Exists<UserRoleRow>(links.RoleId == role.RoleId!.Value))
            throw new ValidationError("AdministratorExists", "There is an administrator already. Sign in with that account to add more.");

        var (hash, salt) = hashes.Hash(password);
        var userId = connection.InsertAndGetID(new UserRow
        {
            Username = username,
            NormalizedUsername = BaseUserRetrieveService.NormalizeUsername(username),
            DisplayName = username,
            Source = UserRow.OwnSource,
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = 1,
            InsertDate = DateTime.UtcNow,
            InsertUserId = UserRow.SystemUserId,
        });
        connection.Insert(new UserRoleRow { UserId = (int)userId!.Value, RoleId = role.RoleId });
        var stored = AuditLog.Read(connection, new UserRow(), userId.Value)!;
        log.Write(connection, AuditActions.Insert, stored,
            [.. AuditLog.Compare(null, stored), .. FieldChange.OfList("Roles", [], [RoleKeys.Administrator])]);
        work.Commit();
        return password;
    }
}
