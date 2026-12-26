using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Sales;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Writing an order in the application: the server alone knows prices, tax and total, and only a draft can be changed.</summary>
public sealed class OrderDraftTests(AdminServer server)
{
    private static int lastCode = 300_000;

    [Fact]
    public async Task A_draft_takes_its_prices_from_the_products_and_reserves_nothing()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (taxed, exempt) = (await ProductAsync(admin, 0.10m), await ProductAsync(admin, 11.40m, tax: 0));
        var order = await SaveAsync(admin, Draft("  سامي  ", (taxed, 3), (exempt, 2)));
        // 0.30 with 15% is 0.045 of tax, which is 0.05.
        Assert.Equal("سامي new card 23.15", await OrderAsync(order));
        Assert.Equal("3x0.10 2x11.40", await LinesAsync(order));
        Assert.Equal(0L, await server.Database.ReadAsync<long>(Sql($"""SELECT count(*) FROM "StockMovements" WHERE "OrderId" = {order}""")));
        Assert.Contains("OrderedGoods", await LogAsync(order), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_changed_draft_keeps_the_agreed_price_and_what_differs_is_in_the_log()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (kept, gone, added) = (await ProductAsync(admin, 10), await ProductAsync(admin, 20), await ProductAsync(admin, 30));
        var order = await SaveAsync(admin, Draft("نورة", (kept, 1), (gone, 1)));
        await server.Database.ReadAsync<int>(Sql($"""UPDATE "Products" SET "Price" = 99, "Status" = 'stopped' WHERE "ProductId" = {kept} RETURNING 1"""));
        await SaveAsync(admin, Draft("نورة", (kept, 4), (added, 1)) with { OrderId = order, Version = 1 });
        Assert.Equal("4x10.00 1x30.00", await LinesAsync(order));
        Assert.Equal("نورة new card 80.50", await OrderAsync(order));
        Assert.Contains("× 4", await LogAsync(order), StringComparison.Ordinal);

        Assert.Equal("ConcurrencyConflict", await RefusedAsync(admin, Draft("نورة", (kept, 1)) with { OrderId = order, Version = 1 }));
    }

