using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Dashboard;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-04.1: each figure equals the stored rows, for the days and the rights of the reader.</summary>
public sealed class DashboardTests(AdminServer server)
{
    private static readonly TimeZoneInfo Riyadh = TimeZoneInfo.FindSystemTimeZoneById("Asia/Riyadh");
    private static readonly TimeZoneInfo Cairo = TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");

    [Theory]
    [InlineData(7, 7, "2026-12-16", "2026-12-09")]
    [InlineData(30, 30, "2026-11-23", "2026-10-24")]
    [InlineData(90, 13, "2026-09-24", "2026-06-26")]
    [InlineData(365, 12, "2026-01-01", "2025-01-01")]
    public void A_period_ends_today_and_follows_the_one_before(int days, int parts, string first, string firstBefore)
    {
        var period = new FigurePeriod(days, new(2026, 12, 22), Riyadh);
        Assert.Equal((parts, parts), (period.Current.Count, period.Previous.Count));
        Assert.Equal((Day(first), new DateOnly(2026, 12, 22)), (period.Current[0].FirstDay, period.Current[^1].LastDay));
        Assert.Equal(Day(firstBefore), period.Previous[0].FirstDay);
        foreach (var half in new[] { period.Current, period.Previous })
            Assert.All(half.Zip(half.Skip(1)), pair => Assert.Equal((pair.First.LastDay.AddDays(1), pair.First.End), (pair.Second.FirstDay, pair.Second.Start)));
        Assert.Equal(new DateTime(2026, 12, 22, 21, 0, 0, DateTimeKind.Utc), period.Current[^1].End);
        // The month that is not over yet is compared with the same days of a year ago.
        Assert.Equal(days == 365 ? new DateOnly(2025, 12, 22) : Day(first).AddDays(-1), period.Previous[^1].LastDay);
    }

    [Theory]
    [InlineData("Africa/Cairo", "2026-04-23", "2026-04-22T22:00")]
    [InlineData("Africa/Cairo", "2026-04-24", "2026-04-23T22:00")] // No midnight on this day: the clock goes to 01:00.
    [InlineData("Africa/Cairo", "2026-04-25", "2026-04-24T21:00")]
    [InlineData("Africa/Cairo", "2026-10-30", "2026-10-29T22:00")] // The day before has 25 hours.
    [InlineData("America/Havana", "2026-11-01", "2026-11-01T04:00")] // Two midnights: the first.
    [InlineData("Asia/Riyadh", "2026-04-24", "2026-04-23T21:00")]
    public void A_day_begins_at_its_first_moment(string zone, string day, string start) =>
        Assert.Equal(DateTime.Parse(start, CultureInfo.InvariantCulture), FigurePeriod.StartOf(Day(day), TimeZoneInfo.FindSystemTimeZoneById(zone)));

