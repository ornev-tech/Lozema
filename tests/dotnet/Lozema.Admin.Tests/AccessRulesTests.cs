using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Abstractions;
using Serenity.Data;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>SEC-06 and SEC-07, with direct requests, as somebody would send them who goes around the screens.</summary>
public sealed class AccessRulesTests(AdminServer server)
{
    private const string Security = AdministrationPermissions.Security;

    /// <summary>A right the application knows and the officer below lacks.</summary>
    private const string OtherRight = AdminServer.OtherRight;

    [Fact]
    public async Task Nobody_changes_their_own_access_not_even_an_administrator()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var self = await IdAsync(AdminServer.Administrator);
        var role = await NewRoleAsync(admin, "own-access");
        await RefusedAsync(admin, "UserRole/Update", new { UserId = self, Roles = new[] { role } }, "OwnAccess");
        await RefusedAsync(admin, "UserPermission/Update", new { UserId = self, Rights = new Dictionary<string, bool> { [Security] = true } }, "OwnAccess");
        await RefusedAsync(admin, "User/Update", new { EntityId = self, Entity = new { IsActive = 0 } }, "OwnAccess");
        await RefusedAsync(admin, "User/Update", new { EntityId = self, Entity = new { Password = "Another-Pass-4821" } }, "OwnAccess");
        await DoneAsync(admin, "User/Update", new { EntityId = self, Entity = new { DisplayName = "المدير" } });
    }

    [Fact]
    public async Task An_officer_gives_no_more_than_they_have()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (officer, person) = await OfficerAsync(admin, "gives");
        using var _ = officer;
        var administrator = await RoleIdAsync(RoleKeys.Administrator);
        var strong = await NewRoleAsync(admin, "gives-strong", OtherRight);
        var empty = await NewRoleAsync(admin, "gives-empty");

        await RefusedAsync(officer, "UserRole/Update", new { UserId = person, Roles = new[] { administrator } }, "MoreThanOwn");
        await RefusedAsync(officer, "UserRole/Update", new { UserId = person, Roles = new[] { strong } }, "MoreThanOwn");
        await RefusedAsync(officer, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [OtherRight] = true } }, "MoreThanOwn");
        await RefusedAsync(officer, "RolePermission/Update", new { RoleId = empty, Rights = new[] { OtherRight } }, "MoreThanOwn");
        await RefusedAsync(officer, "RolePermission/Update", new { RoleId = strong, Rights = Array.Empty<string>() }, "MoreThanOwn");
        await RefusedAsync(officer, "Role/Delete", new { EntityId = strong }, "MoreThanOwn");
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "UserRoles" WHERE "UserId" = {person}"""));

        await DoneAsync(officer, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [Security] = true } });
        await DoneAsync(officer, "RolePermission/Update", new { RoleId = empty, Rights = new[] { Security } });
        await DoneAsync(officer, "UserRole/Update", new { UserId = person, Roles = new[] { empty } });
    }

    [Fact]
    public async Task A_role_is_given_to_several_people_or_to_none_of_them()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (officer, person) = await OfficerAsync(admin, "several");
        using var _ = officer;
        server.AddPerson("test-several-more");
        var (more, chief, role) = (await IdAsync("test-several-more"), await IdAsync(AdminServer.Administrator), await NewRoleAsync(admin, "several", Security));
        await RefusedAsync(officer, "UserRole/ChangePeople", new { RoleId = role, Add = new[] { person, more, chief } }, "MoreThanOwn");
        await RefusedAsync(admin, "UserRole/ChangePeople", new { RoleId = role, Add = new[] { person, chief } }, "OwnAccess");
        await RefusedAsync(admin, "UserRole/ChangePeople", new { RoleId = role }, "InvalidPeople");
        await RefusedAsync(admin, "UserRole/ChangePeople", new { RoleId = role, Add = new[] { person }, Remove = new[] { person } }, "InvalidPeople");
        await RefusedAsync(admin, "UserRole/ChangePeople", new { RoleId = role, Add = Enumerable.Range(1, 101) }, "InvalidPeople");
        await RefusedAsync(admin, "UserRole/ChangePeople", new { RoleId = 999_999, Add = new[] { person } }, "EntityNotFound");
        Assert.Equal((0, false), (await CountAsync(), await HasAsync(more)));

        await DoneAsync(officer, "UserRole/ChangePeople", new { RoleId = role, Add = new[] { person, more } });
        var entries = await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "RecordId" = '{person}'""");
        await DoneAsync(officer, "UserRole/ChangePeople", new { RoleId = role, Add = new[] { person } });
        Assert.Equal((2, true, entries), (await CountAsync(), await HasAsync(more), await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "RecordId" = '{person}'""")));
        await DoneAsync(officer, "UserRole/ChangePeople", new { RoleId = role, Remove = new[] { more } });
        Assert.Equal((1, false), (await CountAsync(), await HasAsync(more)));

        async Task<int> CountAsync() => (await ListAsync("Role/List", new { EqualityFilter = new { RoleId = role } }))[0].GetProperty("PeopleCount").GetInt32();
        async Task<bool> HasAsync(int userId)
        {
            var (with, without) = (await ListAsync("User/List", new { RoleId = role }), await ListAsync("User/List", new { WithoutRoleId = role }));
            Assert.NotEqual(Holds(with), Holds(without));
            return Holds(with);
            bool Holds(List<JsonElement> people) => people.Exists(one => one.GetProperty("UserId").GetInt32() == userId);
        }
        async Task<List<JsonElement>> ListAsync(string service, object request)
        {
            using var answer = await AdminServer.CallAsync(admin, "/Services/Administration/" + service, JsonSerializer.Serialize(request));
            return [.. JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement.GetProperty("Entities").EnumerateArray()];
        }
    }

    [Fact]
    public async Task An_officer_does_not_touch_somebody_with_more_rights()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (officer, person) = await OfficerAsync(admin, "touches");
        using var _ = officer;
        var chief = await IdAsync(AdminServer.Administrator);
        await RefusedAsync(officer, "User/Update", new { EntityId = chief, Entity = new { Password = "Another-Pass-4821" } }, "MoreThanOwn");
        await RefusedAsync(officer, "User/Update", new { EntityId = chief, Entity = new { IsActive = 0 } }, "MoreThanOwn");
        await RefusedAsync(officer, "User/Update", new { EntityId = chief, Entity = new { Email = "taken-over@example.com" } }, "MoreThanOwn");
        await RefusedAsync(officer, "UserRole/Update", new { UserId = chief, Roles = Array.Empty<int>() }, "MoreThanOwn");

        // The role gives a right that is refused to the person. Lifting the refusal would give it.
        var strong = await NewRoleAsync(admin, "touches-strong", OtherRight);
        await DoneAsync(admin, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool> { [OtherRight] = false } });
        await DoneAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { strong } });
        await RefusedAsync(officer, "UserPermission/Update", new { UserId = person, Rights = new Dictionary<string, bool>() }, "MoreThanOwn");
    }

    /// <summary>
    /// Two administrators remove each other. The second one starts while the first has changed the tables and not finished, so
    /// without a common lock each would still see the other. Its own database, because these must be the last two.
    /// </summary>
    [Fact]
    public async Task One_active_administrator_always_remains()
    {
        await using var alone = new AdminServer();
        await alone.InitializeAsync();
        alone.AddPerson("test-second-admin");
        var one = await alone.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");
        var two = await alone.Database.ReadAsync<int>("""SELECT "UserId" FROM "Users" WHERE "Username" = 'test-second-admin'""");
        await alone.Database.ReadAsync<int>($"""
            INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT {two}, "RoleId" FROM "Roles" WHERE "RoleKey" = '{RoleKeys.Administrator}'
            """);

        Task? second = null;
        Change(actor: one, person: two, whileOpen: () =>
        {
            second = Task.Run(() => Change(actor: two, person: one, whileOpen: () => { }));
            Assert.False(second.Wait(TimeSpan.FromSeconds(1)), "The second change did not wait for the first.");
        });
        await Assert.ThrowsAsync<ValidationError>(() => second!);
        Assert.Equal(one, await alone.Database.ReadAsync<int>($"""
            SELECT u."UserId" FROM "Users" u JOIN "UserRoles" l USING ("UserId") JOIN "Roles" r USING ("RoleId")
            WHERE u."IsActive" = 1 AND r."RoleKey" = '{RoleKeys.Administrator}'
            """));

        void Change(int actor, int person, Action whileOpen)
        {
            var rules = ActivatorUtilities.CreateInstance<AccessRules>(alone.Services, new Actor(actor));
            using var connection = alone.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();
            using var work = new UnitOfWork(connection);
            rules.ChangePerson(work, person, () =>
            {
                connection.Execute("""DELETE FROM "UserRoles" WHERE "UserId" = @person""", new { person });
                whileOpen();
            });
            work.Commit();
        }
    }

    /// <summary>Somebody whose account was switched off a moment ago still has a request on its way.</summary>
    [Fact]
    public async Task The_last_administrator_cannot_be_switched_off_by_a_switched_off_one()
    {
        await using var alone = new AdminServer();
        await alone.InitializeAsync();
        alone.AddPerson("test-off-admin");
        await alone.Database.ReadAsync<int>($"""
            INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM "Users" u, "Roles" r
            WHERE u."Username" = 'test-off-admin' AND r."RoleKey" = '{RoleKeys.Administrator}';
            UPDATE "Users" SET "IsActive" = 0 WHERE "Username" = 'test-off-admin';
            """);
        var off = await alone.Database.ReadAsync<int>("""SELECT "UserId" FROM "Users" WHERE "Username" = 'test-off-admin'""");
        var last = await alone.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");

        var rules = ActivatorUtilities.CreateInstance<AccessRules>(alone.Services, new Actor(off));
        using var connection = alone.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        var error = Assert.Throws<ValidationError>(() => rules.ChangePerson(work, last, () =>
            connection.Execute("""UPDATE "Users" SET "IsActive" = 0 WHERE "UserId" = @last""", new { last })));
        Assert.Equal("LastAdministrator", error.ErrorCode);
    }

    [Fact]
    public async Task The_administrator_role_and_roles_in_use_stay()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var administrator = await RoleIdAsync(RoleKeys.Administrator);
        await RefusedAsync(admin, "Role/Delete", new { EntityId = administrator }, "AdministratorRole");
        await RefusedAsync(admin, "RolePermission/Update", new { RoleId = administrator, Rights = Array.Empty<string>() }, "AdministratorRole");

        var person = await NewPersonAsync(admin, "test-in-use");
        var role = await NewRoleAsync(admin, "in-use");
        await DoneAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { role } });
        await RefusedAsync(admin, "Role/Delete", new { EntityId = role }, "RoleInUse");
        await DoneAsync(admin, "UserRole/Update", new { UserId = person, Roles = Array.Empty<int>() });
        await DoneAsync(admin, "Role/Delete", new { EntityId = role });
    }

    [Fact]
    public async Task New_rights_work_at_the_next_request_and_unknown_ones_are_refused()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await NewPersonAsync(admin, "test-at-once");
        await ChosenAsync(person);
        using var browser = await server.SignedInAsync("test-at-once");
        Assert.NotEqual(HttpStatusCode.OK, (await CallAsync(browser, "User/List", new { })).Status);
        var role = await NewRoleAsync(admin, "at-once", Security);
        await DoneAsync(admin, "UserRole/Update", new { UserId = person, Roles = new[] { role } });
        Assert.Equal(HttpStatusCode.OK, (await CallAsync(browser, "User/List", new { })).Status);
        await DoneAsync(admin, "RolePermission/Update", new { RoleId = role, Rights = Array.Empty<string>() });
        Assert.NotEqual(HttpStatusCode.OK, (await CallAsync(browser, "User/List", new { })).Status);
        await RefusedAsync(admin, "RolePermission/Update", new { RoleId = role, Rights = (string[])["Made:Up"] }, "UnknownRight");
        await RefusedAsync(admin, "UserRole/Update", new { UserId = person, Roles = (int[])[999_999] }, "EntityNotFound");
    }

    [Fact]
    public async Task People_are_added_changed_and_switched_off()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var person = await NewPersonAsync(admin, "test-added", "Added@Example.com");
        await ChosenAsync(person);
        using var browser = await server.SignedInAsync("test-added");

        await RefusedAsync(admin, "User/Create", new { Entity = Entity("TEST-ADDED", null) }, "UniqueViolation");
        await RefusedAsync(admin, "User/Create", new { Entity = Entity("test-same-mail", "added@example.com") }, "UniqueViolation");
        await RefusedAsync(admin, "User/Create", new { Entity = Entity("اسم", null) }, "InvalidUsername");
        await RefusedAsync(admin, "User/Create", new { Entity = new { Username = "test-weak", DisplayName = "x", Password = "short" } }, "MinPasswordLength");

        // Fields that only the server sets are not taken from a request.
        await CallAsync(admin, "User/Update", new { EntityId = person, Entity = new { DisplayName = "اسم جديد", PasswordHash = "x", Source = "x" } });
        Assert.Equal("site", await server.Database.ReadAsync<string>($"""SELECT "Source" FROM "Users" WHERE "UserId" = {person}"""));
        Assert.NotEqual("x", await server.Database.ReadAsync<string>($"""SELECT "PasswordHash" FROM "Users" WHERE "UserId" = {person}"""));

        await DoneAsync(admin, "User/Update", new { EntityId = person, Entity = new { Password = "Another-Pass-4821" } });
        Assert.Equal(HttpStatusCode.Redirect, await HomeAsync(browser));
        using var again = server.Browser();
        await ChosenAsync(person);
        (await AdminServer.SignInAsync(again, "test-added", "Another-Pass-4821")).Dispose();
        Assert.Equal(HttpStatusCode.OK, await HomeAsync(again));

        await DoneAsync(admin, "User/Update", new { EntityId = person, Entity = new { IsActive = 0 } });
        Assert.Equal(HttpStatusCode.Redirect, await HomeAsync(again));
        Assert.Equal("test-added", await server.Database.ReadAsync<string>($"""SELECT "Username" FROM "Users" WHERE "UserId" = {person}"""));
    }

    /// <summary>Somebody who may manage people and has no other right, and a person without rights.</summary>
    private async Task<(HttpClient Officer, int Person)> OfficerAsync(HttpClient admin, string name)
    {
        var officer = await NewPersonAsync(admin, $"test-officer-{name}");
        await DoneAsync(admin, "UserRole/Update", new { UserId = officer, Roles = new[] { await NewRoleAsync(admin, $"officer-{name}", Security) } });
        await ChosenAsync(officer);
        return (await server.SignedInAsync($"test-officer-{name}"), await NewPersonAsync(admin, $"test-person-{name}"));
    }

    /// <summary>As if the person had chosen their own password since. PasswordAgainTests shows what happens before that.</summary>
    private async Task ChosenAsync(int userId)
    {
        await server.Database.ReadAsync<int>($"""UPDATE "Users" SET "MustChangePassword" = false WHERE "UserId" = {userId}""");
        server.Services.GetRequiredService<ITwoLevelCache>().ExpireGroupItems(UserRow.Fields.GenerationKey);
    }

    private static object Entity(string username, string? email) => new { Username = username, DisplayName = username, Email = email, AdminServer.Password };

    private static async Task<int> NewPersonAsync(HttpClient browser, string username, string? email = null) =>
        (await DoneAsync(browser, "User/Create", new { Entity = Entity(username, email) })).GetProperty("EntityId").GetInt32();

    private static async Task<int> NewRoleAsync(HttpClient browser, string key, params string[] rights)
    {
        var id = (await DoneAsync(browser, "Role/Create", new { Entity = new { RoleKey = key, RoleName = key } })).GetProperty("EntityId").GetInt32();
        await DoneAsync(browser, "RolePermission/Update", new { RoleId = id, Rights = rights });
        return id;
    }

    private Task<int> IdAsync(string username) => server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{username}'""");

    private Task<int> RoleIdAsync(string key) => server.Database.ReadAsync<int>($"""SELECT "RoleId" FROM "Roles" WHERE "RoleKey" = '{key}'""");

    private static async Task<HttpStatusCode> HomeAsync(HttpClient browser)
    {
        using var answer = await browser.GetAsync(new Uri("/account/profile", UriKind.Relative));
        return answer.StatusCode;
    }

    private static async Task<JsonElement> DoneAsync(HttpClient browser, string service, object request)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.True(status == HttpStatusCode.OK, $"{service}: {status} {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private static async Task RefusedAsync(HttpClient browser, string service, object request, string code)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.True(status == HttpStatusCode.BadRequest && body.Contains($"\"{code}\"", StringComparison.Ordinal), $"{service}: expected {code}, got {status} {body}");
    }

    private static async Task<(HttpStatusCode Status, string Body)> CallAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Administration/" + service, JsonSerializer.Serialize(request));
        return (answer.StatusCode, await answer.Content.ReadAsStringAsync());
    }

    private sealed class Actor(int userId) : IUserAccessor
    {
        public ClaimsPrincipal User { get; } = new(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, userId.ToString(System.Globalization.CultureInfo.InvariantCulture))], "Test"));
    }
}
