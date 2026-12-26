using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// One administrator with a short, known password, so that the owner can try the private staging server quickly. It needs two things together: the
/// environment Staging, and the file quick-sign-in.json that only the deployment to staging puts beside the application. The password is never stored:
/// the account gets a random one, so without the file, or with a copy of the database elsewhere, the short password opens nothing.
/// </summary>
public sealed class QuickSignIn
{
    public const string FileName = "quick-sign-in.json";

    private sealed record Account(string Username, string Password);

    private readonly Account? account;

    public QuickSignIn(IHostEnvironment environment, string folder)
    {
        var file = Path.Combine(folder, FileName);
        if (!environment.IsStaging() || !File.Exists(file))
            return;
        var read = JsonSerializer.Deserialize<Account>(File.ReadAllText(file), JsonSerializerOptions.Web);
        if (read is null || !UserNames.IsValid(read.Username) || string.IsNullOrEmpty(read.Password))
            throw new InvalidDataException($"{FileName} needs a username and a password.");
        account = read;
    }

    /// <summary>Whether this is the short password of this person.</summary>
    public bool Accepts(UserDefinition? user, string password) =>
        account is not null && user is not null && password == account.Password && string.Equals(user.Username, account.Username, StringComparison.OrdinalIgnoreCase);

    /// <summary>Called at every start. Makes the account when it is missing, and gives it back what the owner needs: switched on, and administrator.</summary>
    public void Prepare(ISqlConnections connections, IPasswordHashService hashes, AuditLog log)
    {
        ArgumentNullException.ThrowIfNull(connections);
        ArgumentNullException.ThrowIfNull(hashes);
        ArgumentNullException.ThrowIfNull(log);
        if (account is null)
            return;

        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        var (users, links) = (UserRow.Fields, UserRoleRow.Fields);
        // Held until the end of the transaction, as in FirstAdministrator.
        connection.Execute($"""LOCK TABLE "{links.TableName}" IN SHARE ROW EXCLUSIVE MODE""");
        var name = BaseUserRetrieveService.NormalizeUsername(account.Username);
        var found = connection.TryFirst<UserRow>(q => q.Select(users.UserId).Where(users.NormalizedUsername == name))?.UserId;
        var before = found is null ? null : AuditLog.Read(connection, new UserRow(), found.Value);
        if (found is null)
        {
            var (hash, salt) = hashes.Hash(Passwords.Random());
            found = (int)connection.InsertAndGetID(new UserRow
            {
                Username = account.Username,
                NormalizedUsername = name,
                DisplayName = account.Username,
                Source = UserRow.OwnSource,
                PasswordHash = hash,
                PasswordSalt = salt,
                IsActive = 1,
                InsertDate = DateTime.UtcNow,
                InsertUserId = UserRow.SystemUserId,
            })!.Value;
        }
        else
            connection.Execute($"""UPDATE "{users.TableName}" SET "IsActive" = 1 WHERE "UserId" = @id AND "IsActive" <> 1""", new { id = found });

        var role = connection.First<RoleRow>(q => q.Select(RoleRow.Fields.RoleId).Where(RoleRow.Fields.RoleKey == RoleKeys.Administrator)).RoleId!.Value;
        var isAdministrator = connection.Exists<UserRoleRow>(links.UserId == found.Value & links.RoleId == role);
        if (!isAdministrator)
            connection.Insert(new UserRoleRow { UserId = found, RoleId = role });

        var stored = AuditLog.Read(connection, new UserRow(), found.Value)!;
        IEnumerable<FieldChange> given = isAdministrator ? [] : FieldChange.OfList("Roles", [], [RoleKeys.Administrator]);
        log.Write(connection, before is null ? AuditActions.Insert : AuditActions.Update, stored, [.. AuditLog.Compare(before, stored), .. given]);
        work.Commit();
    }
}
