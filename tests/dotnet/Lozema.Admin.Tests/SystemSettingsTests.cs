using System.Net;
using System.Text.RegularExpressions;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The settings hold for everyone, so each test has a server and a database of its own.</summary>
public sealed partial class SystemSettingsTests(AdminServer shared)
{
    [Fact]
    public async Task A_session_ends_after_the_chosen_time_without_use()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var admin = await SignedInAsync(server);
        using var unused = await SignedInAsync(server);
        await UnusedForAsync(database, 29);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/account/sessions"));
        await UnusedForAsync(database, 31);
        Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(unused, "/account/sessions"));

        using var fresh = await SignedInAsync(server);
        await SaveAsync(fresh, HttpStatusCode.OK, "120", needsSecondStep: false);
        await UnusedForAsync(database, 119);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(fresh, "/account/sessions"));
        await SaveAsync(fresh, HttpStatusCode.OK, "15", needsSecondStep: false);
        await UnusedForAsync(database, 16);
        Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(fresh, "/account/sessions"));
        Assert.Empty(server.Services.GetRequiredService<Serenity.Extensions.IAccountSessionStore>().ListActive(await database.ReadAsync<string>("""SELECT "UserId"::text FROM "Sessions" LIMIT 1""") ?? "", DateTime.UtcNow.AddDays(-1)));

        // Who changed it, with both values.
        Assert.Equal(2, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Settings.SystemSettings' AND "Changes"::text LIKE '%SessionMinutes%'"""));
    }

    [Fact]
    public async Task Asking_how_long_a_session_lasts_does_not_keep_it_and_staying_does()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var admin = await SignedInAsync(server);
        await UnusedForAsync(database, 20);
        Assert.InRange(await SecondsLeftAsync(admin), 590, 600);
        Assert.InRange(await SecondsLeftAsync(admin), 590, 600);
        using var stayed = await AdminServer.PostAsync(admin, "/account/session");
        Assert.Equal(HttpStatusCode.OK, stayed.StatusCode);
        Assert.InRange(await SecondsLeftAsync(admin), 1790, 1800);

        // However busy it was, twelve hours are the most.
        await database.ReadAsync<int>("""UPDATE "Sessions" SET "CreatedDate" = now() - interval '11 hours 59 minutes' """);
        Assert.InRange(await SecondsLeftAsync(admin), 50, 60);

        await UnusedForAsync(database, 31);
        Assert.Equal(0, await SecondsLeftAsync(admin));
        using var tooLate = await AdminServer.PostAsync(admin, "/account/session");
        Assert.NotEqual(HttpStatusCode.OK, tooLate.StatusCode);
        using var stranger = server.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        Assert.Equal(0, await SecondsLeftAsync(stranger));
    }

    [Fact]
    public async Task The_second_step_is_asked_of_everyone_and_cannot_be_turned_off()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var admin = await SignedInAsync(server);
        await SaveAsync(admin, HttpStatusCode.BadRequest, "30", needsSecondStep: true, "wrong");
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/people"));
        await SaveAsync(admin, HttpStatusCode.OK, "30", needsSecondStep: true);

        // The page to set it up opens and nothing else does, services included.
        using var closed = await admin.GetAsync(new Uri("/people", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.EndsWith("/account/second-factor", closed.Headers.Location!.OriginalString, StringComparison.Ordinal);
        using var refused = await AdminServer.CallAsync(admin, "/Services/Administration/User/List");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/account/second-factor"));

        var recovery = await SetUpAsync(admin);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/people"));
        using var off = await AdminServer.PostAsync(admin, "/account/second-factor/off", ("password", AdminServer.Password), ("code", recovery));
        Assert.Equal(HttpStatusCode.BadRequest, off.StatusCode);
        Assert.Equal(1, await database.ReadAsync<long>("""SELECT count(*) FROM "SecondFactors" """));
    }

    /// <summary>On a real installation this is how it is without any setting. AdminServer turns it off for the other tests.</summary>
    [Fact]
    public async Task Administrators_need_the_second_step_from_the_start_and_nobody_else_does()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database, new Dictionary<string, string?> { ["SecondStep:RequiredForAdministrators"] = null });
        Assert.False(server.Services.GetRequiredService<SystemSettings>().Read().NeedsSecondStep);
        using var admin = await SignedInAsync(server);
        using var closed = await admin.GetAsync(new Uri("/people", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.EndsWith("/account/second-factor", closed.Headers.Location!.OriginalString, StringComparison.Ordinal);
        using var refused = await AdminServer.CallAsync(admin, "/Services/Administration/User/List");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);

        await SetUpAsync(admin);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/people"));

        // Somebody without the role works with a password alone, and has to set it up the moment they become an administrator.
        await database.ReadAsync<int>($"""
            INSERT INTO "Users" ("Username", "NormalizedUsername", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "IsActive", "InsertDate", "InsertUserId")
            SELECT 'test-plain', 'TEST-PLAIN', 'plain', "Source", "PasswordHash", "PasswordSalt", 1, now(), 0 FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'
            """);
        using var plain = await SignedInAsync(server, "test-plain");
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(plain, "/account/sessions"));
        await database.ReadAsync<int>("""INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM "Users" u, "Roles" r WHERE u."Username" = 'test-plain' AND r."RoleKey" = 'administrator'""");
        Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(plain, "/people"));
    }

    [Fact]
    public async Task An_administrator_cannot_turn_the_second_step_off()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database, new Dictionary<string, string?> { ["SecondStep:RequiredForAdministrators"] = "true" });
        using var admin = await SignedInAsync(server);
        var recovery = await SetUpAsync(admin);
        using var off = await AdminServer.PostAsync(admin, "/account/second-factor/off", ("password", AdminServer.Password), ("code", recovery));
        Assert.Equal(HttpStatusCode.BadRequest, off.StatusCode);
        Assert.Equal(1, await database.ReadAsync<long>("""SELECT count(*) FROM "SecondFactors" """));
    }

    /// <summary>Returns one of the codes for a lost phone.</summary>
    private static async Task<string> SetUpAsync(HttpClient browser)
    {
        using var begun = await AdminServer.PostAsync(browser, "/account/second-factor/begin", ("password", AdminServer.Password));
        var secret = SecondFactorTests.FromBase32(Key().Match(await begun.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Groups[1].Value);
        using var confirmed = await AdminServer.PostAsync(browser, "/account/second-factor/confirm", ("code", TimeCode.At(secret, TimeCode.StepAt(DateTimeOffset.UtcNow))));
        Assert.Equal(HttpStatusCode.OK, confirmed.StatusCode);
        return Recovery().Match(await confirmed.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Value;
    }

    [Fact]
    public async Task Only_those_with_the_right_change_them_and_only_to_a_known_length()
    {
        using var stranger = await shared.SignedInAsync(AdminServer.WithoutRights);
        Assert.NotEqual(HttpStatusCode.OK, await StatusAsync(stranger, "/settings"));
        await SaveAsync(stranger, null, "120", needsSecondStep: false);
        using var admin = await shared.SignedInAsync(AdminServer.Administrator);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, "/settings"));
        await SaveAsync(admin, HttpStatusCode.BadRequest, "100000", needsSecondStep: false);
        var stored = shared.Services.GetRequiredService<SystemSettings>().Read();
        Assert.Equal((30, false), (stored.SessionMinutes, stored.NeedsSecondStep));
    }

    [Fact]
    public async Task Settings_find_the_one_company_that_the_migration_made()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<CompanyRow>();
        Assert.Equal(CompanyRow.FirstId, Assert.Single(connection.List<CompanyRow>()).CompanyId);
    }

    [Fact]
    public async Task The_details_of_the_company_are_saved_with_an_entry_and_letters_name_them()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var server = Start(database);
        using var browser = await SignedInAsync(server);
        async Task<HttpStatusCode> SaveAsync(string arabic, string english, string email)
        {
            using var answer = await AdminServer.PostAsync(browser, "/settings/company", ("ArabicName", arabic), ("EnglishName", english), ("ContactEmail", email));
            return answer.StatusCode;
        }

        Assert.Equal(HttpStatusCode.BadRequest, await SaveAsync(" ", "Example", ""));
        Assert.Equal(HttpStatusCode.BadRequest, await SaveAsync("شركة المثال", "Example", "not an address"));
        Assert.Equal(HttpStatusCode.BadRequest, await SaveAsync(new string('ش', 201), "Example", ""));
        Assert.Equal("منشأتي", await database.ReadAsync<string>("""SELECT "ArabicName" FROM "Companies" """));

        Assert.Equal(HttpStatusCode.OK, await SaveAsync("شركة المثال", "Example <Trading>", "info@example.com"));
        Assert.Equal(1L, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Settings.Company' AND "Changes"::text LIKE '%info@example.com%'"""));
        var page = await browser.GetStringAsync(new Uri("/settings/company", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Contains("Example &lt;Trading&gt;", page, StringComparison.Ordinal);

        Assert.Null(server.Services.GetRequiredService<MailSettings>().Server());
        await database.ReadAsync<int>("""UPDATE "MailSettings" SET "IsOn" = true, "Host" = 'mail.example.com', "FromAddress" = 'app@example.com'""");
        Assert.Equal("info@example.com", server.Services.GetRequiredService<MailSettings>().Server()!.ReplyTo);
        // What the pages call the default is what a new installation has.
        Assert.Equal((SystemSettingsRow.DefaultMinutes, MailSettingsRow.DefaultPort),
            (await database.ReadAsync<int>("""SELECT "SessionMinutes" FROM "SystemSettings" """), await database.ReadAsync<int>("""SELECT "Port" FROM "MailSettings" """)));

        Assert.Equal(HttpStatusCode.OK, await SaveAsync("شركة المثال", "", ""));
        Assert.Null(server.Services.GetRequiredService<MailSettings>().Server()!.ReplyTo);
    }

    private static WebApplicationFactory<Program> Start(TestDatabase database, IReadOnlyDictionary<string, string?>? more = null)
    {
        var server = AdminServer.For(database.ConnectionString, migrate: true, more);
        server.Services.GetRequiredService<FirstAdministrator>().Create(AdminServer.Administrator, AdminServer.Password);
        return server;
    }

    private static async Task<HttpClient> SignedInAsync(WebApplicationFactory<Program> server, string username = AdminServer.Administrator)
    {
        var browser = server.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        browser.DefaultRequestHeaders.Add("Accept", "text/html");
        using var answer = await AdminServer.SignInAsync(browser, username, AdminServer.Password);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        return browser;
    }

    private static Task<int> UnusedForAsync(TestDatabase database, int minutes) => database.ReadAsync<int>(
        $"""UPDATE "Sessions" SET "LastSeenDate" = now() - interval '{minutes} minutes' """);

    private static async Task<int> SecondsLeftAsync(HttpClient browser)
    {
        using var answer = System.Text.Json.JsonDocument.Parse(await browser.GetStringAsync(new Uri("/account/session", UriKind.Relative), TestContext.Current.CancellationToken));
        return answer.RootElement.GetProperty("secondsLeft").GetInt32();
    }

    private static async Task<HttpStatusCode> StatusAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
        return answer.StatusCode;
    }

    private static async Task SaveAsync(HttpClient browser, HttpStatusCode? expected, string minutes, bool needsSecondStep, string? password = null)
    {
        using var answer = await AdminServer.PostAsync(browser, "/settings",
            ("sessionMinutes", minutes), ("needsSecondStep", needsSecondStep ? "true" : "false"),
            ("shippingRefund", "unshipped"), ("refundsDamaged", "true"), ("refundNeedsSecond", "true"), ("current", password ?? AdminServer.Password));
        if (expected is not null)
            Assert.Equal(expected, answer.StatusCode);
        else
            Assert.NotEqual(HttpStatusCode.OK, answer.StatusCode);
    }

    [GeneratedRegex("secret=([A-Z2-7]+)")]
    private static partial Regex Key();

    [GeneratedRegex("[a-z2-9]{4}(-[a-z2-9]{4}){5}")]
    private static partial Regex Recovery();
}
