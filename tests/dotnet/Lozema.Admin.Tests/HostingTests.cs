using System.Net;
using Lozema.Admin.Sales;
using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Xunit;

namespace Lozema.Admin.Tests;

public sealed class HostingTests(AdminServer server)
{
    [Fact]
    public async Task Every_page_carries_the_security_headers()
    {
        using var browser = server.Browser();
        using var answer = await browser.GetAsync(new Uri("/account/sign-in", UriKind.Relative), TestContext.Current.CancellationToken);
        var policy = Assert.Single(answer.Headers.GetValues("Content-Security-Policy"));
        Assert.Matches("script-src 'self' 'nonce-[\\w-]+';", policy);
        Assert.Equal("nosniff", Assert.Single(answer.Headers.GetValues("X-Content-Type-Options")));
        Assert.False(answer.Headers.Contains("Server"));
    }

    [Fact]
    public async Task Cookies_stay_on_secure_connections_and_away_from_scripts()
    {
        using var browser = server.Browser();
        using var page = await browser.GetAsync(new Uri("/account/sign-in", UriKind.Relative), TestContext.Current.CancellationToken);
        using var signIn = await AdminServer.SignInAsync(browser, AdminServer.Administrator, AdminServer.Password);
        var cookies = page.Headers.GetValues("Set-Cookie").Concat(signIn.Headers.GetValues("Set-Cookie")).ToList();
        Assert.Contains(cookies, c => c.StartsWith("__Host-lozema-session=", StringComparison.Ordinal));
        Assert.All(cookies, c => Assert.Contains("; secure", c, StringComparison.OrdinalIgnoreCase));
        // Scripts must read this one, to send it back in a header. It does not sign anyone in.
        Assert.All(cookies.Where(c => !c.StartsWith("CSRF-TOKEN=", StringComparison.Ordinal)),
            c => Assert.Contains("; httponly", c, StringComparison.OrdinalIgnoreCase));
    }

    [Theory]
    [InlineData("/_content/Lozema/lozema-core.css")]
    [InlineData("/Serenity.Corelib/index.global.js")]
    [InlineData("/host/host.css")]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task The_server_delivers(string path)
    {
        using var browser = server.Browser();
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
    }

    [Fact]
    public async Task A_missing_page_explains_itself_in_Arabic()
    {
        using var browser = server.Browser();
        using var answer = await browser.GetAsync(new Uri("/nothing-here", UriKind.Relative), TestContext.Current.CancellationToken);
        var page = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.NotFound, answer.StatusCode);
        Assert.Contains("<html lang=\"ar\" dir=\"rtl\"", page, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("/nothing-here", HttpStatusCode.NotFound, "Page not found")]
    [InlineData("/orders/999999", HttpStatusCode.NotFound, "Page not found")]
    [InlineData("/people", HttpStatusCode.Forbidden, "You may not open this page")]
    public async Task A_refused_page_keeps_the_language_and_the_theme_of_the_person(string path, HttpStatusCode status, string title)
    {
        using var browser = await server.WithRightsAsync($"test-error-{path.Length}", OrderPermissions.View);
        using var language = await AdminServer.PostAsync(browser, "/account/language", ("language", "en"), ("returnUrl", "/"));
        using var theme = await AdminServer.PostAsync(browser, "/account/appearance", ("Theme", "haly-red"));
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
        var page = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal(status, answer.StatusCode);
        Assert.Contains("<html lang=\"en\" dir=\"ltr\" data-lz-theme=\"haly-red\"", page, StringComparison.Ordinal);
        Assert.Contains($"<h1>{title}</h1>", page, StringComparison.Ordinal);
        Assert.DoesNotContain("Reference number", page, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("text/html")]
    [InlineData("application/json")]
    public async Task An_error_shows_a_reference_and_no_details(string accept)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        await using var app = builder.Build();
        app.UseLozemaErrorPages();
        app.MapGet("/fail", string () => throw new InvalidOperationException("secret detail"));
        await app.StartAsync(TestContext.Current.CancellationToken);

        using var client = app.GetTestClient();
        client.DefaultRequestHeaders.Add("Accept", accept);
        using var answer = await client.GetAsync(new Uri("/fail", UriKind.Relative), TestContext.Current.CancellationToken);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.InternalServerError, answer.StatusCode);
        Assert.Contains(accept == "text/html" ? "الرقم المرجعي" : "\"reference\":", text, StringComparison.Ordinal);
        Assert.DoesNotContain("secret detail", text, StringComparison.Ordinal);
        Assert.DoesNotContain("InvalidOperationException", text, StringComparison.Ordinal);
    }
}
