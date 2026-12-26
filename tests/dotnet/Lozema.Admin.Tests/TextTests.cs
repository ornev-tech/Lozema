using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Texts;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Abstractions;
using Serenity.Localization;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-03.2, on a server of its own, because every page of a server shares the texts.</summary>
public sealed partial class TextTests : IAsyncLifetime
{
    private const string SignIn = "Site.Account.SignIn";
    private const string NewRecord = "Controls.EntityGrid.NewButton";
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private TestDatabase database = null!;
    private WebApplicationFactory<Program> server = null!;
    private HttpClient admin = null!;

    public async ValueTask InitializeAsync()
    {
        database = await TestDatabase.CreateAsync();
        server = AdminServer.For(database.ConnectionString, migrate: true);
        server.Services.GetRequiredService<FirstAdministrator>().Create(AdminServer.Administrator, AdminServer.Password);
        admin = Browser(server);
        using var answer = await AdminServer.SignInAsync(admin, AdminServer.Administrator, AdminServer.Password);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
    }

    public async ValueTask DisposeAsync()
    {
        admin.Dispose();
        await server.DisposeAsync();
        await database.DisposeAsync();
    }

    [Fact]
    public async Task A_missing_text_shows_Arabic_and_is_recorded()
    {
        LoseEnglish(SignIn);
        var before = await ListAsync(new { Missing = "en" });
        Assert.Equal(1, (int)before["MissingEnglish"]!);
        Assert.Equal(0, (int)before["MissingArabic"]!);
        Assert.Equal(SignIn, (string)Assert.Single(before["Entities"]!.AsArray())!["Key"]!);

        Assert.Contains("<h1>تسجيل الدخول</h1>", await SignInPageAsync("en"), StringComparison.Ordinal);
        Assert.Contains("<h1>تسجيل الدخول</h1>", await SignInPageAsync("en"), StringComparison.Ordinal);
        await Eventually(async () => await database.ReadAsync<long>($"""SELECT count(*) FROM "MissingTexts" WHERE "LanguageId" = 'en' AND "TextKey" = '{SignIn}'""") == 1);
        Assert.Equal(1, await database.ReadAsync<long>("""SELECT count(*) FROM "MissingTexts" """));
        Assert.NotNull((await ItemAsync(SignIn))["MissingSince"]);

        // Writing it ends the gap, and taking it back opens it again.
        await SaveAsync(SignIn, new { English = "Come in" });
        Assert.Contains("<h1>Come in</h1>", await SignInPageAsync("en"), StringComparison.Ordinal);
        Assert.Equal(0, (int)(await ListAsync(new { }))["MissingEnglish"]!);
        Assert.Equal(0, await database.ReadAsync<long>("""SELECT count(*) FROM "MissingTexts" """));

        await SaveAsync(SignIn, new { English = "" });
        await SignInPageAsync("en");
        await Eventually(async () => await database.ReadAsync<long>("""SELECT count(*) FROM "MissingTexts" """) == 1);
    }

    /// <summary>QA-05.1. The texts of the framework count too: they appear in messages and on the page of texts.</summary>
    [Fact]
    public async Task No_text_names_another_product()
    {
        var all = (await ListAsync(new { Take = 0 }))["Entities"]!.AsArray();
        Assert.True(all.Count > 900, $"Only {all.Count} texts");
        Assert.DoesNotContain(all.SelectMany(text => new[] { (string?)text!["Arabic"] ?? "", (string?)text["English"] ?? "" }), text => OtherProduct().IsMatch(text));
    }

