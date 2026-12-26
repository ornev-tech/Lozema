using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Encodings.Web;
using System.Text.Json;
using Lozema.AspNetCore.Search;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Nothing else runs beside it, because it measures time.</summary>
[CollectionDefinition(nameof(MeasuresTime), DisableParallelization = true)]
public sealed class MeasuresTime;

/// <summary>
/// QA-03.1: the queries of the pages on 200,000 rows each of products, their stock, orders (with 400,000 lines), people, audit entries and stock movements, against the limits
/// of study/v1/results/quality-plan.md. The times are those of the database driver, for the statements that the services really send.
/// </summary>
[Collection(nameof(MeasuresTime))]
public sealed class ManyRowsTests(AdminServer first, ITestOutputHelper output)
{
    private const int Rows = 200_000;
    private const int Rounds = 5;
    /// <summary>For 95 of 100 requests.</summary>
    private const double Limit = 100;
    /// <summary>For every request: a list may take one second from the click to the rows.</summary>
    private const double Longest = 1000;

    private static readonly JsonSerializerOptions Readable = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    [Fact]
    public async Task Queries_stay_fast_with_200_000_rows()
    {
        Assert.NotNull(first);
        await using var server = new AdminServer();
        await server.InitializeAsync();
        await FillAsync(server.Database);
        using var browser = await server.SignedInAsync(AdminServer.Administrator);

        var statements = new ConcurrentQueue<Activity>();
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name == "Npgsql",
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllData,
            ActivityStopped = statements.Enqueue,
        };
        ActivitySource.AddActivityListener(listener);

        var seen = new List<(string Request, double Time)>();
        // The first round fills the caches of the application and of the database.
        for (var round = 0; round <= Rounds; round++)
            foreach (var (service, request) in Requests())
            {
                var body = JsonSerializer.Serialize(request, Readable);
                statements.Clear();
                using var answer = await AdminServer.CallAsync(browser, $"/Services/{service}", body);
                Assert.True(answer.IsSuccessStatusCode, $"{service} {body}: {await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)}");
                Assert.NotEmpty(statements);
                if (round > 0)
                    seen.Add(($"{service} {body}", statements.Sum(statement => statement.Duration.TotalMilliseconds)));
            }

