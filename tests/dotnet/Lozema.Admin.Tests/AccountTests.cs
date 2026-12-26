using System.Net;
using System.Text.RegularExpressions;
using Lozema.Admin.Administration;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Abstractions;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>SEC-02 and SEC-04: sessions belong to the server, and a copied cookie is worth nothing once its session has ended.</summary>
public sealed partial class AccountTests(AdminServer server)
{
    private const string NewPassword = "Another-Pass-4821";
    private static readonly Uri Home = new("/account/profile", UriKind.Relative);

    [Fact]
    public async Task The_session_cookie_is_closed_to_scripts_other_sites_and_plain_requests()
    {
        using var browser = server.Browser();
        using var answer = await AdminServer.SignInAsync(browser, AdminServer.Administrator, AdminServer.Password);
        var cookie = Assert.Single(answer.Headers.GetValues("Set-Cookie"), c => c.StartsWith("__Host-lozema-session=", StringComparison.Ordinal));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_copied_cookie_fails_after_sign_out()
    {
        server.AddPerson("test-copied");
        using var browser = server.Browser();
        using var copy = await CopyAsync(browser, "test-copied", AdminServer.Password);
        Assert.True(await IsSignedInAsync(copy));

        (await AdminServer.PostAsync(browser, "/account/sign-out")).Dispose();
        Assert.False(await IsSignedInAsync(copy));
    }

    [Fact]
    public async Task A_new_password_ends_the_other_sessions_and_the_old_password()
    {
        server.AddPerson("test-renewed");
        using var here = await server.SignedInAsync("test-renewed");
        using var elsewhere = await server.SignedInAsync("test-renewed");

        using var answer = await ChangeAsync(here, AdminServer.Password, NewPassword, NewPassword);
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        Assert.True(await IsSignedInAsync(here));
        Assert.False(await IsSignedInAsync(elsewhere));

        using var again = server.Browser();
        using var old = await AdminServer.SignInAsync(again, "test-renewed", AdminServer.Password);
        Assert.Equal(HttpStatusCode.Unauthorized, old.StatusCode);
        using var fresh = await AdminServer.SignInAsync(again, "test-renewed", NewPassword);
        Assert.Equal(HttpStatusCode.Redirect, fresh.StatusCode);
    }

    [Fact]
    public async Task A_password_is_not_changed_by_mistake_or_by_someone_else()
    {
        server.AddPerson("test-unchanged");
        using var browser = await server.SignedInAsync("test-unchanged");
        (string Current, string Wanted, string Repeated)[] wrong =
        [
            ("wrong", NewPassword, NewPassword),
            (AdminServer.Password, NewPassword, NewPassword + "x"),
            (AdminServer.Password, "short", "short"),
            (AdminServer.Password, AdminServer.Password, AdminServer.Password),
            (AdminServer.Password, new string('a', 300) + "A1-", new string('a', 300) + "A1-"),
        ];
        var messages = new HashSet<string>();
        foreach (var (current, wanted, repeated) in wrong)
        {
            using var answer = await ChangeAsync(browser, current, wanted, repeated);
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
            var message = WebUtility.HtmlDecode(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Split("role=\"alert\">")[1].Split('<')[0];
            Assert.Matches(@"\p{IsArabic}", message);
            messages.Add(message);
        }
        Assert.Equal(wrong.Length, messages.Count);
        (await server.SignedInAsync("test-unchanged")).Dispose();
    }

    [Fact]
    public async Task Guessing_the_current_password_on_an_open_screen_is_limited()
    {
        server.AddPerson("test-open-screen");
        using var browser = await server.SignedInAsync("test-open-screen");
        for (var i = 0; i < 10; i++)
            (await ChangeAsync(browser, "wrong", NewPassword, NewPassword)).Dispose();
        using var right = await ChangeAsync(browser, AdminServer.Password, NewPassword, NewPassword);
        Assert.Equal(HttpStatusCode.BadRequest, right.StatusCode);
    }

    [Fact]
    public async Task One_other_session_can_be_ended_but_not_one_of_another_person()
    {
        server.AddPerson("test-owner");
        server.AddPerson("test-stranger");
        using var here = await server.SignedInAsync("test-owner");
        using var elsewhere = await server.SignedInAsync("test-owner");
        using var stranger = await server.SignedInAsync("test-stranger");
        var id = SessionId().Match(await here.GetStringAsync(new Uri("/account/sessions", UriKind.Relative), TestContext.Current.CancellationToken)).Groups[1].Value;
        Assert.NotEmpty(id);

        using var refused = await AdminServer.PostAsync(stranger, "/account/sessions/end", ("sessionId", id));
        Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
        Assert.True(await IsSignedInAsync(elsewhere));

        using var ended = await AdminServer.PostAsync(here, "/account/sessions/end", ("sessionId", id));
        Assert.Equal(HttpStatusCode.Redirect, ended.StatusCode);
        Assert.False(await IsSignedInAsync(elsewhere));
        Assert.True(await IsSignedInAsync(here));
    }

    [Theory]
    [InlineData("/account/sessions/end-others", true)]
    [InlineData("/account/sessions/end-all", false)]
    public async Task Sign_out_of_many_devices_at_once(string path, bool staysHere)
    {
        var name = $"test-many-{(staysHere ? "others" : "all")}";
        server.AddPerson(name);
        using var here = server.Browser();
        using var copyOfHere = await CopyAsync(here, name, AdminServer.Password);
        using var elsewhere = await server.SignedInAsync(name);
        (await AdminServer.PostAsync(here, path)).Dispose();
        Assert.False(await IsSignedInAsync(elsewhere));
        Assert.Equal(staysHere, await IsSignedInAsync(copyOfHere));
    }

    [Fact]
    public async Task A_session_ends_after_twelve_hours_and_when_the_account_is_switched_off()
    {
        server.AddPerson("test-long");
        using var old = await server.SignedInAsync("test-long");
        await server.Database.ReadAsync<int>("""
            UPDATE "Sessions" SET "CreatedDate" = now() - interval '13 hours' WHERE "UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = 'test-long')
            """);
        Assert.False(await IsSignedInAsync(old));

        using var current = await server.SignedInAsync("test-long");
        await server.Database.ReadAsync<int>("""UPDATE "Users" SET "IsActive" = 0 WHERE "Username" = 'test-long'""");
        server.Services.GetRequiredService<ITwoLevelCache>().ExpireGroupItems(UserRow.Fields.GenerationKey);
        Assert.False(await IsSignedInAsync(current));
    }

    [Fact]
    public async Task Many_requests_from_one_address_wait_and_get_an_Arabic_page()
    {
        await using var limited = AdminServer.For(server.Database.ConnectionString, migrate: false).WithWebHostBuilder(host =>
            host.ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("AccountRateLimit:Enabled", "true")])));
        using var browser = limited.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        browser.DefaultRequestHeaders.Add("Accept", "text/html");
        // Another name each time, so that only the address is the same.
        for (var i = 0; i < 20; i++)
        {
            using var wrong = await AdminServer.SignInAsync(browser, $"test-guess{i}", "wrong");
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }
        using var answer = await AdminServer.SignInAsync(browser, "test-guess", "wrong");
        Assert.Equal(HttpStatusCode.TooManyRequests, answer.StatusCode);
        Assert.True(answer.Headers.RetryAfter is not null);
        Assert.Contains("محاولات كثيرة", await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0", "Edge, Windows")]
    [InlineData("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "Safari, iPhone")]
    [InlineData("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "Chrome, Android")]
    [InlineData("curl/8.0", null)]
    [InlineData(null, null)]
    public void A_session_shows_a_short_browser_name(string? userAgent, string? name) => Assert.Equal(name, BrowserNames.Of(userAgent));

    /// <summary>Signs in and returns a second browser that holds only a copy of the session cookie, as a thief would.</summary>
    private async Task<HttpClient> CopyAsync(HttpClient browser, string username, string password)
    {
        using var answer = await AdminServer.SignInAsync(browser, username, password);
        var cookie = answer.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith("__Host-lozema-session=", StringComparison.Ordinal)).Split(';')[0];
        var copy = server.Browser();
        copy.DefaultRequestHeaders.Add("Cookie", cookie);
        return copy;
    }

    private static async Task<bool> IsSignedInAsync(HttpClient browser)
    {
        using var answer = await browser.GetAsync(Home);
        return answer.StatusCode == HttpStatusCode.OK;
    }

    private static Task<HttpResponseMessage> ChangeAsync(HttpClient browser, string current, string wanted, string repeated) =>
        AdminServer.PostAsync(browser, "/account/password", ("current", current), ("wanted", wanted), ("repeated", repeated));

    [GeneratedRegex("name=\"sessionId\" value=\"([0-9a-f]+)\"")]
    private static partial Regex SessionId();
}
