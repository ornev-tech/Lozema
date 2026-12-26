using System.Net;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>SEC-15: the password again before a change of access. And a password that an administrator set is only good for choosing another.</summary>
public sealed class PasswordAgainTests(AdminServer server)
{
    private const string OwnPassword = "My-Own-Pass-5937";
    private const string Users = "/Services/Administration/User/";
    private const string Roles = "/Services/Administration/Role/";

    /// <summary>A new service that changes something is part of this test without anyone adding it.</summary>
    [Fact]
    public void Every_service_that_changes_access_asks_for_a_recent_password()
    {
        var actions = server.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .Select(e => e.Metadata.GetMetadata<ControllerActionDescriptor>()).OfType<ControllerActionDescriptor>()
            .Where(a => a.ControllerTypeInfo.IsAssignableTo(typeof(ServiceEndpoint)) && a.ControllerTypeInfo.Namespace == "Lozema.Admin.Administration"
                && a.MethodInfo.DeclaringType != typeof(ServiceEndpoint) && a.ActionName is not ("List" or "Retrieve") && a.ControllerTypeInfo.AsType() != typeof(PasswordAgainEndpoint)).ToList();
        Assert.Contains(actions, a => a.ActionName == "Update");
        Assert.All(actions, a => Assert.True(a.MethodInfo.IsDefined(typeof(RequiresRecentPasswordAttribute), false), a.DisplayName));
    }

    [Fact]
    public async Task An_old_session_reads_but_changes_nothing_until_the_password_is_given_again()
    {
        server.AddPerson("test-old-session");
        await MakeAdministratorAsync("test-old-session");
        using var browser = await server.SignedInAsync("test-old-session");
        using var elsewhere = await server.SignedInAsync("test-old-session");
        await server.Database.ReadAsync<int>("""
            UPDATE "Sessions" SET "CreatedDate" = now() - interval '16 minutes'
            WHERE "UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = 'test-old-session')
            """);

        Assert.Equal(HttpStatusCode.OK, (await CallAsync(browser, Users + "List", new { })).Status);
        await RefusedAsync(browser, "again-one");

        using var wrong = await AdminServer.PostAsync(browser, "/account/confirm-password", ("password", "wrong"), ("returnUrl", "/"));
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        await RefusedAsync(browser, "again-one");

        using var right = await AdminServer.PostAsync(browser, "/account/confirm-password", ("password", AdminServer.Password), ("returnUrl", "/account/sessions"));
        Assert.Equal("/account/sessions", right.Headers.Location?.OriginalString);
        Assert.Equal(HttpStatusCode.OK, (await CreateRoleAsync(browser, "again-one")).Status);

        // It counts for the session that gave it, not for the person everywhere, and not for long.
        await RefusedAsync(elsewhere, "again-two");
        await server.Database.ReadAsync<int>("""UPDATE "Sessions" SET "ConfirmedDate" = now() - interval '16 minutes' WHERE "ConfirmedDate" IS NOT NULL""");
        await RefusedAsync(browser, "again-two");
    }

    [Fact]
    public async Task A_page_can_give_the_password_again_without_leaving()
    {
        server.AddPerson("test-again-in-page");
        await MakeAdministratorAsync("test-again-in-page");
        using var browser = await server.SignedInAsync("test-again-in-page");
        await server.Database.ReadAsync<int>("""
            UPDATE "Sessions" SET "CreatedDate" = now() - interval '16 minutes'
            WHERE "UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = 'test-again-in-page')
            """);
        const string Confirm = "/Services/Administration/PasswordAgain/Confirm";
        foreach (var password in new[] { "wrong", "", null })
        {
            var (status, body) = await CallAsync(browser, Confirm, new { Password = password });
            Assert.True(status == HttpStatusCode.BadRequest && body.Contains("WrongPassword", StringComparison.Ordinal), body);
        }
        await RefusedAsync(browser, "again-in-page");
        Assert.Equal(HttpStatusCode.OK, (await CallAsync(browser, Confirm, new { AdminServer.Password })).Status);
        Assert.Equal(HttpStatusCode.OK, (await CreateRoleAsync(browser, "again-in-page")).Status);
    }

