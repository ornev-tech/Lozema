using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>QA-06.2: another default theme leaves everyone who chose a theme alone, and the way back works.</summary>
public sealed partial class DefaultThemeTests(AdminServer server)
{
    private const string Setting = "Appearance:DefaultTheme";

    [Fact]
    public async Task Another_default_changes_only_people_without_a_choice_and_can_be_put_back()
    {
        // Name, what the person chose, what the pages show before and after the change of the default.
        (string Name, object? Choices, string Before, string After)[] people =
        [
            ("test-default-none", null, "azure-accessible", "haly"),
            ("test-default-other", new { Theme = "haly-red" }, "haly-red", "haly-red"),
            // Chose today's default by name, so it is a choice like any other.
            ("test-default-blue", new { Theme = "azure-accessible" }, "azure-accessible", "azure-accessible"),
            ("test-default-density", new { GridDensity = "comfortable" }, "azure-accessible", "haly"),
            ("test-default-contrast", new { HighContrast = true }, "contrast", "contrast"),
        ];
        foreach (var (name, choices, _, _) in people)
        {
            server.AddPerson(name);
            if (choices is null)
                continue;
            using var browser = await server.SignedInAsync(name);
            using var saved = await AdminServer.CallAsync(browser, "/Services/Settings/Preference/Update", JsonSerializer.Serialize(new { Choices = choices }));
            Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        }
        var stored = await StoredAsync();

        await CheckAsync(null, "azure-accessible", people.Select(person => (person.Name, person.Before)));
        await CheckAsync("haly", "haly", people.Select(person => (person.Name, person.After)));
        await CheckAsync("azure-accessible", "azure-accessible", people.Select(person => (person.Name, person.Before)));
        Assert.Equal(stored, await StoredAsync());
    }

    [Theory]
    [InlineData("contrast")]
    [InlineData("Haly")]
    [InlineData("")]
    public void An_unknown_default_stops_the_start(string theme)
    {
        using var other = With(theme);
        var error = Assert.ThrowsAny<Exception>(() => other.CreateClient());
        Assert.Contains(Setting, Assert.IsType<OptionsValidationException>(error.GetBaseException()).Message, StringComparison.Ordinal);
    }

    /// <summary>The same database, in an application that starts with this default.</summary>
    private WebApplicationFactory<Program> With(string? theme)
    {
        var factory = AdminServer.For(server.Database.ConnectionString, migrate: false);
        return theme is null ? factory : factory.WithWebHostBuilder(host => host
            .ConfigureAppConfiguration(settings => settings.AddInMemoryCollection(new Dictionary<string, string?> { [Setting] = theme })));
    }

    private async Task CheckAsync(string? setting, string theme, IEnumerable<(string Name, string Shown)> people)
    {
        await using var application = With(setting);
        using var stranger = Browser(application);
        Assert.Equal(theme, await ShownAsync(stranger, "/account/sign-in"));
        Assert.Equal(theme, await ShownAsync(stranger, "/nothing-here"));
        foreach (var (name, shown) in people)
        {
            using var browser = Browser(application);
            using (var answer = await AdminServer.SignInAsync(browser, name, AdminServer.Password))
                Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
            Assert.Equal($"{name} {shown}", $"{name} {await ShownAsync(browser, "/account/profile")}");
            var page = await browser.GetStringAsync(new Uri("/account/appearance", UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.Equal(theme, MarkedAsDefault().Match(page).Groups[1].Value);
        }
    }

    private static HttpClient Browser(WebApplicationFactory<Program> application)
    {
        var browser = application.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        browser.DefaultRequestHeaders.Add("Accept", "text/html");
        return browser;
    }

    private static async Task<string> ShownAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
        return Shown().Match(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Groups[1].Value;
    }

    private Task<string?> StoredAsync() => server.Database.ReadAsync<string>("""
        SELECT string_agg(u."Username" || ' ' || coalesce(p."Theme", '-'), ', ' ORDER BY u."Username")
        FROM "Preferences" p JOIN "Users" u ON u."UserId" = p."UserId" WHERE u."Username" LIKE 'test-default-%'
        """);

    [GeneratedRegex("<html [^>]*data-lz-theme=\"([^\"]*)\"")]
    private static partial Regex Shown();

    /// <summary>The first choice that carries a remark is that of the themes.</summary>
    [GeneratedRegex("name=\"Theme\" value=\"([^\"]*)\"[^>]*>\\s*<span class=\"lz-check-text\">\\s*<span>[^<]*<small")]
    private static partial Regex MarkedAsDefault();
}
