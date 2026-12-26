using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Lozema.Admin.Host;
using Lozema.Admin.Settings;
using Lozema.AspNetCore;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-05.1: each person's theme, table density and record layout, each saved on its own.</summary>
public sealed partial class PreferenceTests(AdminServer server)
{
    private const string Update = "/Services/Settings/Preference/Update";

    [Fact]
    public async Task Each_choice_is_saved_alone_and_follows_the_person()
    {
        server.AddPerson("test-choices");
        using var browser = await server.SignedInAsync("test-choices");
        Assert.Equal("azure-accessible compact tabbed", await ShownAsync(browser));

        await SaveAsync(browser, new { Choices = new { Theme = "haly-red" } });
        Assert.Equal("haly-red compact tabbed", await ShownAsync(browser));
        await SaveAsync(browser, new { Choices = new { GridDensity = "comfortable" } });
        Assert.Equal("haly-red comfortable tabbed", await ShownAsync(browser));
        await SaveAsync(browser, new { Choices = new { RecordLayout = "classic" } });
        await SaveAsync(browser, new { Choices = new { Theme = "azure-dark" } });

        // On another device, and in the other language.
        using var second = await server.SignedInAsync("test-choices");
        using (var form = await AdminServer.PostAsync(second, "/account/language", ("language", "en"), ("returnUrl", "/")))
            Assert.Equal(HttpStatusCode.Redirect, form.StatusCode);
        Assert.Equal("azure-dark comfortable classic", await ShownAsync(second));

        // High contrast covers the theme and does not forget it.
        await SaveAsync(second, new { Choices = new { HighContrast = true } });
        Assert.Equal("contrast comfortable classic", await ShownAsync(browser));
        var answer = await SaveAsync(second, new { Choices = new { MenuCollapsed = true }, Reset = (string[])["HighContrast", "GridDensity"] });
        Assert.Equal("azure-dark compact classic", await ShownAsync(browser));
        Assert.False(answer.GetProperty("Choices").TryGetProperty("GridDensity", out _));
        Assert.True(answer.GetProperty("Shown").GetProperty("MenuCollapsed").GetBoolean());
        Assert.Equal("azure-accessible", answer.GetProperty("Defaults").GetProperty("Theme").GetString());

        // Nobody else sees any of it.
        using var other = await server.SignedInAsync(AdminServer.WithoutRights);
        Assert.Equal("azure-accessible compact tabbed", await ShownAsync(other));
    }

    [Fact]
    public async Task Two_choices_saved_at_once_are_both_kept()
    {
        server.AddPerson("test-choices-at-once");
        using var browser = await server.SignedInAsync("test-choices-at-once");
        for (var i = 0; i < 5; i++)
        {
            var theme = i % 2 == 0 ? "haly-red" : "lozema-white";
            var density = i % 2 == 0 ? "comfortable" : "compact";
            await Task.WhenAll(SaveAsync(browser, new { Choices = new { Theme = theme } }), SaveAsync(browser, new { Choices = new { GridDensity = density } }));
            Assert.Equal($"{theme} {density} tabbed", await ShownAsync(browser));
        }
    }

