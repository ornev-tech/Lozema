using System.Collections.Concurrent;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The usage report leaves only with a consent, holds only what the page showed, and nothing depends on it.</summary>
public sealed class UsageReportTests(AdminServer shared)
{
    private const string Page = "/settings/usage-report";
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Without_a_receiver_nothing_can_be_agreed_to_or_sent()
    {
        using var admin = await shared.SignedInAsync(AdminServer.Administrator);
        Assert.DoesNotContain("name=\"IsOn\"", await admin.GetStringAsync(new Uri(Page, UriKind.Relative), Now), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.BadRequest, (await SaveAsync(admin, "https://somebody.example.com/")).Status);
        var report = shared.Services.GetRequiredService<UsageReport>();
        Assert.False(new UsageReportJob(report).IsOn);
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.False(report.Read().IsOn);
        Assert.Null(report.Read().Installation);
    }

    [Theory]
    [InlineData("http://reports.example.com/"), InlineData("ftp://reports.example.com/"), InlineData("/reports"), InlineData("")]
    public void An_address_without_protection_is_no_receiver(string address) => Assert.Null(new UsageReportOptions { Address = address }.Receiver);

    [Fact]
    public async Task Only_a_consent_lets_a_report_out_and_it_holds_what_the_page_showed()
    {
        await using var receiver = await Receiver.StartAsync();
        await using var server = await StartAsync(receiver.Address);
        var report = server.Services.GetRequiredService<UsageReport>();
        using var admin = await server.SignedInAsync(AdminServer.Administrator);

        // Looking, a wrong password and a wrong country are no consent.
        await admin.GetStringAsync(new Uri(Page, UriKind.Relative), Now);
        Assert.Equal(HttpStatusCode.BadRequest, (await SaveAsync(admin, receiver.Address, password: "wrong")).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SaveAsync(admin, receiver.Address, country: "K1")).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SaveAsync(admin, "https://other.example.com/")).Status);
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Empty(receiver.Got);

        Assert.Equal(HttpStatusCode.OK, (await SaveAsync(admin, receiver.Address)).Status);
        await admin.GetStringAsync(new Uri(Page, UriKind.Relative), Now);
        Assert.Empty(receiver.Got);
        // One person in two browsers is one account. Another one came two days ago, and a third long before.
        using var second = await server.SignedInAsync(AdminServer.Administrator);
        await SeenAsync(server, "usage-days", 2);
        await SeenAsync(server, "usage-months", 40);
        var shown = WebUtility.HtmlDecode(await admin.GetStringAsync(new Uri(Page, UriKind.Relative), Now));
        Assert.Equal(1, await report.SendAsync(Now));
        var sent = Assert.Single(receiver.Got);
        Assert.Contains(sent, shown, StringComparison.Ordinal);

        using var content = JsonDocument.Parse(sent);
        var root = content.RootElement;
        Assert.Equal(["kind", "installation", "version", "accounts"], root.EnumerateObject().Select(one => one.Name));
        Assert.Equal((1, 2), (root.GetProperty("accounts").GetProperty("day").GetInt32(), root.GetProperty("accounts").GetProperty("month").GetInt32()));
        Assert.Equal(["day", "month"], root.GetProperty("accounts").EnumerateObject().Select(one => one.Name));
        Assert.NotNull(report.Read().SentDate);

        // More is added only by choice.
        Assert.Equal(HttpStatusCode.OK, (await SaveAsync(admin, receiver.Address, country: "sa", withModules: true)).Status);
        Assert.Equal(1, await report.SendAsync(Now));
        using var more = JsonDocument.Parse(receiver.Got.Last());
        Assert.Equal(["kind", "installation", "version", "accounts", "modules", "country"], more.RootElement.EnumerateObject().Select(one => one.Name));
        Assert.Equal("SA", more.RootElement.GetProperty("country").GetString());
        Assert.Equal(root.GetProperty("installation").GetGuid(), more.RootElement.GetProperty("installation").GetGuid());
        Assert.Equal(2, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Settings.UsageReport' """));
    }

    [Fact]
    public async Task Withdrawing_ends_it_at_once_and_forgets_the_number()
    {
        await using var receiver = await Receiver.StartAsync();
        await using var server = await StartAsync(receiver.Address);
        var report = server.Services.GetRequiredService<UsageReport>();
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        await SaveAsync(admin, receiver.Address, country: "SA", withModules: true);
        var number = report.Read().Installation!.Value;
        Assert.Equal(1, await report.SendAsync(Now));

        var (status, page) = await SaveAsync(admin, receiver.Address, isOn: false);
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Contains(number.ToString(), page, StringComparison.Ordinal);
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Single(receiver.Got);
        var row = report.Read();
        Assert.Equal((false, false, null, null, null, null), (row.IsOn, row.WithModules, row.Country, row.AgreedAddress, row.Installation, row.SentDate));
        Assert.DoesNotContain(number.ToString(), await admin.GetStringAsync(new Uri(Page, UriKind.Relative), Now), StringComparison.Ordinal);

        Assert.Equal(0, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "Changes"::text LIKE '%{number}%'"""));

        // Whoever agrees again is a new installation to the receiver.
        await SaveAsync(admin, receiver.Address);
        Assert.NotEqual(number, report.Read().Installation);
    }

    [Fact]
    public async Task A_consent_holds_for_one_receiver_and_one_content()
    {
        await using var first = await Receiver.StartAsync();
        await using var other = await Receiver.StartAsync();
        await using var server = await StartAsync(first.Address);
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        await SaveAsync(admin, first.Address);
        var number = server.Services.GetRequiredService<UsageReport>().Read().Installation;

        // The owner of the server writes another address into the settings and starts it again.
        await using var moved = AdminServer.For(server.Database.ConnectionString, migrate: false, new Dictionary<string, string?> { ["UsageReport:Address"] = other.Address });
        var report = moved.Services.GetRequiredService<UsageReport>();
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Empty(other.Got);
        report.Agree(false, null);
        Assert.NotEqual(number, report.Read().Installation);
        Assert.Equal(1, await report.SendAsync(Now));

        // A version that sends something else.
        await server.Database.ReadAsync<int>("""UPDATE "UsageReport" SET "AgreedKind" = 'lozema-usage-0'""");
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Single(other.Got);
        Assert.Empty(first.Got);
    }

    [Fact]
    public async Task A_receiver_that_fails_or_points_elsewhere_changes_nothing()
    {
        await using var elsewhere = await Receiver.StartAsync();
        await using var receiver = await Receiver.StartAsync();
        await using var server = await StartAsync(receiver.Address);
        var report = server.Services.GetRequiredService<UsageReport>();
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        await SaveAsync(admin, receiver.Address);

        receiver.Answer = context => { context.Response.StatusCode = 307; context.Response.Headers.Location = elsewhere.Address; };
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Empty(elsewhere.Got);
        Assert.Contains("307", report.Read().Problem, StringComparison.Ordinal);
        Assert.Null(report.Read().SentDate);

        await receiver.DisposeAsync();
        Assert.Equal(0, await report.SendAsync(Now));
        Assert.Contains("does not answer", report.Read().Problem, StringComparison.Ordinal);
        foreach (var page in new[] { "/dashboard", "/orders", "/settings", Page })
        {
            using var answer = await admin.GetAsync(new Uri(page, UriKind.Relative), Now);
            Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        }
    }

    [Fact]
    public async Task Only_those_with_the_right_see_and_decide()
    {
        using var stranger = await shared.SignedInAsync(AdminServer.WithoutRights);
        using var page = await stranger.GetAsync(new Uri(Page, UriKind.Relative), Now);
        Assert.Equal(HttpStatusCode.Forbidden, page.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SaveAsync(stranger, "", isOn: false)).Status);
    }

    private static async Task<AdminServer> StartAsync(string address)
    {
        var server = new AdminServer { Settings = new Dictionary<string, string?> { ["UsageReport:Address"] = address } };
        await server.InitializeAsync();
        return server;
    }

    private static async Task SeenAsync(AdminServer server, string username, int daysAgo)
    {
        server.AddPerson(username);
        await server.Database.ReadAsync<int>($"""
            INSERT INTO "Sessions" ("SessionId", "UserId", "CreatedDate", "LastSeenDate")
            SELECT '{username}', "UserId", now() - interval '{daysAgo} days', now() - interval '{daysAgo} days' FROM "Users" WHERE "Username" = '{username}'
            """);
    }

    private static async Task<(HttpStatusCode Status, string Page)> SaveAsync(HttpClient browser, string receiver, bool isOn = true, bool withModules = false, string country = "", string? password = null)
    {
        using var answer = await AdminServer.PostAsync(browser, Page, ("IsOn", isOn ? "true" : "false"), ("WithModules", withModules ? "true" : "false"), ("Country", country),
            ("Receiver", receiver), ("current", password ?? AdminServer.Password));
        return (answer.StatusCode, WebUtility.HtmlDecode(await answer.Content.ReadAsStringAsync(Now)));
    }

    /// <summary>What a receiver has to be: something that takes a POST and answers 2xx.</summary>
    private sealed class Receiver(WebApplication app) : IAsyncDisposable
    {
        public ConcurrentQueue<string> Got { get; } = [];
        public Action<HttpContext>? Answer { get; set; }
        public string Address { get; private set; } = "";

        public static async Task<Receiver> StartAsync()
        {
            var builder = WebApplication.CreateSlimBuilder();
            builder.Logging.ClearProviders();
            builder.WebHost.UseUrls("http://127.0.0.1:0");
            var app = builder.Build();
            var receiver = new Receiver(app);
            app.MapPost("/reports", async (HttpContext context) =>
            {
                using var reader = new StreamReader(context.Request.Body);
                var text = await reader.ReadToEndAsync();
                if (receiver.Answer is { } answer)
                    answer(context);
                else
                    receiver.Got.Enqueue(text);
            });
            await app.StartAsync();
            receiver.Address = app.Urls.Single() + "/reports";
            return receiver;
        }

        public ValueTask DisposeAsync() => app.DisposeAsync();
    }
}
