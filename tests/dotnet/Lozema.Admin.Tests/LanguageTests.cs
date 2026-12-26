using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Lozema.Admin.Host;
using Lozema.Admin.Host.Identity;
using Lozema.AspNetCore.Culture;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;
using Serenity.Localization;
using Xunit;

namespace Lozema.Admin.Tests;

public sealed partial class LanguageTests(AdminServer server)
{
    private const string Arabic = "<html lang=\"ar\" dir=\"rtl\"";
    private const string English = "<html lang=\"en\" dir=\"ltr\"";
    private static readonly Uri SignIn = new("/account/sign-in", UriKind.Relative);

    [Fact]
    public async Task The_first_response_is_Arabic_also_for_an_English_browser()
    {
        using var browser = server.Browser();
        browser.DefaultRequestHeaders.Add("Accept-Language", "en-US,en;q=0.9");
        var page = await browser.GetStringAsync(SignIn, TestContext.Current.CancellationToken);
        Assert.Contains(Arabic, page, StringComparison.Ordinal);
        Assert.Contains("<h1>تسجيل الدخول</h1>", WebUtility.HtmlDecode(page), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("fr")]
    [InlineData("ar-SA")]
    [InlineData("\"><script>")]
    public async Task An_unknown_language_cookie_is_ignored(string value)
    {
        using var browser = server.Browser();
        browser.DefaultRequestHeaders.Add("Cookie", $"{LozemaLanguage.CookieName}={Uri.EscapeDataString(value)}");
        Assert.Contains(Arabic, await browser.GetStringAsync(SignIn, TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_visitor_switches_and_stays_on_the_same_address()
    {
        using var browser = server.Browser();
        using var answer = await SwitchAsync(browser, "en", "/account/sign-in?returnUrl=%2Forders%3Fstate%3Dopen");
        Assert.Equal("/account/sign-in?returnUrl=%2Forders%3Fstate%3Dopen", answer.Headers.Location!.OriginalString);

        var page = await browser.GetStringAsync(SignIn, TestContext.Current.CancellationToken);
        Assert.Contains(English, page, StringComparison.Ordinal);
        Assert.Contains("<h1>Sign in</h1>", page, StringComparison.Ordinal);
        using var missing = await browser.GetAsync(new Uri("/nothing", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Contains(English, await missing.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_choice_of_a_person_follows_them_and_wins_over_the_cookie()
    {
        server.AddPerson("test-english");
        using (var first = await server.SignedInAsync("test-english"))
            (await SwitchAsync(first, "en", "/")).Dispose();

        using var second = server.Browser();
        (await SwitchAsync(second, "ar", "/")).Dispose();
        (await AdminServer.SignInAsync(second, "test-english", AdminServer.Password)).Dispose();
        Assert.Contains(English, await second.GetStringAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("en", English)]
    [InlineData("fr", Arabic)]
    public async Task One_answer_can_be_asked_for_in_a_language_and_the_choice_stays(string asked, string shown)
    {
        server.AddPerson($"test-once-{asked}");
        using var browser = await server.SignedInAsync($"test-once-{asked}");
        (await SwitchAsync(browser, "ar", "/")).Dispose();
        var profile = new Uri("/account/profile", UriKind.Relative);

        browser.DefaultRequestHeaders.Add(SavedLanguage.OnceHeader, asked);
        Assert.Contains(shown, await browser.GetStringAsync(profile, TestContext.Current.CancellationToken), StringComparison.Ordinal);
        browser.DefaultRequestHeaders.Remove(SavedLanguage.OnceHeader);
        Assert.Contains(Arabic, await browser.GetStringAsync(profile, TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_unknown_language_cannot_be_chosen()
    {
        using var browser = server.Browser();
        using var answer = await SwitchAsync(browser, "fr", "/");
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
    }

    /// <summary>AR-31: every text of the application exists in both languages.</summary>
    [Fact]
    public void Every_Arabic_text_has_an_English_one()
    {
        var registry = Assert.IsType<LocalTextRegistry>(server.Services.GetRequiredService<ILocalTextRegistry>());
        var keys = registry.GetAllTextKeys(false);
        var own = keys.Where(key => ArabicLetter().IsMatch(registry.TryGet("ar", key, false) ?? "")).ToList();
        Assert.Contains("Site.Account.SignIn", own);
        var missing = own.Where(key => ArabicLetter().IsMatch(registry.TryGet("en", key, false) ?? "")).Order().ToList();
        Assert.True(missing.Count == 0, "No English text for:\n" + string.Join('\n', missing));

        // The other way round: a text that exists only in English would show in Arabic pages.
        string[] applicationParts = ["Site.", "Db.Administration.", "Db.Audit.", "Db.Sales.", "Db.Texts.", "Enums.Sales.", "Forms.Texts.", "Columns.Texts.", "Permission.", "Navigation."];
        var onlyEnglish = keys.Except(own).Where(key => applicationParts.Any(part => key.StartsWith(part, StringComparison.Ordinal))).Order().ToList();
        Assert.True(onlyEnglish.Count == 0, "No Arabic text for:\n" + string.Join('\n', onlyEnglish));
    }

    /// <summary>Every page loads the texts for scripts, so they hold only what a script can ask for.</summary>
    [Fact]
    public async Task Scripts_get_every_text_that_they_name_and_not_those_of_the_server()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder!.FullName, "Lozema.slnx")))
            folder = folder.Parent;
        var modules = Path.Combine(folder.FullName, "examples", "Lozema.Admin", "Modules");
        var named = new HashSet<string>();
        foreach (var file in Directory.EnumerateFiles(modules, "*.ts*", SearchOption.AllDirectories))
            foreach (Match match in SiteGroup().Matches(await File.ReadAllTextAsync(file, TestContext.Current.CancellationToken)))
                named.Add(match.Groups[1].Value);
        Assert.Contains("Orders", named);
        Assert.Empty(named.Intersect(PageTexts.OnlyOnTheServer));

        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        var page = await browser.GetStringAsync(new Uri("/orders", UriKind.Relative), TestContext.Current.CancellationToken);
        var script = await browser.GetStringAsync(new Uri(TextScript().Match(page).Value, UriKind.Relative), TestContext.Current.CancellationToken);
        using var texts = TextsIn(script);
        var groups = texts.RootElement.GetProperty("Site").EnumerateObject().Select(group => group.Name).ToHashSet();
        Assert.Empty(named.Except(groups));
        Assert.Empty(groups.Intersect(PageTexts.OnlyOnTheServer));
        Assert.True(texts.RootElement.TryGetProperty("Db", out _));
    }

    /// <summary>The names of tables, fields and rights tell how the system is built. All three ask one after the other, so an answer kept for somebody else would show too.</summary>
    [Fact]
    public async Task Names_of_fields_and_rights_go_only_to_those_who_may_see_them()
    {
        using var administrator = await server.SignedInAsync(AdminServer.Administrator);
        var page = await administrator.GetStringAsync(new Uri("/orders", UriKind.Relative), TestContext.Current.CancellationToken);
        var address = new Uri(TextScript().Match(page).Value, UriKind.Relative);
        using var stranger = server.Browser();
        using var worker = await server.SignedInAsync(AdminServer.WithoutRights);

        using var all = TextsIn(await administrator.GetStringAsync(address, TestContext.Current.CancellationToken));
        Assert.True(all.RootElement.GetProperty("Db").TryGetProperty("Administration", out _));
        Assert.True(all.RootElement.TryGetProperty("Permission", out _));

        using var few = TextsIn(await worker.GetStringAsync(address, TestContext.Current.CancellationToken));
        Assert.False(few.RootElement.TryGetProperty("Db", out var fields) && fields.TryGetProperty("Administration", out _));
        Assert.False(few.RootElement.TryGetProperty("Permission", out _));

        using var none = TextsIn(await stranger.GetStringAsync(address, TestContext.Current.CancellationToken));
        Assert.All(["Db", "Columns", "Enums", "Permission"], part => Assert.False(none.RootElement.TryGetProperty(part, out _), part));
    }

    private static JsonDocument TextsIn(string script) => JsonDocument.Parse(script[(script.LastIndexOf(")({", StringComparison.Ordinal) + 2)..script.LastIndexOf(')')]);

    [Theory]
    [InlineData("ar", "22/12/2026", "22 ديسمبر 2026")]
    [InlineData("en", "22/12/2026", "22, 2026")]
    public void Dates_are_Gregorian_and_numbers_use_the_digits_0_to_9(string name, string date, string longDate)
    {
        var culture = LozemaCultures.All.Single(c => c.Name == name);
        var day = new DateTime(2026, 12, 22);
        Assert.Equal(date, day.ToString("d", culture));
        Assert.Contains(longDate, day.ToString("D", culture), StringComparison.Ordinal);
        Assert.Matches("^1.234.5$", 1234.5.ToString("N1", culture));
        Assert.Equal(DayOfWeek.Sunday, culture.DateTimeFormat.FirstDayOfWeek);
        Assert.IsType<GregorianCalendar>(culture.Calendar);
    }

    private static async Task<HttpResponseMessage> SwitchAsync(HttpClient browser, string language, string returnUrl)
    {
        var page = await browser.GetStringAsync(SignIn);
        using var form = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["language"] = language,
            ["returnUrl"] = returnUrl,
            ["__RequestVerificationToken"] = AdminServer.TokenIn(page),
        });
        return await browser.PostAsync(new Uri("/account/language", UriKind.Relative), form);
    }

    [GeneratedRegex(@"\p{IsArabic}")]
    private static partial Regex ArabicLetter();

    [GeneratedRegex(@"\bSite\.(\w+)\.")]
    private static partial Regex SiteGroup();

    [GeneratedRegex(@"/DynJS\.axd/LocalText\.Site\.[^""]+")]
    private static partial Regex TextScript();
}
