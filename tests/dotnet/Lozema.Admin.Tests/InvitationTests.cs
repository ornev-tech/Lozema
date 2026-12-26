using System.Net;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using MimeKit;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-05.4: send, accept, expire, resend and withdraw an invitation, and the letters that carry it.</summary>
public sealed class InvitationTests(AdminServer server)
{
    private const string Service = "/Services/Administration/Invitation/";
    private const string Password = "Of-My-Own-4821";

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task An_invited_person_makes_the_account_once_and_gets_the_roles()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var role = await RoleAsync("invited-editor", ["Products:View"]);
        var (id, link) = await CreateAsync(admin, "noura@example.com", role);

        // Only the hash is stored, and nothing readable of the link is anywhere.
        var token = link.Split("token=")[1];
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Invitations" WHERE "TokenHash" = '{token}'"""));
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "MailMessages" WHERE "ProtectedContent" LIKE '%{token}%'"""));
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "Changes"::text LIKE '%{token}%'"""));

        using var visitor = server.Browser();
        var page = WebUtility.HtmlDecode(await visitor.GetStringAsync(new Uri(link), Cancel));
        Assert.Contains("noura@example.com", page, StringComparison.Ordinal);

        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, token, "1noura", Password));
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, token, "noura", "short"));
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, token, "noura", Password, "Another-One-4821"));
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, token, AdminServer.Administrator, Password));
        Assert.Equal(HttpStatusCode.Redirect, await AcceptAsync(visitor, token, "noura", Password));

        // Signed in, with the rights of the role and no others, and nobody asks for another password.
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(visitor, "/products"));
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(visitor, "/people"));
        Assert.Equal("noura@example.com", await server.Database.ReadAsync<string>("""SELECT "Email" FROM "Users" WHERE "Username" = 'noura'"""));

        using var second = server.Browser();
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(second, "/account/invitation?token=" + token));
        Assert.Equal(HttpStatusCode.NotFound, await AcceptAsync(second, token, "noura2", Password));
        Assert.Equal("accepted", await StateAsync(admin, id));
        // The account and the invitation have their entries, with the role that was given.
        Assert.Equal(1L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Administration.User' AND "RecordName" = 'noura' AND "Changes"::text LIKE '%invited-editor%'"""));
        Assert.Equal(2L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Administration.Invitation' AND "RecordId" = '{id}'"""));
    }

    [Fact]
    public async Task Two_requests_with_one_link_make_one_account()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (_, link) = await CreateAsync(admin, "twice@example.com");
        var token = link.Split("token=")[1];
        var service = server.Services.GetRequiredService<InvitationService>();
        var results = await Task.WhenAll(Enumerable.Range(1, 6).Select(i => Task.Run(() => service.Accept(token, "Twice", $"twice{i}", Password, Password, "ar"), Cancel)));
        Assert.Single(results, result => result.Problem is null);
        Assert.Equal(1L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Users" WHERE "Username" LIKE 'twice%'"""));
    }

    [Fact]
    public async Task An_expired_a_replaced_and_a_withdrawn_link_open_nothing()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (id, first) = await CreateAsync(admin, "late@example.com");
        using var visitor = server.Browser();
        await server.Database.ReadAsync<int>($"""UPDATE "Invitations" SET "ExpiresDate" = now() - interval '1 minute' WHERE "InvitationId" = {id}""");
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(visitor, new Uri(first).PathAndQuery));
        Assert.Equal("expired", await StateAsync(admin, id));
        // The address is still taken by the open invitation, which is sent again instead.
        Assert.Contains("InvitedAlready", await RefusedAsync(admin, "Create", new { Email = "LATE@example.com", DisplayName = "Late" }), StringComparison.Ordinal);

        var second = await LinkAsync(admin, "Resend", new { InvitationId = id });
        Assert.NotEqual(first, second);
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(visitor, new Uri(first).PathAndQuery));
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(visitor, new Uri(second).PathAndQuery));
        Assert.Equal("pending", await StateAsync(admin, id));
        // One letter waits, the one before it was taken back.
        Assert.Equal(1L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "MailMessages" WHERE "RecordId" = {id} AND "CancelledDate" IS NULL"""));

        using var withdrawn = await AdminServer.CallAsync(admin, Service + "Withdraw", JsonSerializer.Serialize(new { InvitationId = id }));
        Assert.Equal(HttpStatusCode.OK, withdrawn.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(visitor, new Uri(second).PathAndQuery));
        Assert.Contains("NotOpen", await RefusedAsync(admin, "Resend", new { InvitationId = id }), StringComparison.Ordinal);
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "MailMessages" WHERE "RecordId" = {id} AND ("CancelledDate" IS NULL OR "ProtectedContent" IS NOT NULL)"""));
        await CreateAsync(admin, "late@example.com");
    }

    /// <summary>SEC-07, also when the rights change between the invitation and its acceptance.</summary>
    [Fact]
    public async Task Nobody_gives_more_rights_than_they_have_through_an_invitation()
    {
        using var helper = await server.WithRightsAsync("test-inviter", AdministrationPermissions.Security);
        var strong = await RoleAsync("invited-strong", [AdminServer.OtherRight]);
        var plain = await RoleAsync("invited-plain", []);
        var administrator = await server.Database.ReadAsync<int>("""SELECT "RoleId" FROM "Roles" WHERE "RoleKey" = 'administrator'""");
        foreach (var role in new[] { strong, administrator })
            Assert.Contains("MoreThanOwn", await RefusedAsync(helper, "Create", new { Email = "climb@example.com", DisplayName = "Climb", Roles = new[] { role } }), StringComparison.Ordinal);

        // The role grows after the invitation, and then the inviter is switched off.
        var (grownId, grown) = await CreateAsync(helper, "grown@example.com", plain);
        var (_, off) = await CreateAsync(helper, "off@example.com");
        await server.Database.ReadAsync<int>($"""INSERT INTO "RolePermissions" ("RoleId", "PermissionKey") VALUES ({plain}, '{AdminServer.OtherRight}')""");
        using var visitor = server.Browser();
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, grown.Split("token=")[1], "grown", Password));
        Assert.Contains("MoreThanOwn", await RefusedAsync(helper, "Resend", new { InvitationId = grownId }), StringComparison.Ordinal);
        await server.Database.ReadAsync<int>("""UPDATE "Users" SET "IsActive" = 0 WHERE "Username" = 'test-inviter'""");
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, off.Split("token=")[1], "off", Password));
        Assert.Equal(0L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Users" WHERE "Username" IN ('grown', 'off')"""));

        // Somebody with the rights sends it again and answers for it.
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var again = await LinkAsync(admin, "Resend", new { InvitationId = grownId });
        Assert.Equal(HttpStatusCode.Redirect, await AcceptAsync(visitor, again.Split("token=")[1], "grown", Password));
    }

    [Fact]
    public async Task An_address_with_an_account_is_not_invited()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (_, link) = await CreateAsync(admin, "taken@example.com");
        using var added = await AdminServer.CallAsync(admin, "/Services/Administration/User/Create",
            JsonSerializer.Serialize(new { Entity = new { Username = "test-taken", DisplayName = "Taken", Email = "taken@example.com", AdminServer.Password } }));
        Assert.Equal(HttpStatusCode.OK, added.StatusCode);
        using var visitor = server.Browser();
        Assert.Equal(HttpStatusCode.BadRequest, await AcceptAsync(visitor, link.Split("token=")[1], "taken2", Password));
        Assert.Contains("UniqueViolation", await RefusedAsync(admin, "Create", new { Email = "Taken@example.com", DisplayName = "Taken" }), StringComparison.Ordinal);
        foreach (var wrong in new[] { "", "no", "a@b, c@d", "Name <a@example.com>", "a@example.com\r\nBcc: b@example.com" })
            Assert.Contains("InvalidEmail", await RefusedAsync(admin, "Create", new { Email = wrong, DisplayName = "Wrong" }), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Letters_wait_for_a_server_then_leave_once_in_the_language_of_the_reader()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var own = Start(database);
        await using var post = new MailServerForTests();
        using var admin = await SignedInAsync(own);
        var delivery = own.Services.GetRequiredService<MailDelivery>();
        var (_, link) = await CreateAsync(admin, "sara@example.com", language: "en");
        var (withdrawn, _) = await CreateAsync(admin, "gone@example.com");
        using (await AdminServer.CallAsync(admin, Service + "Withdraw", JsonSerializer.Serialize(new { InvitationId = withdrawn }))) { }
        Assert.Equal(0, await delivery.SendDueAsync(Cancel));

        await SaveServerAsync(admin, HttpStatusCode.OK, post.Port);
        await database.ReadAsync<int>("""UPDATE "Companies" SET "ContactEmail" = 'info@example.com'""");
        // Two at once, as with two servers.
        await Task.WhenAll(delivery.SendDueAsync(Cancel), delivery.SendDueAsync(Cancel));
        await EventuallyAsync(database, """SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL AND "ProtectedContent" IS NULL""", 1);
        using var letter = await ReadAsync(Assert.Single(post.Letters));
        Assert.Equal("sara@example.com", letter.To.Mailboxes.Single().Address);
        Assert.Equal("Lozema", letter.From.Mailboxes.Single().Name);
        Assert.Equal("info@example.com", letter.ReplyTo.Mailboxes.Single().Address);
        Assert.Equal("Invitation to My company", letter.Subject);
        Assert.Contains(link, letter.TextBody, StringComparison.Ordinal);
        Assert.Contains("dir=\"ltr\"", letter.HtmlBody, StringComparison.Ordinal);

        await CreateAsync(admin, "hind@example.com", language: "ar", name: "هند <b>");
        await delivery.SendDueAsync(Cancel);
        await EventuallyAsync(database, """SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 2);
        using var arabic = await ReadAsync(post.Letters.Last());
        Assert.Equal("دعوة إلى منشأتي", arabic.Subject);
        Assert.Contains("dir=\"rtl\"", arabic.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("<b>", arabic.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_letter_that_was_refused_is_tried_again_and_one_to_nowhere_is_given_up()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var own = Start(database);
        await using var post = new MailServerForTests { AnswerToRecipient = "451 later" };
        using var admin = await SignedInAsync(own);
        var delivery = own.Services.GetRequiredService<MailDelivery>();
        await SaveServerAsync(admin, HttpStatusCode.OK, post.Port);
        await CreateAsync(admin, "slow@example.com");
        await delivery.SendDueAsync(Cancel);
        await EventuallyAsync(database, """SELECT count(*) FROM "MailMessages" WHERE "LastError" IS NOT NULL AND "FailedDate" IS NULL AND "NextTryDate" > now() + interval '30 seconds'""", 1);

        // The last try of the list, and a server that knows nobody of this name.
        post.AnswerToRecipient = "550 nobody here";
        await database.ReadAsync<int>("""UPDATE "MailMessages" SET "NextTryDate" = now()""");
        await delivery.SendDueAsync(Cancel);
        await EventuallyAsync(database, """SELECT count(*) FROM "MailMessages" WHERE "FailedDate" IS NOT NULL""", 1);
        Assert.Equal(2, await database.ReadAsync<int>("""SELECT "Tries" FROM "MailMessages" """));
        Assert.Contains("nobody here", WebUtility.HtmlDecode(await admin.GetStringAsync(new Uri("/settings/mail", UriKind.Relative), Cancel)), StringComparison.Ordinal);

        post.AnswerToRecipient = "250 OK";
        using var again = await AdminServer.PostAsync(admin, "/settings/mail/again", ("id", "1"));
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        await delivery.SendDueAsync(Cancel);
        await EventuallyAsync(database, """SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 1);
        Assert.Single(post.Letters);
    }

    /// <summary>AD-05.1: secret values are never sent back to the browser.</summary>
    [Fact]
    public async Task The_password_of_the_mail_server_is_kept_encrypted_and_never_shown_or_sent_elsewhere()
    {
        const string secret = "smtp-secret-93";
        await using var database = await TestDatabase.CreateAsync();
        await using var own = Start(database);
        using var admin = await SignedInAsync(own);
        await SaveServerAsync(admin, HttpStatusCode.BadRequest, 25, ("Password", secret));
        await SaveServerAsync(admin, HttpStatusCode.OK, 587, ("Password", secret), ("Username", "lozema"), ("Security", "starttls"));
        Assert.Equal(secret, own.Services.GetRequiredService<MailSettings>().Server()!.Password);
        Assert.DoesNotContain(secret, await database.ReadAsync<string>("""SELECT "ProtectedPassword" FROM "MailSettings" """), StringComparison.Ordinal);
        Assert.DoesNotContain(secret, await admin.GetStringAsync(new Uri("/settings/mail", UriKind.Relative), Cancel), StringComparison.Ordinal);
        Assert.Equal(1L, await database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Settings.MailSettings' AND "Changes"::text LIKE '%"Password"%'"""));
        Assert.Equal(0L, await database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "Changes"::text LIKE '%{secret}%'"""));

        await SaveServerAsync(admin, HttpStatusCode.OK, 587, ("Username", "lozema"), ("Security", "starttls"), ("FromName", "Other"));
        Assert.Equal(secret, own.Services.GetRequiredService<MailSettings>().Server()!.Password);
        // Another server does not get it.
        await SaveServerAsync(admin, HttpStatusCode.OK, 587, ("Username", "lozema"), ("Security", "starttls"), ("Host", "mail.example.com"));
        Assert.Null(own.Services.GetRequiredService<MailSettings>().Server()!.Password);
    }

    [Fact]
    public async Task The_pages_are_for_those_with_the_right()
    {
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(stranger, "/invitations"));
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(stranger, "/settings/mail"));
        using var refused = await AdminServer.PostAsync(stranger, "/settings/mail/again", ("id", "1"));
        Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        // Somebody who is signed in does not make a second account by accident.
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (_, link) = await CreateAsync(admin, "other@example.com");
        Assert.DoesNotContain("other@example.com", await stranger.GetStringAsync(new Uri(link), Cancel), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.OK, await AcceptAsync(stranger, link.Split("token=")[1], "other", Password));
        Assert.Equal(0L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Users" WHERE "Username" = 'other'"""));
    }

    private static WebApplicationFactory<Program> Start(TestDatabase database)
    {
        var own = AdminServer.For(database.ConnectionString, migrate: true);
        own.Services.GetRequiredService<FirstAdministrator>().Create(AdminServer.Administrator, AdminServer.Password);
        return own;
    }

    private static async Task<HttpClient> SignedInAsync(WebApplicationFactory<Program> own)
    {
        var browser = own.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        browser.DefaultRequestHeaders.Add("Accept", "text/html");
        using var answer = await AdminServer.SignInAsync(browser, AdminServer.Administrator, AdminServer.Password);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        return browser;
    }

    private async Task<int> RoleAsync(string key, string[] rights)
    {
        var id = await server.Database.ReadAsync<int>($"""INSERT INTO "Roles" ("RoleKey", "RoleName", "InsertDate", "InsertUserId") VALUES ('{key}', '{key}', now(), 0) RETURNING "RoleId" """);
        foreach (var right in rights)
            await server.Database.ReadAsync<int>($"""INSERT INTO "RolePermissions" ("RoleId", "PermissionKey") VALUES ({id}, '{right}')""");
        return id;
    }

    private static async Task<(int Id, string Link)> CreateAsync(HttpClient browser, string email, int? role = null, string language = "ar", string name = "Test")
    {
        using var answer = await AdminServer.CallAsync(browser, Service + "Create",
            JsonSerializer.Serialize(new { Email = email, DisplayName = name, Language = language, Roles = role is null ? [] : new[] { role.Value } }));
        var text = await answer.Content.ReadAsStringAsync(Cancel);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, text);
        var made = JsonDocument.Parse(text).RootElement;
        return (made.GetProperty("InvitationId").GetInt32(), made.GetProperty("Link").GetString()!);
    }

    private static async Task<string> LinkAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, Service + action, JsonSerializer.Serialize(request));
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        return JsonDocument.Parse(await answer.Content.ReadAsStringAsync(Cancel)).RootElement.GetProperty("Link").GetString()!;
    }

    private static async Task<string> RefusedAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, Service + action, JsonSerializer.Serialize(request));
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        return await answer.Content.ReadAsStringAsync(Cancel);
    }

    private static async Task<string?> StateAsync(HttpClient browser, int id)
    {
        using var answer = await AdminServer.CallAsync(browser, Service + "List", JsonSerializer.Serialize(new { EqualityFilter = new { InvitationId = id } }));
        return JsonDocument.Parse(await answer.Content.ReadAsStringAsync(Cancel)).RootElement.GetProperty("Entities")[0].GetProperty("State").GetString();
    }

    private static async Task<HttpStatusCode> AcceptAsync(HttpClient browser, string token, string username, string password, string? repeated = null)
    {
        using var answer = await AdminServer.PostAsync(browser, "/account/invitation",
            ("token", token), ("displayName", "Noura"), ("username", username), ("wanted", password), ("repeated", repeated ?? password));
        return answer.StatusCode;
    }

    private static async Task<HttpStatusCode> StatusAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), Cancel);
        return answer.StatusCode;
    }

    private static async Task SaveServerAsync(HttpClient browser, HttpStatusCode expected, int port, params (string Name, string Value)[] more)
    {
        var fields = new Dictionary<string, string>
        {
            ["IsOn"] = "true", ["Host"] = "127.0.0.1", ["Port"] = $"{port}", ["Security"] = "none", ["FromAddress"] = "lozema@example.com", ["FromName"] = "Lozema", ["current"] = AdminServer.Password,
        };
        foreach (var (name, value) in more)
            fields[name] = value;
        using var answer = await AdminServer.PostAsync(browser, "/settings/mail", [.. fields.Select(field => (field.Key, field.Value))]);
        Assert.Equal(expected, answer.StatusCode);
    }

    /// <summary>The server sends by itself too, so a letter may be on its way when the test looks.</summary>
    private static async Task EventuallyAsync(TestDatabase database, string count, long expected)
    {
        for (var tries = 0; tries < 50 && await database.ReadAsync<long>(count) != expected; tries++)
            await Task.Delay(200, Cancel);
        Assert.Equal(expected, await database.ReadAsync<long>(count));
    }

    private static async Task<MimeMessage> ReadAsync(string letter)
    {
        using var stream = new MemoryStream(System.Text.Encoding.Latin1.GetBytes(letter));
        return await MimeMessage.LoadAsync(stream, Cancel);
    }
}