    /// <summary>The figures of the services against the same question put to the database in another way, over the invented orders.</summary>
    [Fact]
    public async Task Every_figure_equals_the_stored_rows()
    {
        // Not the day of a change of the clock, and late enough in UTC to be the next day in Riyadh and Cairo.
        var now = new DateTimeOffset(DateTime.UtcNow.Date.AddHours(22.5), TimeSpan.Zero);
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host => host
            .UseEnvironment("Staging").ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("Database:AllowDemoData", "true")]))
            .ConfigureTestServices(services => services.AddSingleton(new DashboardFigures(new Clock(now)))));
        factory.Services.GetRequiredService<FirstAdministrator>().Create("test-first", null);
        var password = factory.Services.GetRequiredService<DemoData>().Add(null)!;
        // At the edges of today in Riyadh: 21:00 in UTC belongs to it, a second earlier does not.
        await database.ReadAsync<int>($"""
            INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId") VALUES
            ('حافة', '{now:yyyy-MM-dd}T20:59:59Z', 'confirmed', 'cash', 1000.01, now(), 0), ('حافة', '{now:yyyy-MM-dd}T21:00:00Z', 'confirmed', 'cash', 2000.02, now(), 0),
            ('حافة', '{now:yyyy-MM-dd}T21:00:00Z', 'cancelled', 'cash', 4000.04, now(), 0), ('حافة', '{now:yyyy-MM-dd}T21:00:00Z', 'new', 'cash', 8000.08, now(), 0)
            """);

        using var viewer = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        viewer.DefaultRequestHeaders.Add("Accept", "text/html");
        (await AdminServer.SignInAsync(viewer, "demo-viewer", password)).Dispose();

        foreach (var zone in new[] { Riyadh, Cairo, TimeZoneInfo.FindSystemTimeZoneById("America/New_York") })
            foreach (var days in FigurePeriod.Lengths)
            {
                var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, zone).DateTime);
                var first = days == 365 ? new DateOnly(today.Year, today.Month, 1).AddMonths(-11) : today.AddDays(1 - days);
                var (before, last) = days == 365 ? (first.AddYears(-1), today.AddYears(-1)) : (first.AddDays(-days), first.AddDays(-1));

                var sales = await AskAsync(viewer, "Dashboard/Sales", new { Days = days, TimeZone = zone.Id });
                Assert.Equal(await StoredAsync(first, today), Figures(sales.GetProperty("Current")));
                Assert.Equal(await StoredAsync(before, last), Figures(sales.GetProperty("Previous")));
                foreach (var point in sales.GetProperty("Points").EnumerateArray().Concat(sales.GetProperty("PreviousPoints").EnumerateArray()))
                    Assert.Equal(await StoredAsync(Day(point.GetProperty("FirstDay").GetString()!), Day(point.GetProperty("LastDay").GetString()!)), Figures(point));

                var top = (await AskAsync(viewer, "Dashboard/TopCategories", new { Days = days, TimeZone = zone.Id })).GetProperty("Categories").EnumerateArray()
                    .Select(c => $"{c.GetProperty("ArabicName").GetString()}={c.GetProperty("Total").GetDecimal().ToString("0.00", CultureInfo.InvariantCulture)}");
                Assert.Equal(await database.ReadAsync<string>($"""
                    SELECT coalesce(string_agg(name || '=' || total, '|' ORDER BY total DESC), '') FROM (
                        SELECT (SELECT "ArabicName" FROM "Categories" WHERE "CategoryId" = p."CategoryId") AS name, sum("Quantity" * l."Price") AS total
                        FROM "OrderLines" l JOIN "Products" p USING ("ProductId") WHERE "OrderId" IN (SELECT "OrderId" FROM "Orders" WHERE {Where(first, today)})
                        GROUP BY 1 ORDER BY 2 DESC LIMIT 6) t
                    """), string.Join('|', top));

                // An order that has gone further counts for every step before.
                var progress = await AskAsync(viewer, "Dashboard/Progress", new { Days = days, TimeZone = zone.Id });
                foreach (var (step, statuses) in new[] { ("Placed", "'new','confirmed','packing','shipped','done'"), ("Confirmed", "'confirmed','packing','shipped','done'"),
                    ("Packing", "'packing','shipped','done'"), ("Shipped", "'shipped','done'"), ("Delivered", "'done'") })
                    Assert.Equal(await database.ReadAsync<long>($"""SELECT count(*) FROM "Orders" WHERE {Within(first, today)} AND "Status" IN ({statuses})"""), progress.GetProperty(step).GetInt64());

                // The list behind the figure has as many orders, with drafts and the cancelled ones left out.
                object[] criteria = [new object[] { new object[] { new[] { "OrderDate" }, ">=", sales.GetProperty("Start").GetString()! }, "and",
                    new object[] { new[] { "OrderDate" }, "<", sales.GetProperty("End").GetString()! } }, "and", new object[] { new[] { "Status" }, "not in", new object[] { new object[] { "new", "cancelled" } } }];
                Assert.Equal(sales.GetProperty("Current").GetProperty("Orders").GetInt32(),
                    (await AskAsync(viewer, "Sales/Order/List", new { Criteria = criteria, Take = 1 })).GetProperty("TotalCount").GetInt32());

                string Within(DateOnly from, DateOnly to) => $"""
                    ("OrderDate" AT TIME ZONE '{zone.Id}')::date BETWEEN '{from:yyyy-MM-dd}' AND '{to:yyyy-MM-dd}'
                    """;
                string Where(DateOnly from, DateOnly to) => $"""
                    "Status" NOT IN ('new', 'cancelled') AND {Within(from, to)}
                    """;
                async Task<(long, decimal)> StoredAsync(DateOnly from, DateOnly to) => (
                    await database.ReadAsync<long>($"""SELECT count(*) FROM "Orders" WHERE {Where(from, to)}"""),
                    await database.ReadAsync<decimal>($"""SELECT coalesce(sum("Total"), 0) FROM "Orders" WHERE {Where(from, to)}"""));
            }

        var stock = await AskAsync(viewer, "Dashboard/Restock", new { });
        Assert.Equal(await database.ReadAsync<long>("""SELECT count(*) FROM "Products" WHERE "Status" = 'active'"""), stock.GetProperty("Active").GetInt64());
        var restock = stock.GetProperty("Products").GetInt32();
        Assert.Equal(await database.ReadAsync<long>("""
            SELECT count(*) FROM "Products" p JOIN (SELECT "ProductId", sum("OnHand" - "Reserved") AS "Available" FROM "WarehouseStock" GROUP BY 1) s USING ("ProductId")
            WHERE "Status" = 'active' AND ("Available" = 0 OR "Available" < "LowStockLimit")
            """), restock);
        Assert.Equal(restock, (await AskAsync(viewer, "Sales/Product/List", new { EqualityFilter = new { Status = "active", StockState = (string[])["low", "out"] }, Take = 1 }))
            .GetProperty("TotalCount").GetInt32());

        var counts = await AskAsync(viewer, "Sales/Order/CountByStatus", new { });
        Assert.Equal(524, counts.GetProperty("All").GetInt32());
        Assert.Equal(["new", "confirmed", "packing", "shipped", "done", "cancelled"], counts.GetProperty("Counts").EnumerateArray().Select(c => c.GetProperty("Status").GetString()));
        foreach (var count in counts.GetProperty("Counts").EnumerateArray())
            Assert.Equal(await database.ReadAsync<long>($"""SELECT count(*) FROM "Orders" WHERE "Status" = '{count.GetProperty("Status").GetString()}'"""), count.GetProperty("Orders").GetInt64());
    }

    [Fact]
    public async Task Each_part_needs_its_own_right_and_a_real_time_zone()
    {
        using var orders = await WithRightAsync("test-figures-orders", "Orders:All");
        using var products = await WithRightAsync("test-figures-products", "Products:View");
        using var nobody = await server.SignedInAsync(AdminServer.WithoutRights);
        using var stranger = server.Browser();
        var period = new { Days = 7, TimeZone = "Asia/Riyadh" };
        string[] parts = ["Dashboard/Sales", "Dashboard/TopCategories", "Dashboard/Restock", "Sales/Order/CountByStatus", "Dashboard/Progress"];

        Assert.Equal([true, false, false, true, true], await AllowedAsync(orders));
        Assert.Equal([false, false, true, false, false], await AllowedAsync(products));
        Assert.Equal([false, false, false, false, false], await AllowedAsync(nobody));
        Assert.Equal([false, false, false, false, false], await AllowedAsync(stranger));

        foreach (var wrong in new object[] { new { Days = 8, TimeZone = "Asia/Riyadh" }, new { Days = 7, TimeZone = "Mars/Base" }, new { Days = 7 }, new { Days = 7, TimeZone = "'; DROP TABLE x" } })
        {
            using var answer = await AdminServer.CallAsync(orders, "/Services/Dashboard/Sales", JsonSerializer.Serialize(wrong));
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        }

        async Task<List<bool>> AllowedAsync(HttpClient browser)
        {
            var allowed = new List<bool>();
            foreach (var part in parts)
            {
                using var answer = await AdminServer.CallAsync(browser, "/Services/" + part, JsonSerializer.Serialize(period));
                allowed.Add(answer.StatusCode == HttpStatusCode.OK);
            }
            return allowed;
        }
    }

    /// <summary>LZ-ADM-14. The arrangement belongs to one person, and holds no part that the person may not see.</summary>
    [Fact]
    public async Task Everyone_arranges_only_the_own_dashboard()
    {
        using var orders = await WithRightAsync("test-board-orders", "Orders:All");
        using var products = await WithRightAsync("test-board-products", "Products:View");
        Assert.Equal(["sales", "orders", "average", "chart", "latest", "status", "progress"], await AllowedAsync(orders));
        Assert.Equal(["restock", "enough"], await AllowedAsync(products));
        Assert.Null(await BoardAsync(orders));

        await AskAsync(orders, "Dashboard/SaveBoard", new { Parts = new[] { new { Key = "status", Size = 4 }, new { Key = "sales", Size = 1 } } });
        Assert.Equal("status:4 sales:1", await BoardAsync(orders));
        Assert.Null(await BoardAsync(products));
        await AskAsync(orders, "Dashboard/SaveBoard", new { Parts = Array.Empty<object>() });
        Assert.Equal("", await BoardAsync(orders));

        foreach (var wrong in new object[]
        {
            new[] { new { Key = "restock", Size = 2 } }, new[] { new { Key = "nothing", Size = 2 } }, new[] { new { Key = "sales", Size = 5 } }, new[] { new { Key = "sales", Size = 0 } },
            new[] { new { Key = "sales", Size = 1 }, new { Key = "sales", Size = 2 } }, new object?[] { null },
        })
        {
            using var answer = await AdminServer.CallAsync(orders, "/Services/Dashboard/SaveBoard", JsonSerializer.Serialize(new { Parts = wrong }));
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        }
        Assert.Equal("", await BoardAsync(orders));
        await AskAsync(orders, "Dashboard/SaveBoard", new { });
        Assert.Null(await BoardAsync(orders));

        // A right that is taken away takes its part along.
        await server.Database.ReadAsync<int>("""INSERT INTO "DashboardBoards" ("UserId", "Parts") SELECT "UserId", '[{"Key":"sales","Size":2},{"Key":"restock","Size":2}]' FROM "Users" WHERE "Username" = 'test-board-products'""");
        Assert.Equal("restock:2", await BoardAsync(products));

        static async Task<JsonElement> PageAsync(HttpClient browser)
        {
            var page = await browser.GetStringAsync(new Uri("/dashboard", UriKind.Relative), TestContext.Current.CancellationToken);
            return JsonDocument.Parse(page.Split("id=\"page-data\">")[1].Split("</script>")[0]).RootElement;
        }
        static async Task<List<string?>> AllowedAsync(HttpClient browser) => [.. (await PageAsync(browser)).GetProperty("Allowed").EnumerateArray().Select(key => key.GetString())];
        static async Task<string?> BoardAsync(HttpClient browser) => (await PageAsync(browser)).TryGetProperty("Board", out var board) && board.ValueKind == JsonValueKind.Array
            ? string.Join(' ', board.EnumerateArray().Select(part => $"{part.GetProperty("Key").GetString()}:{part.GetProperty("Size").GetInt32()}")) : null;
    }

    private static DateOnly Day(string text) => DateOnly.Parse(text[..10], CultureInfo.InvariantCulture);

    private static (long, decimal) Figures(JsonElement of) => (of.GetProperty("Orders").GetInt64(), of.GetProperty("Total").GetDecimal());

    private async Task<HttpClient> WithRightAsync(string username, string right)
    {
        server.AddPerson(username);
        using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>())
        {
            var id = connection.First<UserRow>(q => q.Select(UserRow.Fields.UserId).Where(UserRow.Fields.Username == username)).UserId;
            connection.Insert(new UserPermissionRow { UserId = id, PermissionKey = right, Granted = true });
        }
        return await server.SignedInAsync(username);
    }

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private sealed class Clock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
