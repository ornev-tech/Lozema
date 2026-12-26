using Lozema.Admin.Administration;
using Lozema.Admin.Inventory;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Lozema.Admin.Tasks;
using Lozema.Admin.Host.Identity;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Host.Database;

/// <summary>
/// Invented people, roles, products and orders, to try the screens with. It is a command and not a migration, so a real database never gets them by
/// updating. Every address ends in example.com, which belongs to nobody.
/// </summary>
public sealed class DemoData(ISqlConnections connections, IPasswordHashService hashes, IPasswordStrengthValidator strength, IConfiguration settings, IHostEnvironment environment)
{
    public const int PeopleCount = 500;

    /// <summary>One account for each role, for signing in.</summary>
    public static IReadOnlyList<(string Role, string RoleName, string Username, string Name)> Accounts { get; } =
    [
        ("manager", "مدير", "demo-manager", "منى التجريبية"),
        ("editor", "محرر", "demo-editor", "إياد التجريبي"),
        ("viewer", "مشاهد", "demo-viewer", "Vera Example"),
    ];

    /// <summary>As the roles of the approved preview: one for everything about products and orders, one for the daily work, one that only looks.</summary>
    private static readonly string[][] Rights =
    [
        [ProductPermissions.View, ProductPermissions.Edit, ProductPermissions.Price, ProductPermissions.Stock, ProductPermissions.Delete,
            OrderPermissions.View, OrderPermissions.All, OrderPermissions.Edit, OrderPermissions.ChangeStatus, OrderPermissions.Cancel, OrderPermissions.Returns, OrderPermissions.ApproveReturns,
            OrderPermissions.Payments, OrderPermissions.ApproveRefunds, OrderPermissions.CompleteRefunds,
            InventoryPermissions.View, InventoryPermissions.Warehouses, SettingsPermissions.ShareViews,
            TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditTeam, TaskPermissions.EditProject, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore, TaskPermissions.Delete,
            TaskPermissions.Export, TaskPermissions.Projects, TaskPermissions.Teams],
        [ProductPermissions.View, ProductPermissions.Edit, ProductPermissions.Stock, OrderPermissions.View, OrderPermissions.All, OrderPermissions.Edit, OrderPermissions.ChangeStatus, OrderPermissions.Returns, InventoryPermissions.View,
            TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditTeam, TaskPermissions.EditProject, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore],
        [ProductPermissions.View, OrderPermissions.View, OrderPermissions.All, TaskPermissions.View],
    ];

    // Chosen for what makes Arabic hard: hamza, long alef, final ya and ta marbuta, vowel marks, and Latin names among Arabic ones.
    private static readonly string[] FirstNames =
        ["أحمد", "إيمان", "آدم", "هدى", "فاطمة", "مُحَمَّد", "رؤى", "عبد الله", "ليلى", "يحيى", "سارة", "هانئ", "Adam", "Sara", "Omar", "Lina"];
    private static readonly string[] LastNames =
        ["النموذجي", "التجريبية", "المثال", "العيّنة", "الافتراضي", "الخيالية", "المؤقت", "Example", "Sample", "Placeholder", "Testman"];

    /// <summary>
    /// Returns the password of the accounts in <see cref="Accounts"/>, or null when this database has the invented data already, so a
    /// deployment may ask for it each time. Nobody can sign in as one of the other people.
    /// </summary>
    public string? Add(string? password)
    {
        if (!settings.GetValue<bool>("Database:AllowDemoData"))
            throw new ValidationError("DemoDataNotAllowed", "Invented people are only for test databases. Set Database:AllowDemoData to true for this one.");
        if (environment.IsProduction())
            throw new ValidationError("DemoDataInProduction", "Invented people are never added in the environment Production.");
        if (password is null)
            password = Passwords.Random();
        else
            strength.Validate(password);

        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        connection.Execute($"""LOCK TABLE "{UserRow.Fields.TableName}" IN SHARE ROW EXCLUSIVE MODE""");
        if (connection.Exists<UserRow>(UserRow.Fields.Username == Accounts[0].Username))
            return null;
        var everyone = connection.Count<UserRow>();
        var administrators = connection.Count<UserRoleRow>(UserRoleRow.Fields.RoleKey == RoleKeys.Administrator);
        if (everyone > administrators)
            throw new ValidationError("PeopleExist", "This database has people already, so nothing was added.");

        var now = DateTime.UtcNow;
        var roles = Accounts.Select(account => (int)connection.InsertAndGetID(new RoleRow
        {
            RoleKey = account.Role,
            RoleName = account.RoleName,
            InsertDate = now,
            InsertUserId = UserRow.SystemUserId,
        })!.Value).ToArray();
        for (var i = 0; i < roles.Length; i++)
            foreach (var right in Rights[i])
                connection.Insert(new RolePermissionRow { RoleId = roles[i], PermissionKey = right });

        var known = hashes.Hash(password);
        for (var i = 0; i < Accounts.Count; i++)
            AddPerson(Accounts[i].Username, Accounts[i].Name, $"{Accounts[i].Username}@example.com", known, active: true, language: null, [roles[i]]);

        // One hash is enough for all of them: nobody ever sees the password it came from.
        var closed = hashes.Hash(Passwords.Random());
        for (var i = Accounts.Count; i < PeopleCount; i++)
        {
            var username = $"person{i:000}";
            int[] theirs = (i % 10) switch
            {
                0 => [],
                1 => [roles[0]],
                2 or 3 or 4 => [roles[1]],
                5 => [roles[1], roles[2]],
                _ => [roles[2]],
            };
            AddPerson(username, $"{FirstNames[i % FirstNames.Length]} {LastNames[i % LastNames.Length]}",
                i % 7 == 0 ? null : $"{username}@example.com", closed, active: i % 9 != 0,
                (i % 4) switch { 0 => LozemaCultures.English, 1 => LozemaCultures.Arabic, _ => null }, theirs);
        }
        DemoGoods.Add(connection, now);
        work.Commit();
        return password;

        void AddPerson(string username, string name, string? email, PasswordHashResult secret, bool active, string? language, int[] roleIds)
        {
            var id = (int)connection.InsertAndGetID(new UserRow
            {
                Username = username,
                NormalizedUsername = BaseUserRetrieveService.NormalizeUsername(username),
                DisplayName = name,
                Email = email,
                NormalizedEmail = email is null ? null : BaseUserRetrieveService.NormalizeEmail(email),
                Source = UserRow.OwnSource,
                PasswordHash = secret.Hash,
                PasswordSalt = secret.Salt,
                IsActive = (short)(active ? 1 : 0),
                Language = language,
                InsertDate = now,
                InsertUserId = UserRow.SystemUserId,
            })!.Value;
            foreach (var role in roleIds)
                connection.Insert(new UserRoleRow { UserId = id, RoleId = role });
        }
    }
}
