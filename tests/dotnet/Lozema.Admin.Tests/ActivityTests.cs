using System.Net;
using System.Text.Json;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-05.4: the sign-ins, sessions and changes of one person.</summary>
public sealed class ActivityTests(AdminServer server)
{
    private const string Sessions = "/Services/Administration/PersonSession/";

    [Fact]
    public async Task An_administrator_sees_the_sessions_of_a_person_and_ends_one_or_all()
    {
        var id = await AddAsync("activity-person");
        using var administrator = await AdministratorAsync("activity-chief");
        using var phone = await server.SignedInAsync("activity-person");
        using var laptop = await server.SignedInAsync("activity-person");
        using var tablet = await server.SignedInAsync("activity-person");

        var open = await ListAsync(administrator, id);
        Assert.Equal(3, open.Count);
        Assert.All(open, session => Assert.True(session.GetProperty("IsOpen").GetBoolean()));
        var ids = await server.Database.ReadAsync<string>($"""SELECT "SessionId" FROM "Sessions" WHERE "UserId" = {id} ORDER BY "CreatedDate" LIMIT 1""");
        Assert.DoesNotContain(ids!, JsonSerializer.Serialize(open), StringComparison.Ordinal);

        // The newest comes first, so the last one is the phone.
        await DoneAsync(administrator, "End", new { UserId = id, Key = open[^1].GetProperty("Key").GetString() });
        Assert.Equal(HttpStatusCode.Redirect, await HomeAsync(phone));
        Assert.Equal(HttpStatusCode.OK, await HomeAsync(laptop));

        await DoneAsync(administrator, "End", new { UserId = id });
        Assert.Equal(HttpStatusCode.Redirect, await HomeAsync(laptop));
        Assert.Equal(HttpStatusCode.Redirect, await HomeAsync(tablet));
        var ended = await ListAsync(administrator, id);
        Assert.All(ended, session => Assert.Equal("RevokedByAdmin", session.GetProperty("EndReason").GetString()));
        Assert.Equal(2, await EntriesAsync(id));

        // Nothing is open any more, so nothing happens and nothing is written.
        await DoneAsync(administrator, "End", new { UserId = id });
        Assert.Equal(2, await EntriesAsync(id));
    }

    [Fact]
    public async Task Nobody_ends_the_sessions_of_a_person_with_more_rights_or_a_session_under_another_name()
    {
        var chief = await AddAsync("activity-more", administrator: true);
        var other = await AddAsync("activity-other");
        using var chiefs = await server.SignedInAsync("activity-more");
        using var helper = await server.WithRightsAsync("activity-helper", "Administration:Security");

        using var refused = await AdminServer.CallAsync(helper, Sessions + "End", JsonSerializer.Serialize(new { UserId = chief }));
        Assert.Contains("MoreThanOwn", await refused.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);

        var key = (await ListAsync(helper, chief))[0].GetProperty("Key").GetString();
        await DoneAsync(helper, "End", new { UserId = other, Key = key });
        Assert.Equal(HttpStatusCode.OK, await HomeAsync(chiefs));
    }

    [Fact]
    public async Task The_page_opens_with_the_right_and_shows_changes_only_to_who_may_read_the_audit_log()
    {
        var id = await AddAsync("activity-page");
        var path = $"/people/{id}/activity";
        using var none = await server.WithRightsAsync("activity-none", "Audit:Read");
        Assert.NotEqual(HttpStatusCode.OK, (await GetAsync(none, path)).Status);

        using var security = await server.WithRightsAsync("activity-security", "Administration:Security");
        var (status, page) = await GetAsync(security, path);
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.DoesNotContain("PermissionChange", page, StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(security, "/people/2000000000/activity")).Status);

        using var both = await server.WithRightsAsync("activity-both", "Administration:Security", "Audit:Read");
        Assert.Contains("PermissionChange", (await GetAsync(both, path)).Page, StringComparison.Ordinal);
    }

    private async Task<int> AddAsync(string username, bool administrator = false)
    {
        server.AddPerson(username);
        if (administrator)
            await server.Database.ReadAsync<int>($"""
                INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM "Users" u, "Roles" r
                WHERE u."Username" = '{username}' AND r."RoleKey" = 'administrator'
                """);
        return await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{username}'""");
    }

    private async Task<HttpClient> AdministratorAsync(string username)
    {
        await AddAsync(username, administrator: true);
        return await server.SignedInAsync(username);
    }

    private Task<long> EntriesAsync(int id) => server.Database.ReadAsync<long>($"""
        SELECT count(*) FROM "AuditEntries" WHERE "Action" = 'SessionsRevoked' AND "RecordType" = 'Administration.User' AND "RecordId" = '{id}'
        """);

    private static async Task<IReadOnlyList<JsonElement>> ListAsync(HttpClient browser, int id)
    {
        using var answer = await AdminServer.CallAsync(browser, Sessions + "List", JsonSerializer.Serialize(new { UserId = id, Take = 50 }));
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        using var body = JsonDocument.Parse(await answer.Content.ReadAsStringAsync());
        return [.. body.RootElement.GetProperty("Entities").EnumerateArray().Select(one => one.Clone())];
    }

    private static async Task DoneAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, Sessions + action, JsonSerializer.Serialize(request));
        Assert.True(answer.StatusCode == HttpStatusCode.OK, await answer.Content.ReadAsStringAsync());
    }

    private static async Task<HttpStatusCode> HomeAsync(HttpClient browser) => (await GetAsync(browser, "/account/profile")).Status;

    private static async Task<(HttpStatusCode Status, string Page)> GetAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative));
        return (answer.StatusCode, await answer.Content.ReadAsStringAsync());
    }
}
