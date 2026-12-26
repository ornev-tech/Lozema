using System.Net;
using System.Text.Json;
using Lozema.Admin.Notices;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>IM-03.3: the notices behind the bell.</summary>
public sealed class NoticeTests(AdminServer server)
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_change_of_roles_tells_the_person_once_and_reading_it_lowers_the_number()
    {
        var id = await AddAsync("notice-person");
        using var person = await server.SignedInAsync("notice-person");
        using var administrator = await AdministratorAsync("notice-chief");
        Assert.Equal(0, await UnreadAsync(person));

        var role = await server.Database.ReadAsync<int>("""INSERT INTO "Roles" ("RoleKey", "RoleName", "InsertDate", "InsertUserId") VALUES ('notice-role', 'Notice', now(), 1) RETURNING "RoleId" """);
        await DoneAsync(administrator, "Administration/UserRole/Update", new { UserId = id, Roles = new[] { role } });
        // The same roles again change nothing.
        await DoneAsync(administrator, "Administration/UserRole/Update", new { UserId = id, Roles = new[] { role } });
        // Another change before the first notice was read does not add a second one.
        await DoneAsync(administrator, "Administration/UserRole/Update", new { UserId = id, Roles = Array.Empty<int>() });
        Assert.Equal(1, await UnreadAsync(person));
        Assert.Contains("notice-chief", await LatestAsync(person), StringComparison.Ordinal);

        // Nobody reads or marks the notices of somebody else.
        var notice = await server.Database.ReadAsync<long>($"""SELECT "NoticeId" FROM "Notices" WHERE "UserId" = {id}""");
        await DoneAsync(administrator, "Notices/Notice/Read", new { NoticeId = notice });
        await DoneAsync(administrator, "Notices/Notice/Read", new { });
        Assert.Equal(1, await UnreadAsync(person));

        await DoneAsync(person, "Notices/Notice/Read", new { NoticeId = notice });
        Assert.Equal(0, await UnreadAsync(person));
        Assert.Contains($"data-lz-notice=\"{notice}\"", await LatestAsync(person), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Only_people_with_the_right_are_told_and_a_lost_right_hides_the_notice()
    {
        using var plain = await server.WithRightsAsync("notice-plain", "Audit:Read");
        using var settings = await server.WithRightsAsync("notice-settings", "Settings:System");
        var refusedId = await AddAsync("notice-refused");
        await server.Database.ReadAsync<int>($"""INSERT INTO "UserPermissions" ("UserId", "PermissionKey", "Granted") VALUES ({refusedId}, 'Settings:System', false)""");
        Tell((store, connection) => store.TellEveryoneWith(connection, NoticeKinds.MailFailed, null, "/settings/mail", "<b>somebody</b>@example.com"));

        var list = await LatestAsync(settings);
        Assert.Contains("&lt;b&gt;somebody", list, StringComparison.Ordinal);
        Assert.Contains("href=\"/settings/mail\"", list, StringComparison.Ordinal);
        Assert.DoesNotContain("somebody", await LatestAsync(plain), StringComparison.Ordinal);
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Notices" WHERE "UserId" = {refusedId}"""));

        // A notice that was stored while the person had the right.
        var plainId = await IdAsync("notice-plain");
        await server.Database.ReadAsync<int>($"""INSERT INTO "Notices" ("UserId", "Kind", "Values") VALUES ({plainId}, 'MailFailed', '["hidden@example.com"]')""");
        Assert.Equal(0, await UnreadAsync(plain));
        Assert.DoesNotContain("hidden", await LatestAsync(plain), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_person_chooses_what_to_get_and_the_page_shows_all_of_them()
    {
        var id = await AddAsync("notice-chooser");
        using var person = await server.SignedInAsync("notice-chooser");
        using var saved = await AdminServer.PostAsync(person, "/account/notices/choices", ("inApp", NoticeKinds.SessionsEnded), ("byEmail", NoticeKinds.MailFailed));
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        // Only the kinds that this person can get are stored.
        Assert.Equal(2L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "NoticeChoices" WHERE "UserId" = {id}"""));

        Tell((store, connection) =>
        {
            store.Tell(connection, NoticeKinds.AccessChanged, id, null, "Unwanted");
            for (var i = 1; i <= 35; i++)
                store.Tell(connection, NoticeKinds.SessionsEnded, id, null, $"Person{i}.");
        });
        var page = await TextAsync(person, "/account/notices");
        Assert.Contains("Person35.", page, StringComparison.Ordinal);
        Assert.DoesNotContain("Person5.", page, StringComparison.Ordinal);
        Assert.DoesNotContain("Unwanted", page, StringComparison.Ordinal);
        var last = await server.Database.ReadAsync<long>($"""SELECT "NoticeId" FROM "Notices" WHERE "UserId" = {id} AND "Values"::text LIKE '%Person6.%'""");
        Assert.Contains("Person5.", await TextAsync(person, $"/account/notices?before={last}"), StringComparison.Ordinal);

        using var read = await AdminServer.PostAsync(person, "/account/notices/read");
        Assert.Equal(HttpStatusCode.Redirect, read.StatusCode);
        Assert.Equal(0, await UnreadAsync(person));
    }

    [Fact]
    public async Task A_notice_of_a_change_that_is_undone_does_not_stay()
    {
        var id = await AddAsync("notice-undone");
        using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default"))
        using (new UnitOfWork(connection))
            server.Services.GetRequiredService<NoticeStore>().Tell(connection, NoticeKinds.AccessChanged, id, null, "Nobody");
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Notices" WHERE "UserId" = {id}"""));
    }

    private void Tell(Action<NoticeStore, System.Data.IDbConnection> tell)
    {
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        tell(server.Services.GetRequiredService<NoticeStore>(), connection);
    }

    private async Task<int> AddAsync(string username)
    {
        server.AddPerson(username);
        return await IdAsync(username);
    }

    private Task<int> IdAsync(string username) => server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{username}'""");

    private async Task<HttpClient> AdministratorAsync(string username)
    {
        var id = await AddAsync(username);
        await server.Database.ReadAsync<int>($"""INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT {id}, "RoleId" FROM "Roles" WHERE "RoleKey" = 'administrator'""");
        return await server.SignedInAsync(username);
    }

    private static async Task<int> UnreadAsync(HttpClient browser)
    {
        using var answer = await browser.GetAsync(new Uri("/account/notices/latest", UriKind.Relative), Cancel);
        return int.Parse(Assert.Single(answer.Headers.GetValues("X-Unread")), System.Globalization.CultureInfo.InvariantCulture);
    }

    private static Task<string> LatestAsync(HttpClient browser) => TextAsync(browser, "/account/notices/latest");

    private static Task<string> TextAsync(HttpClient browser, string path) => browser.GetStringAsync(new Uri(path, UriKind.Relative), Cancel);

    private static async Task DoneAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/" + service, JsonSerializer.Serialize(request));
        Assert.True(answer.StatusCode == HttpStatusCode.OK, await answer.Content.ReadAsStringAsync(Cancel));
    }
}