    [Fact]
    public async Task Arabic_digits_are_for_Arabic_pages_and_change_no_answer_of_the_server()
    {
        server.AddPerson("test-digits");
        using var browser = await server.SignedInAsync("test-digits");
        Assert.Contains("data-digits=\"latn\"", await PageAsync(), StringComparison.Ordinal);
        await SaveAsync(browser, new { Choices = new { Digits = "arab" } });
        Assert.Contains("data-digits=\"arab\"", await PageAsync(), StringComparison.Ordinal);
        using (var form = await AdminServer.PostAsync(browser, "/account/language", ("language", "en"), ("returnUrl", "/")))
            Assert.Equal(HttpStatusCode.Redirect, form.StatusCode);
        Assert.Contains("data-digits=\"latn\"", await PageAsync(), StringComparison.Ordinal);
        var answer = await SaveAsync(browser, new { Reset = (string[])["Digits"] });
        Assert.Equal("latn", answer.GetProperty("Shown").GetProperty("Digits").GetString());

        Task<string> PageAsync() => browser.GetStringAsync(new Uri("/account/appearance", UriKind.Relative), TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task Unknown_choices_and_strangers_are_refused()
    {
        using var browser = await server.SignedInAsync(AdminServer.WithoutRights);
        foreach (var wrong in new object[] { new { Choices = new { Theme = "\"><script>" } }, new { Choices = new { Theme = "contrast" } }, new { Choices = new { GridDensity = "tiny" } },
            new { Choices = new { RecordLayout = "" } }, new { Choices = new { Digits = "beng" } }, new { Reset = (string[])["UserId\" = 1 --"] } })
        {
            using var answer = await AdminServer.CallAsync(browser, Update, JsonSerializer.Serialize(wrong));
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        }
        using var stranger = server.Browser();
        using var refused = await AdminServer.CallAsync(stranger, Update, """{"Choices":{"Theme":"haly-red"}}""");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
    }

    [Fact]
    public async Task The_page_saves_one_choice_and_marks_the_default()
    {
        server.AddPerson("test-appearance");
        using var browser = await server.SignedInAsync("test-appearance");
        using var saved = await AdminServer.PostAsync(browser, "/account/appearance", ("Theme", "lozema-white"));
        Assert.Equal("/account/appearance", saved.Headers.Location!.OriginalString);
        using var dark = await AdminServer.PostAsync(browser, "/account/appearance", ("DarkWithDevice", "true"));
        var page = WebUtility.HtmlDecode(await browser.GetStringAsync(new Uri("/account/appearance", UriKind.Relative), TestContext.Current.CancellationToken));
        Assert.Matches("<html [^>]*data-lz-theme=\"lozema-white\"", page);
        Assert.Equal(["lozema-white", "compact", "tabbed", "latn", "true"], Checked().Matches(page).Select(m => m.Groups[1].Value));
        Assert.Equal(4, Regex.Count(page, @"\(الافتراضي\)"));
        // The page follows the device by a script that carries the nonce of the page.
        Assert.Matches("<script nonce=\"[^\"]+\">\\s*\\{ const dark", page);
        // A browser sends a switch that is on together with the hidden "false" behind it, and one that is off as that "false" alone.
        using var on = await AdminServer.PostAsync(browser, "/account/appearance", ("HighContrast", "true"), ("HighContrast", "false"));
        Assert.Contains("data-lz-theme=\"contrast\"", await browser.GetStringAsync(new Uri("/account/appearance", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
        using var off = await AdminServer.PostAsync(browser, "/account/appearance", ("HighContrast", "false"));
        Assert.DoesNotContain("data-lz-theme=\"contrast\"", await browser.GetStringAsync(new Uri("/account/appearance", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public void The_names_of_the_themes_are_those_of_the_design()
    {
        Assert.Equal(LozemaThemes.All, SettingsTexts.Themes.Select(theme => theme.Id));
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder.FullName, "Lozema.slnx")))
            folder = folder.Parent!;
        var design = File.ReadAllText(Path.Combine(folder.FullName, "src", "Lozema.Core", "themes", "themes.ts"));
        var registry = server.Services.GetRequiredService<ILocalTextRegistry>();
        foreach (var (id, name) in SettingsTexts.Themes)
            Assert.Contains($"id: '{id}', dark: {(id == "azure-dark" ? "true" : "false")}, name: {{ ar: '{registry.TryGet("ar", name.Key, false)}', en: '{registry.TryGet("en", name.Key, false)}' }}",
                design, StringComparison.Ordinal);
    }

    /// <summary>Whoever reviews the application must be able to trust the list on this page.</summary>
    [Fact]
    public async Task The_state_of_every_module_is_what_the_page_says()
    {
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        var states = WebUtility.HtmlDecode(await browser.GetStringAsync(new Uri(ModuleStates.Address, UriKind.Relative), TestContext.Current.CancellationToken));
        var texts = server.Services.GetRequiredService<ILocalTextRegistry>();
        foreach (var module in ModuleStates.All)
        {
            Assert.Contains($"<strong>{texts.TryGet("ar", module.Name.Key, false)}</strong>", states, StringComparison.Ordinal);
            Assert.Equal(module.State == ModuleState.Unavailable, module.Address is null);
            Assert.True(module.State == ModuleState.Ready || module.Note is not null, $"{module.Name.Key} does not say what is missing");
            if (module.Address is null)
                continue;
            using var page = await browser.GetAsync(new Uri(module.Address[1..], UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.True(page.StatusCode == HttpStatusCode.OK, $"{module.Address}: {page.StatusCode}");
        }
    }

    private static async Task<string> ShownAsync(HttpClient browser)
    {
        var root = Root().Match(await browser.GetStringAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken));
        Assert.True(root.Success);
        return $"{root.Groups[1].Value} {root.Groups[2].Value} {root.Groups[3].Value}";
    }

    private static async Task<JsonElement> SaveAsync(HttpClient browser, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, Update, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
        return JsonDocument.Parse(body).RootElement;
    }

    [GeneratedRegex("<html [^>]*data-lz-theme=\"([^\"]*)\" data-grid-density=\"([^\"]*)\" data-record-layout=\"([^\"]*)\">")]
    private static partial Regex Root();

    [GeneratedRegex("value=\"([^\"]*)\" checked")]
    private static partial Regex Checked();
}