    [Fact]
    public async Task A_saved_text_is_shown_at_once_survives_a_restart_and_can_be_taken_back()
    {
        await SaveAsync(SignIn, new { Arabic = " الدخول إلى النظام ", English = "Open the system" });
        Assert.Contains("<h1>الدخول إلى النظام</h1>", await SignInPageAsync("ar"), StringComparison.Ordinal);
        Assert.Contains("<h1>Open the system</h1>", await SignInPageAsync("en"), StringComparison.Ordinal);
        var item = await ItemAsync(SignIn);
        Assert.Equal(("تسجيل الدخول", "Sign in", true, true), ((string)item["ShippedArabic"]!, (string)item["ShippedEnglish"]!, (bool)item["ArabicSaved"]!, (bool)item["EnglishSaved"]!));

        await using (var restarted = AdminServer.For(database.ConnectionString, migrate: false))
        {
            using var browser = Browser(restarted);
            Assert.Contains("<h1>الدخول إلى النظام</h1>", WebUtility.HtmlDecode(await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative), Cancel)), StringComparison.Ordinal);
        }

        await SaveAsync(SignIn, new { Arabic = "" });
        Assert.Contains("<h1>تسجيل الدخول</h1>", await SignInPageAsync("ar"), StringComparison.Ordinal);
        Assert.Contains("<h1>Open the system</h1>", await SignInPageAsync("en"), StringComparison.Ordinal);
        // The text that comes with the application is not kept as a saved one.
        await SaveAsync(SignIn, new { English = "Sign in" });
        Assert.Equal(0, await database.ReadAsync<long>("""SELECT count(*) FROM "SavedTexts" """));
        Assert.Equal(["Insert", "Insert", "Delete", "Delete"], (await database.ReadAsync<string>(
            """SELECT string_agg("Action", ',' ORDER BY "AuditEntryId") FROM "AuditEntries" WHERE "RecordType" = 'Texts.SavedText' """))!.Split(','));
    }

    [Theory]
    [InlineData(NewRecord, "سجل جديد", "{0}")]
    [InlineData(NewRecord, "جديد {0} {1}", "{0}")]
    [InlineData(NewRecord, "جديد {0} {", "{0}")]
    [InlineData(SignIn, "الدخول {0}", "رموزًا")]
    [InlineData(SignIn, "<b>الدخول</b>", "HTML")]
    [InlineData("Site.Unknown", "نص", "غير موجود")]
    public async Task A_text_that_would_break_a_page_is_refused(string key, string text, string reason)
    {
        using var answer = await UpdateAsync(key, new { Arabic = text });
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        Assert.Contains(reason, (string)JsonNode.Parse(await answer.Content.ReadAsStringAsync(Cancel))!["Error"]!["Message"]!, StringComparison.Ordinal);
        Assert.Equal(0, await database.ReadAsync<long>("""SELECT count(*) FROM "SavedTexts" """));
    }

    [Theory]
    [InlineData("<b>احفظ</b> الطلب", true)]
    [InlineData("احفظ الطلب", true)]
    [InlineData("الكمية < 5", true)]
    [InlineData("<a href=\"/orders\">الطلبات</a>", true)]
    [InlineData("<script>alert(1)</script>", false)]
    [InlineData("<b onclick=\"alert(1)\">احفظ</b>", false)]
    [InlineData("<a href=\"javascript:alert(1)\">الطلبات</a>", false)]
    [InlineData("<img src=x onerror=alert(1)>", false)]
    [InlineData("<img src=x onerror=alert(1) ", false)]
    [InlineData("<scr<b>ipt>alert(1)</scr</b>ipt>", false)]
    [InlineData("<b/onclick=alert(1)>احفظ</b>", false)]
    public void A_text_holds_only_the_tags_of_the_shipped_text(string text, bool allowed) =>
        Assert.Equal(allowed, TextRules.Refuse(text, "<b>Save</b> the order, see <a href=\"/orders\">orders</a>", NullTextLocalizer.Instance) is null);

    [Fact]
    public async Task A_refused_language_leaves_the_other_unchanged_too()
    {
        using var answer = await UpdateAsync(NewRecord, new { Arabic = "إضافة {0}", English = "Add" });
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        Assert.Equal("جديد {0}", (string)(await ItemAsync(NewRecord))["Arabic"]!);
    }

    [Fact]
    public async Task The_list_searches_with_the_Arabic_rules_and_filters()
    {
        var found = await ListAsync(new { ContainsText = "تسجيل دخول", Take = 5 });
        Assert.InRange((int)found["TotalCount"]!, 1, 50);
        Assert.InRange((int)found["AllTexts"]!, 500, 5000);
        Assert.InRange(found["Entities"]!.AsArray().Count, 1, 5);
        Assert.All((await ListAsync(new { ContainsText = "الادوار" }))["Entities"]!.AsArray(), item => Assert.Contains("دوار", item!.ToJsonString(Readable), StringComparison.Ordinal));
        Assert.Contains((await ListAsync(new { ContainsText = "sign EnTityGrid" }))["Entities"]!.AsArray().Concat((await ListAsync(new { ContainsText = "newbutton" }))["Entities"]!.AsArray()),
            item => (string)item!["Key"]! == NewRecord);

        Assert.Empty((await ListAsync(new { Saved = true }))["Entities"]!.AsArray());
        await SaveAsync(NewRecord, new { English = "Add {0}" });
        Assert.Equal(NewRecord, (string)Assert.Single((await ListAsync(new { Saved = true }))["Entities"]!.AsArray())!["Key"]!);
    }

    [Fact]
    public async Task The_screen_loads_with_every_file_it_names()
    {
        var page = await admin.GetStringAsync(new Uri("/texts", UriKind.Relative), Cancel);
        var files = FileOf().Matches(page).Select(m => WebUtility.HtmlDecode(m.Groups[1].Value)).ToList();
        Assert.Contains(files, file => file.StartsWith("/pages/Texts/TextPage.js", StringComparison.Ordinal));
        Assert.Contains(files, file => file.StartsWith("/_content/Lozema.Bridge/framework-rtl.css", StringComparison.Ordinal));
        foreach (var file in files.Concat(["/DynamicData/Form.Texts.Text", "/DynamicData/Columns.Texts.Text"]))
        {
            using var answer = await admin.GetAsync(new Uri(file, UriKind.Relative), Cancel);
            Assert.True(answer.IsSuccessStatusCode, $"{file}: {answer.StatusCode}");
        }

        using var visitor = Browser(server);
        using var refused = await visitor.GetAsync(new Uri("/texts", UriKind.Relative), Cancel);
        Assert.Equal(HttpStatusCode.Redirect, refused.StatusCode);
        using var form = await visitor.GetAsync(new Uri("/DynamicData/Form.Texts.Text", UriKind.Relative), Cancel);
        Assert.False(form.IsSuccessStatusCode);
    }

    [GeneratedRegex("<(?:script|link)[^>]*(?:src|href)=\"(/[^\"]+\\.(?:js|css|axd)[^\"]*)\"")]
    private static partial Regex FileOf();

    private static readonly JsonSerializerOptions Readable = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static HttpClient Browser(WebApplicationFactory<Program> of) =>
        of.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

    /// <summary>As after an update that brought a text in Arabic only.</summary>
    private void LoseEnglish(string key)
    {
        var all = ((IGetAllTexts)server.Services.GetRequiredService<ILocalTextRegistry>()).GetAllTexts(false);
        all.Remove(new(LocalText.InvariantLanguageID, key));
        all.Remove(new("en", key));
    }

    private async Task<string> SignInPageAsync(string language)
    {
        using var browser = Browser(server);
        browser.DefaultRequestHeaders.Add("Cookie", $"{LozemaLanguage.CookieName}={language}");
        return WebUtility.HtmlDecode(await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative), Cancel));
    }

    private async Task<JsonNode> ListAsync(object request)
    {
        using var answer = await AdminServer.CallAsync(admin, "/Services/Texts/Text/List", JsonSerializer.Serialize(request));
        var text = await answer.Content.ReadAsStringAsync(Cancel);
        Assert.True(answer.IsSuccessStatusCode, text);
        return JsonNode.Parse(text)!;
    }

    private async Task<JsonNode> ItemAsync(string key)
    {
        using var answer = await AdminServer.CallAsync(admin, "/Services/Texts/Text/Retrieve", JsonSerializer.Serialize(new { EntityId = key }));
        return JsonNode.Parse(await answer.Content.ReadAsStringAsync(Cancel))!["Entity"]!;
    }

    private Task<HttpResponseMessage> UpdateAsync(string key, object texts) =>
        AdminServer.CallAsync(admin, "/Services/Texts/Text/Update", JsonSerializer.Serialize(new { EntityId = key, Entity = texts }));

    private async Task SaveAsync(string key, object texts)
    {
        using var answer = await UpdateAsync(key, texts);
        Assert.True(answer.IsSuccessStatusCode, await answer.Content.ReadAsStringAsync(Cancel));
    }

    private static async Task Eventually(Func<Task<bool>> holds)
    {
        for (var i = 0; i < 50 && !await holds(); i++)
            await Task.Delay(100, Cancel);
        Assert.True(await holds());
    }

    [GeneratedRegex("Serenity|Serene|StartSharp|Amazon|Shopify|Polaris|Carbon|Fiori|سيرينتي|سيرينيتي|أمازون|شوبيفاي", RegexOptions.IgnoreCase)]
    private static partial Regex OtherProduct();
}
