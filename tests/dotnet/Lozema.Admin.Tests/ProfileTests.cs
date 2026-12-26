using System.Net;
using Lozema.Admin.Administration;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The page for the own name and email.</summary>
public sealed class ProfileTests(AdminServer server)
{
    [Fact]
    public async Task A_person_changes_their_own_name_and_the_log_keeps_both_names()
    {
        server.AddPerson("test-named");
        using var browser = await server.SignedInAsync("test-named");
        await SendAsync(browser, "name", HttpStatusCode.OK, ("displayName", "  ليلى الحداد "));
        Assert.Equal("ليلى الحداد", Stored("test-named").DisplayName);
        Assert.Contains("ليلى الحداد", await PageAsync(browser), StringComparison.Ordinal);

        using var connection = Connect();
        var changes = Assert.Single(connection.Query<string>("""SELECT "Changes"::text FROM "AuditEntries" WHERE "Username" = 'test-named' AND "Action" = 'Update'"""));
        Assert.Contains("test-named", changes, StringComparison.Ordinal);
        Assert.Contains("DisplayName", changes, StringComparison.Ordinal);

        foreach (var wrong in new[] { "  ", new string('س', 101) })
            await SendAsync(browser, "name", HttpStatusCode.BadRequest, ("displayName", wrong));
        Assert.Equal("ليلى الحداد", Stored("test-named").DisplayName);
    }

    [Fact]
    public async Task An_email_needs_the_password_a_real_form_and_nobody_else_who_has_it()
    {
        server.AddPerson("test-mail");
        server.AddPerson("test-mail-other");
        using var browser = await server.SignedInAsync("test-mail");
        using var other = await server.SignedInAsync("test-mail-other");
        await SendAsync(browser, "email", HttpStatusCode.OK, ("email", "Mail.Test@example.com"), ("current", AdminServer.Password));
        Assert.Equal("Mail.Test@example.com", Stored("test-mail").Email);

        // The same address in other letters is the same address.
        Assert.Contains("mail.test@EXAMPLE.com", await SendAsync(other, "email", HttpStatusCode.BadRequest, ("email", "mail.test@EXAMPLE.com"), ("current", AdminServer.Password)), StringComparison.Ordinal);
        await SendAsync(browser, "email", HttpStatusCode.BadRequest, ("email", "new@example.com"), ("current", "wrong"));
        foreach (var wrong in new[] { "mail", "Name <a@example.com>", "a@example.com, b@example.com", new string('a', 100) + "@example.com" })
            await SendAsync(browser, "email", HttpStatusCode.BadRequest, ("email", wrong), ("current", AdminServer.Password));
        Assert.Equal("Mail.Test@example.com", Stored("test-mail").Email);
        Assert.Null(Stored("test-mail-other").Email);

        await SendAsync(browser, "email", HttpStatusCode.OK, ("email", ""), ("current", AdminServer.Password));
        Assert.Null(Stored("test-mail").Email);
        await SendAsync(other, "email", HttpStatusCode.OK, ("email", "mail.test@example.com"), ("current", AdminServer.Password));
    }

    [Fact]
    public async Task The_page_is_only_for_who_is_signed_in()
    {
        using var browser = server.Browser();
        using var answer = await browser.GetAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
    }

    private static async Task<string> PageAsync(HttpClient browser) =>
        WebUtility.HtmlDecode(await browser.GetStringAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken));

    private static async Task<string> SendAsync(HttpClient browser, string part, HttpStatusCode expected, params (string, string)[] fields)
    {
        using var answer = await AdminServer.PostAsync(browser, "/account/profile/" + part, fields);
        Assert.Equal(expected, answer.StatusCode);
        return WebUtility.HtmlDecode(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private System.Data.IDbConnection Connect() => server.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();

    private UserRow Stored(string username)
    {
        using var connection = Connect();
        return connection.First<UserRow>(UserRow.Fields.Username == username);
    }
}
