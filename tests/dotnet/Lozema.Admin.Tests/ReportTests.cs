using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-05.3, LZ-ADM-13: the sums of the reports equal the stored orders.</summary>
public sealed class ReportTests(AdminServer server)
{
    [Fact]
    public async Task Every_sum_equals_the_stored_rows()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host => host
            .UseEnvironment("Staging").ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("Database:AllowDemoData", "true")])));
        factory.Services.GetRequiredService<FirstAdministrator>().Create("test-first", null);
        var password = factory.Services.GetRequiredService<DemoData>().Add(null)!;
        // At the edges of a day in Riyadh, one of them cancelled and one a draft. A line of a product that is gone belongs to the report too.
        await database.ReadAsync<int>("""
            INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId") VALUES
            ('حافة', '2024-03-09T20:59:59Z', 'confirmed', 'cash', 1000.01, now(), 0), ('حافة', '2024-03-09T21:00:00Z', 'confirmed', 'cash', 2000.02, now(), 0),
            ('حافة', '2024-03-10T20:59:59Z', 'cancelled', 'card', 4000.04, now(), 0), ('حافة', '2024-03-10T21:00:00Z', 'confirmed', 'cash', 8000.08, now(), 0),
            ('حافة', '2024-03-09T21:00:00Z', 'new', 'cash', 16000.16, now(), 0);
            INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", NULL, 3, 1.25 FROM "Orders" WHERE "CustomerName" = 'حافة'
            """);

        using var viewer = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        viewer.DefaultRequestHeaders.Add("Accept", "text/html");
        (await AdminServer.SignInAsync(viewer, "demo-viewer", password)).Dispose();

        var one = await RowsAsync("Orders", "2024-03-10", "2024-03-10", false);
        Assert.Equal(["2024-03-10 confirmed cash 1 2000.02"], one.Select(r => $"{Text(r, "Day")} {Text(r, "Status")} {Text(r, "Payment")} {r.GetProperty("Orders")} {Money(r, "Total")}"));
        Assert.Equal(6000.06m, (await RowsAsync("Orders", "2024-03-10", "2024-03-10", true)).Sum(r => r.GetProperty("Total").GetDecimal()));
        var gone = Assert.Single(await RowsAsync("Products", "2024-03-10", "2024-03-11", false));
        Assert.Equal(("2024-03", 2, 6, 7.50m), (Text(gone, "Month"), gone.GetProperty("Lines").GetInt32(), gone.GetProperty("Quantity").GetInt32(), gone.GetProperty("Amount").GetDecimal()));
        Assert.False(gone.TryGetProperty("ProductId", out var id) && id.ValueKind != JsonValueKind.Null);

        foreach (var cancelled in new[] { false, true })
        {
            const string from = "2024-01-01", to = "2030-12-31";
            var where = cancelled ? """o."Status" <> 'new'""" : """o."Status" NOT IN ('new', 'cancelled')""";
            var orders = await RowsAsync("Orders", from, to, cancelled);
            Assert.Equal(await database.ReadAsync<string>($"""
                SELECT string_agg(concat_ws(' ', "Status", "Payment", n, total), '|' ORDER BY "Status" COLLATE "C", "Payment" COLLATE "C") FROM (
                    SELECT "Status", "Payment", count(*) AS n, sum("Total") AS total FROM "Orders" o WHERE {where} GROUP BY 1, 2) t
                """), string.Join('|', orders.GroupBy(r => (Text(r, "Status"), Text(r, "Payment"))).OrderBy(g => g.Key.Item1, StringComparer.Ordinal).ThenBy(g => g.Key.Item2, StringComparer.Ordinal)
                    .Select(g => $"{g.Key.Item1} {g.Key.Item2} {g.Sum(r => r.GetProperty("Orders").GetInt32())} {g.Sum(r => r.GetProperty("Total").GetDecimal()).ToString("0.00", CultureInfo.InvariantCulture)}")));

            var products = await RowsAsync("Products", from, to, cancelled);
            Assert.Equal(await database.ReadAsync<string>($"""
                SELECT concat_ws(' ', count(*), sum("Quantity"), sum("Quantity" * "Price")) FROM "OrderLines" JOIN "Orders" o USING ("OrderId") WHERE {where}
                """), $"{products.Sum(r => r.GetProperty("Lines").GetInt32())} {products.Sum(r => r.GetProperty("Quantity").GetInt32())} {products.Sum(r => r.GetProperty("Amount").GetDecimal()).ToString("0.00", CultureInfo.InvariantCulture)}");
        }

        async Task<List<JsonElement>> RowsAsync(string report, string from, string to, bool cancelled)
        {
            using var answer = await AdminServer.CallAsync(viewer, "/Services/Reports/" + report, JsonSerializer.Serialize(new { From = from, To = to, TimeZone = "Asia/Riyadh", WithCancelled = cancelled }));
            var body = await answer.Content.ReadAsStringAsync();
            Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
            return [.. JsonDocument.Parse(body).RootElement.GetProperty("Rows").EnumerateArray()];
        }
    }

    [Fact]
    public async Task Each_report_needs_its_rights_and_real_days()
    {
        using var orders = await server.WithRightsAsync("test-reports-orders", "Orders:All");
        using var both = await server.WithRightsAsync("test-reports-both", "Orders:All", "Products:View");
        using var products = await server.WithRightsAsync("test-reports-products", "Products:View");
        using var nobody = await server.SignedInAsync(AdminServer.WithoutRights);
        using var stranger = server.Browser();
        var good = new { From = "2026-12-01", To = "2026-12-31", TimeZone = "Asia/Riyadh" };
        Assert.Equal([true, false], await AllowedAsync(orders));
        Assert.Equal([true, true], await AllowedAsync(both));
        Assert.Equal([false, false], await AllowedAsync(products));
        Assert.Equal([false, false], await AllowedAsync(nobody));
        Assert.Equal([false, false], await AllowedAsync(stranger));

        foreach (var wrong in new object[]
        {
            new { good.From, good.To }, new { good.From, good.To, TimeZone = "Mars/Base" }, new { good.From, good.To, TimeZone = "Arab Standard Time" },
            new { good.From, good.TimeZone }, new { From = "2026-12-31", To = "2026-12-01", good.TimeZone }, new { From = "0001-01-01", To = "9999-12-31", good.TimeZone },
        })
        {
            using var answer = await AdminServer.CallAsync(both, "/Services/Reports/Orders", JsonSerializer.Serialize(wrong));
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        }

        async Task<List<bool>> AllowedAsync(HttpClient browser)
        {
            var allowed = new List<bool>();
            foreach (var report in new[] { "Orders", "Products" })
            {
                using var answer = await AdminServer.CallAsync(browser, "/Services/Reports/" + report, JsonSerializer.Serialize(good));
                allowed.Add(answer.StatusCode == HttpStatusCode.OK);
            }
            return allowed;
        }
    }

    private static string? Text(JsonElement row, string name) => row.GetProperty(name).GetString();

    private static string Money(JsonElement row, string name) => row.GetProperty(name).GetDecimal().ToString("0.00", CultureInfo.InvariantCulture);
}