    [Fact]
    public async Task The_pages_and_the_list_of_people()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        foreach (var address in new[] { "/people", "/roles" })
        {
            using var refused = await stranger.GetAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
            Assert.Contains("\"Orders:View\"", await admin.GetStringAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
        }

        server.AddPerson("test-listed");
        var ids = new List<int>();
        foreach (var name in new[] { "listed-b", "listed-a" })
            ids.Add(JsonDocument.Parse((await CreateRoleAsync(admin, name)).Body).RootElement.GetProperty("EntityId").GetInt32());
        var userId = await server.Database.ReadAsync<int>("""SELECT "UserId" FROM "Users" WHERE "Username" = 'test-listed'""");
        Assert.Equal(HttpStatusCode.OK, (await CallAsync(admin, "/Services/Administration/UserRole/Update", new { UserId = userId, Roles = ids })).Status);
        using var person = await server.SignedInAsync("test-listed");

        var listed = Assert.Single(JsonDocument.Parse((await CallAsync(admin, Users + "List", new { RoleId = ids[0] })).Body).RootElement.GetProperty("Entities").EnumerateArray());
        Assert.Equal("test-listed", listed.GetProperty("Username").GetString());
        Assert.Equal(2, listed.GetProperty("RoleNames").GetString()!.Split('\n').Length);
        Assert.False(listed.GetProperty("HasSecondFactor").GetBoolean());
        Assert.InRange(listed.GetProperty("LastSignIn").GetDateTime(), DateTime.UtcNow.AddMinutes(-5), DateTime.UtcNow.AddMinutes(1));
    }

    [Fact]
    public async Task Confirming_never_leads_to_another_site()
    {
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        using var answer = await AdminServer.PostAsync(browser, "/account/confirm-password", ("password", AdminServer.Password), ("returnUrl", "https://example.com/"));
        Assert.Equal("/", answer.Headers.Location?.OriginalString);
    }

    [Fact]
    public async Task A_password_set_by_an_administrator_only_opens_the_page_to_choose_another()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        // The administrator cannot spare the person the change either.
        var (status, body) = await CallAsync(admin, Users + "Create",
            new { Entity = new { Username = "test-given", DisplayName = "x", AdminServer.Password, MustChangePassword = false } });
        Assert.True(status == HttpStatusCode.BadRequest && body.Contains("ReadOnly", StringComparison.Ordinal), body);
        (status, body) = await CallAsync(admin, Users + "Create", new { Entity = new { Username = "test-given", DisplayName = "x", AdminServer.Password } });
        Assert.True(status == HttpStatusCode.OK, body);
        await MakeAdministratorAsync("test-given");

        using var browser = await server.SignedInAsync("test-given");
        await LedToPasswordPageAsync(browser, "/");
        await LedToPasswordPageAsync(browser, "/account/sessions");
        var refused = await CallAsync(browser, Users + "List", new { });
        Assert.Equal(HttpStatusCode.BadRequest, refused.Status);
        Assert.Contains("AccountSetupRequired", refused.Body, StringComparison.Ordinal);
        using var language = await AdminServer.PostAsync(browser, "/account/language", ("language", "ar"), ("returnUrl", "/account/password"));
        Assert.Equal(HttpStatusCode.Redirect, language.StatusCode);

        // The page says why, and does not take the same password again.
        using var same = await ChooseAsync(browser, AdminServer.Password, AdminServer.Password);
        Assert.Equal(HttpStatusCode.BadRequest, same.StatusCode);
        Assert.Contains("اختر كلمة مرور خاصة بك", WebUtility.HtmlDecode(await same.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)), StringComparison.Ordinal);
        await LedToPasswordPageAsync(browser, "/");

        using var chosen = await ChooseAsync(browser, AdminServer.Password, OwnPassword);
        Assert.Equal(HttpStatusCode.OK, chosen.StatusCode);
        using var home = await browser.GetAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, home.StatusCode);

        // Set again by the administrator: it starts over.
        var person = await server.Database.ReadAsync<int>("""SELECT "UserId" FROM "Users" WHERE "Username" = 'test-given'""");
        Assert.Equal(HttpStatusCode.OK, (await CallAsync(admin, Users + "Update", new { EntityId = person, Entity = new { AdminServer.Password } })).Status);
        using var again = await server.SignedInAsync("test-given");
        await LedToPasswordPageAsync(again, "/");
    }

    private Task<int> MakeAdministratorAsync(string username) => server.Database.ReadAsync<int>($"""
        INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM "Users" u, "Roles" r
        WHERE u."Username" = '{username}' AND r."RoleKey" = 'administrator'
        """);

    private static async Task LedToPasswordPageAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative));
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        Assert.Equal("/account/password", answer.Headers.Location!.OriginalString);
    }

    private static Task<HttpResponseMessage> ChooseAsync(HttpClient browser, string current, string wanted) =>
        AdminServer.PostAsync(browser, "/account/password", ("current", current), ("wanted", wanted), ("repeated", wanted));

    private static async Task RefusedAsync(HttpClient browser, string key)
    {
        var (status, body) = await CreateRoleAsync(browser, key);
        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Contains("RequiresElevation", body, StringComparison.Ordinal);
    }

    private static Task<(HttpStatusCode Status, string Body)> CreateRoleAsync(HttpClient browser, string key) =>
        CallAsync(browser, Roles + "Create", new { Entity = new { RoleKey = key, RoleName = key } });

    private static async Task<(HttpStatusCode Status, string Body)> CallAsync(HttpClient browser, string path, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, path, JsonSerializer.Serialize(request));
        return (answer.StatusCode, await answer.Content.ReadAsStringAsync());
    }
}