        foreach (var request in seen.GroupBy(x => x.Request).OrderByDescending(x => x.Max(y => y.Time)))
            output.WriteLine($"{string.Join(' ', request.Select(x => x.Time.ToString("0", System.Globalization.CultureInfo.InvariantCulture))),-24} ms  {request.Key}");
        var times = seen.Select(x => x.Time).Order().ToList();
        var most = times[(int)Math.Ceiling(times.Count * 0.95) - 1];
        output.WriteLine($"95% of {times.Count} requests: at most {most:0} ms. The slowest: {times[^1]:0} ms.");
        Assert.True(most <= Limit, $"95% of the requests need up to {most:0} ms in the database, the limit is {Limit} ms.");
        Assert.True(times[^1] <= Longest, $"The slowest request needs {times[^1]:0} ms in the database, the limit is {Longest} ms.");
    }

    /// <summary>What the pages ask: how they open, every column that can be sorted both ways, searches, filters and figures.</summary>
    private static IEnumerable<(string Service, object Request)> Requests()
    {
        (string Service, string[] Columns, string[] Sorted, string[] Typed, object[] Filters)[] lists =
        [
            ("Sales/Product", ["ArabicName", "Code", "CategoryArabicName", "Price", "Available", "StockState", "Status", "LastChanged"],
                ["ArabicName", "Code", "CategoryArabicName", "Price", "Available", "Status", "LastChanged"],
                ["قميص", "قميص احمر", "ZZ-1234", "لا يوجد", "ق"], [new { Status = "draft" }, new { StockState = "low" }]),
            ("Sales/Order", ["OrderId", "CustomerName", "OrderDate", "Status", "LineCount", "Total"],
                ["OrderId", "CustomerName", "OrderDate", "Status", "LineCount", "Total"],
                ["أحمد", "احمد الحربي", "12345", "لا يوجد", "ع"], [new { Status = "new" }]),
            ("Administration/User", ["Username", "DisplayName", "Email", "RoleNames", "LastSignIn", "IsActive"],
                ["Username", "DisplayName", "Email", "RoleNames", "LastSignIn", "IsActive"],
                ["أحمد", "ايمان 12", "many-1234", "لا يوجد", "ا"], [new { IsActive = 0 }]),
            ("Inventory/StockMovement", ["Time", "Kind", "ProductCode", "ProductName", "OnHandChange", "Username"],
                ["Time", "Kind", "ProductCode", "ProductName"],
                ["قميص", "قميص احمر", "ZZ-1234", "لا يوجد", "ق"], [new { Kind = "count" }]),
            ("Audit/AuditEntry", ["Time", "Username", "Action", "RecordType", "RecordName", "Changes"],
                ["Time", "Username", "Action", "RecordType", "RecordName"],
                ["قميص", "test-sara", "12345", "لا يوجد", "ق"], [new { Action = "delete" }]),
        ];
        foreach (var (service, columns, sorted, typed, filters) in lists)
        {
            yield return ($"{service}/List", new { Take = 100, IncludeColumns = columns });
            foreach (var filter in filters)
                yield return ($"{service}/List", new { Take = 100, IncludeColumns = columns, EqualityFilter = filter });
            foreach (var skip in new[] { 100, 1000, Rows - 100 })
                yield return ($"{service}/List", new { Take = 100, Skip = skip, IncludeColumns = columns });
            foreach (var column in sorted)
                foreach (var direction in new[] { "", " DESC" })
                    yield return ($"{service}/List", new { Take = 100, IncludeColumns = columns, Sort = new[] { column + direction } });
            foreach (var text in typed)
                yield return ($"{service}/List", new { Take = 100, IncludeColumns = columns, ContainsText = text });
        }
        yield return ("Sales/Order/Sum", new { });
        yield return ("Sales/Order/Sum", new { ContainsText = "أحمد" });
        yield return ("Sales/Order/CountByStatus", new { });
        yield return ("Sales/Order/List", new { Take = 5, Sort = new[] { "OrderDate DESC" } });
        yield return ("Sales/Product/List", new
        {
            Take = 5,
            Sort = new[] { "Available" },
            EqualityFilter = new { Status = "active" },
            Criteria = new object[] { new object[] { "StockState" }, "in", new object[] { new[] { "low", "out" } } },
        });
        yield return ("Dashboard/Restock", new { });
        foreach (var days in new[] { 7, 30, 90, 365 })
        {
            yield return ("Dashboard/Sales", new { Days = days, TimeZone = "Asia/Riyadh" });
            yield return ("Dashboard/TopCategories", new { Days = days, TimeZone = "Asia/Riyadh" });
            yield return ("Dashboard/Progress", new { Days = days, TimeZone = "Asia/Riyadh" });
        }
    }

    /// <summary>Two years of invented orders, about 270 on a day.</summary>
    private static async Task FillAsync(TestDatabase database)
    {
        await using var connection = new NpgsqlConnection(database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand($"""
        INSERT INTO "Categories" ("ArabicName", "EnglishName", "InsertDate", "InsertUserId") SELECT 'فئة ' || n, 'Category ' || n, now(), 0 FROM generate_series(1, 40) n;
        INSERT INTO "Products" ("Code", "ArabicName", "EnglishName", "CategoryId", "Status", "Price", "Cost", "LowStockLimit", "InsertDate", "InsertUserId")
            SELECT 'ZZ-' || lpad(n::text, 6, '0'), (ARRAY['قميص', 'حذاء', 'ساعة', 'حقيبة', 'كرسي', 'مصباح', 'هاتف', 'سماعة'])[1 + n % 8] || ' '
                || (ARRAY['أحمر', 'أزرق', 'كبير', 'صغير', 'قطني'])[1 + n % 5] || ' ' || n, 'Item ' || n, (SELECT min("CategoryId") FROM "Categories") + n % 40,
                (ARRAY['active', 'active', 'active', 'draft', 'stopped'])[1 + n % 5], 10 + n % 900, 5, 20, now() - n * interval '1 minute', 0
            FROM generate_series(1, {Rows}) n;
        INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId")
            SELECT (ARRAY['أحمد', 'محمد', 'فاطمة', 'سارة', 'علي', 'نورة', 'خالد', 'ليلى'])[1 + n % 8] || ' '
                || (ARRAY['الحربي', 'السالم', 'العتيبي', 'حسن', 'الغامدي'])[1 + (n / 8) % 5] || ' ' || n, now() - n * interval '730 days' / {Rows},
                (ARRAY['done', 'done', 'done', 'shipped', 'new', 'packing', 'cancelled'])[1 + n % 7], (ARRAY['card', 'transfer', 'cash'])[1 + n % 3], 20 + n % 5000, now(), 0
            FROM generate_series(1, {Rows}) n;
        INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price")
            SELECT "OrderId", (SELECT min("ProductId") FROM "Products") + ("OrderId" * 7 + n) % {Rows}, 1 + n, 50 FROM "Orders", generate_series(1, 2) n;
        INSERT INTO "AuditEntries" ("Time", "UserId", "Username", "Action", "RecordType", "RecordId", "RecordName", "Changes")
            SELECT now() - n * interval '5 minutes', 1, (ARRAY['test-admin', 'test-omar', 'test-sara', 'test-ali'])[1 + n % 4], (ARRAY['update', 'update', 'create', 'delete'])[1 + n % 4],
                (ARRAY['Sales.Products', 'Sales.Orders', 'Administration.Users'])[1 + n % 3], n, (ARRAY['قميص', 'حذاء', 'ساعة'])[1 + n % 3] || ' ' || n,
                jsonb_build_array(jsonb_build_object('Field', 'Price', 'Type', 'money', 'Old', n, 'New', n + 1))
            FROM generate_series(1, {Rows}) n;
        INSERT INTO "WarehouseStock" ("ProductId", "WarehouseId", "OnHand", "Reserved")
            SELECT "ProductId", (SELECT min("WarehouseId") FROM "Warehouses"), "ProductId" % 300, least("ProductId" % 300, "ProductId" % 4) FROM "Products" ON CONFLICT DO NOTHING;
        INSERT INTO "StockMovements" ("Time", "Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter", "UserId", "Username")
            SELECT "InsertDate", (ARRAY['receipt', 'count', 'transfer'])[1 + "ProductId" % 3], "ProductId", "Code", "ArabicName", (SELECT min("WarehouseId") FROM "Warehouses"), 1, 0, 1, 0, 1, 'test-omar'
            FROM "Products";
        INSERT INTO "Users" ("Username", "NormalizedUsername", "DisplayName", "Email", "NormalizedEmail", "Source", "PasswordHash", "PasswordSalt", "IsActive", "InsertDate", "InsertUserId")
            SELECT 'many-' || n, 'MANY-' || n, (ARRAY['أحمد', 'إيمان', 'سارة', 'خالد', 'Omar'])[1 + n % 5] || ' ' || n, 'many-' || n || '@example.com', 'MANY-' || n || '@EXAMPLE.COM',
                'site', '', '', (n % 10 > 0)::int, now(), 1 FROM generate_series(1, {Rows}) n;
        INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT "UserId", (SELECT min("RoleId") FROM "Roles") FROM "Users" WHERE "Username" LIKE 'many-%' AND "UserId" % 5 = 0;
        """, connection) { CommandTimeout = 300 };
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        // As the database does by itself some minutes after so many new rows.
        await using var tidy = new NpgsqlCommand("VACUUM ANALYZE", connection) { CommandTimeout = 300 };
        await tidy.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>Alone, between two other letters, twice beside a mark: version 2 of the search text gives what version 1 gave.</summary>
    [Fact]
    public async Task Both_versions_of_the_search_text_agree_on_every_character()
    {
        await using var connection = new NpgsqlConnection(first.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand($"""
            BEGIN;
            {ArabicSearch.CreateFunctionsVersion1.Replace("lozema_search_text", "version1_text", StringComparison.Ordinal).Replace("lozema_search_pattern", "version1_pattern", StringComparison.Ordinal)}
            SELECT count(*) FROM (SELECT chr(n) AS sign FROM generate_series(1, 1114111) n WHERE n NOT BETWEEN 55296 AND 57343) signs,
                LATERAL (VALUES (sign), (' س' || sign || 'ِA' || sign || ' ')) texts (text)
            WHERE version1_text(text) IS DISTINCT FROM lozema_search_text(text);
            """, connection) { CommandTimeout = 120 };
        Assert.Equal(0L, await command.ExecuteScalarAsync(TestContext.Current.CancellationToken));
    }
}