    [Fact]
    public async Task A_product_that_an_older_draft_names_twice_or_that_was_deleted_becomes_right_when_it_is_saved()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await SaveAsync(admin, Draft("هدى", (product, 1)));
        await server.Database.ReadAsync<long>(Sql($"""
            WITH l AS (INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") VALUES ({order}, {product}, 2, 10), ({order}, NULL, 7, 5) RETURNING 1) SELECT count(*) FROM l
            """));
        await SaveAsync(admin, Draft("هدى", (product, 3)) with { OrderId = order, Version = 1 });
        Assert.Equal("3x10.00", await LinesAsync(order));
        Assert.Equal("هدى new card 34.50", await OrderAsync(order));
    }

    [Fact]
    public async Task What_was_cancelled_in_a_draft_is_gone_once_it_is_written_again()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await SaveAsync(admin, Draft("ريم", (product, 5)));
        await server.Database.ReadAsync<int>(Sql($"""UPDATE "OrderLines" SET "Cancelled" = 4 WHERE "OrderId" = {order} RETURNING 1"""));
        await SaveAsync(admin, Draft("ريم", (product, 2)) with { OrderId = order, Version = 1 });
        Assert.Equal("2 0", await server.Database.ReadAsync<string>(Sql($"""SELECT concat_ws(' ', "Quantity", "Cancelled") FROM "OrderLines" WHERE "OrderId" = {order}""")));
    }

    [Fact]
    public async Task The_same_request_makes_one_order_even_when_it_comes_twice_at_once()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var draft = Draft("طلب واحد فقط", (await ProductAsync(admin, 10), 1));
        var orders = await Task.WhenAll(SaveAsync(admin, draft), SaveAsync(admin, draft));
        Assert.Equal((orders[0], orders[0]), (orders[1], await SaveAsync(admin, draft)));
        Assert.Equal(1L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Orders" WHERE "CustomerName" = 'طلب واحد فقط' """));
        Assert.Equal("RequestReused", await RefusedAsync(admin, draft with { CustomerName = "غيره" }));
    }

    [Fact]
    public async Task What_is_missing_or_wrong_is_refused_with_its_field()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (product, stopped) = (await ProductAsync(admin, 10), await ProductAsync(admin, 10, "stopped"));
        var good = Draft("ليلى", (product, 1));
        Assert.Equal("CustomerNeeded", await RefusedAsync(admin, good with { CustomerName = "  " }));
        Assert.Equal("CustomerNeeded", await RefusedAsync(admin, good with { CustomerName = new string('س', 201) }));
        Assert.Equal("PaymentNeeded", await RefusedAsync(admin, good with { Payment = "gold" }));
        Assert.Equal("InvalidLines", await RefusedAsync(admin, good with { Lines = [] }));
        Assert.Equal("InvalidLines", await RefusedAsync(admin, Draft("ليلى", (product, 1), (product, 1))));
        Assert.Equal("InvalidQuantity", await RefusedAsync(admin, Draft("ليلى", (product, 0))));
        Assert.Equal("NotOnSale", await RefusedAsync(admin, Draft("ليلى", (stopped, 1))));
        Assert.Equal("ProductDeleted", await RefusedAsync(admin, Draft("ليلى", (999_999_999, 1))));
        Assert.Equal("EntityNotFound", await RefusedAsync(admin, good with { OrderId = 999_999_999, Version = 1 }));
        Assert.Equal(0L, await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Orders" WHERE "CustomerName" = 'ليلى' """));
    }

    [Fact]
    public async Task A_confirmed_order_cannot_be_edited_and_its_page_leads_to_the_order()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var draft = Draft("مها", (await ProductAsync(admin, 10), 1));
        var order = await SaveAsync(admin, draft);
        Assert.Equal(HttpStatusCode.OK, await PageAsync(admin, $"/orders/{order}/edit"));
        await server.Database.ReadAsync<int>(Sql($"""UPDATE "Orders" SET "Status" = 'confirmed' WHERE "OrderId" = {order} RETURNING 1"""));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, draft with { RequestId = Guid.NewGuid(), OrderId = order, Version = 2 }));
        Assert.Equal(HttpStatusCode.Redirect, await PageAsync(admin, $"/orders/{order}/edit"));
    }

    [Fact]
    public async Task Writing_orders_is_a_right_of_its_own()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var draft = Draft("سعاد", (await ProductAsync(admin, 10), 1));
        using var changer = await server.WithRightsAsync("test-draft-status", ProductPermissions.View, OrderPermissions.All, OrderPermissions.ChangeStatus);
        using var writer = await server.WithRightsAsync("test-draft-writer", OrderPermissions.Edit, OrderPermissions.All);
        Assert.Equal("AccessDenied", await RefusedAsync(changer, draft));
        Assert.NotEqual(HttpStatusCode.OK, await PageAsync(changer, "/orders/new"));
        Assert.Equal(HttpStatusCode.OK, await PageAsync(writer, "/orders/new"));
        Assert.True(await SaveAsync(writer, draft) > 0);
    }

    private sealed record Line(int ProductId, int Quantity);
    private sealed record DraftOf(Guid RequestId, int? OrderId, int? Version, string CustomerName, string Payment, Line[] Lines);

    private static DraftOf Draft(string customer, params (int Product, int Quantity)[] lines) =>
        new(Guid.NewGuid(), null, null, customer, "card", [.. lines.Select(line => new Line(line.Product, line.Quantity))]);

    private static string Sql(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);

    private Task<string?> OrderAsync(int order) => server.Database.ReadAsync<string>(Sql($"""SELECT concat_ws(' ', "CustomerName", "Status", "Payment", "Total") FROM "Orders" WHERE "OrderId" = {order}"""))!;
    private Task<string?> LinesAsync(int order) => server.Database.ReadAsync<string>(Sql($"""SELECT string_agg("Quantity" || 'x' || "Price", ' ' ORDER BY "OrderLineId") FROM "OrderLines" WHERE "OrderId" = {order}"""))!;
    private Task<string?> LogAsync(int order) => server.Database.ReadAsync<string>(Sql($"""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = 'Sales.Order' AND "RecordId" = '{order}'"""))!;

    private static async Task<int> ProductAsync(HttpClient browser, decimal price, string status = "active", int tax = 15)
    {
        var number = Interlocked.Increment(ref lastCode);
        var category = (await AskAsync(browser, "Category/Create", new { Entity = new { ArabicName = $"فئة المسودات {number}" } })).GetProperty("EntityId").GetInt32();
        return (await AskAsync(browser, "Product/Create", new { Entity = new { Code = $"DR-{number}", ArabicName = $"منتج {number}", CategoryId = category, Price = price, TaxRate = tax, Status = status } })).GetProperty("EntityId").GetInt32();
    }

    private static async Task<int> SaveAsync(HttpClient browser, DraftOf draft) => (await AskAsync(browser, "Order/SaveDraft", draft)).GetProperty("OrderId").GetInt32();

    private static async Task<string?> RefusedAsync(HttpClient browser, DraftOf draft)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/Order/SaveDraft", JsonSerializer.Serialize(draft));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, body);
        return JsonDocument.Parse(body).RootElement.GetProperty("Error").GetProperty("Code").GetString();
    }

    private static async Task<HttpStatusCode> PageAsync(HttpClient browser, string address)
    {
        using var answer = await browser.GetAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
        return answer.StatusCode;
    }

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }
}
