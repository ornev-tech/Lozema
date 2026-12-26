using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Inventory;
using Lozema.Admin.Sales;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The rules for refunds and order adjustments of 2026-12-23, see docs/development/order-rules.md.</summary>
public sealed class RefundTests(AdminServer server)
{
    private const string Today = "2026-01-05";
    private static int lastCode = 400_000;

    [Fact]
    public async Task What_is_unpaid_and_cancelled_lowers_what_is_open_and_asks_for_no_refund()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 100), 4));
        Assert.Equal((460, 460, 0, 460), Figures(await StateAsync(admin, order)));
        var state = await StepAsync(admin, order, "Order/Cancel", new { Lines = Parts((Line(await StateAsync(admin, order)), 1)) });
        // The amount that was agreed stays, and the total of now stands beside it.
        Assert.Equal((460, 345, 0, 345), Figures(state));
        Assert.Empty(Money(state).GetProperty("Refunds").EnumerateArray());
        Assert.Equal(460, state.GetProperty("Order").GetProperty("Total").GetDecimal());
        state = await StepAsync(admin, order, "Order/Cancel");
        Assert.Equal((460, 0, 0, 0), Figures(state));
        Assert.Equal("cancel -345, cancel -115", History(state));
    }

    [Fact]
    public async Task What_is_paid_and_cancelled_goes_back_after_an_approval_by_another_person()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var finance = await server.WithRightsAsync("test-refund-finance", OrderPermissions.ApproveRefunds, OrderPermissions.All, OrderPermissions.CompleteRefunds);
        using var desk = await server.WithRightsAsync("test-refund-desk", OrderPermissions.Cancel, OrderPermissions.All, OrderPermissions.Payments);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 100), 4));
        Assert.Equal("TooMuch", await RefusedAsync(admin, order, "OrderMoney/Pay", Payment(460.01m)));
        await StepAsync(desk, order, "OrderMoney/Pay", Payment(400));
        Assert.Equal("TooMuch", await RefusedAsync(admin, order, "OrderMoney/Pay", Payment(61)));
        Assert.Equal("HasPayments", await RefusedAsync(admin, order, "Order/StepBack"));

        // 60 of 230 were still open, so 170 go back.
        var line = Line(await StateAsync(admin, order));
        var preview = await AskAsync(admin, "OrderMoney/Preview", new { OrderId = order, Lines = Parts((line, 2)) });
        Assert.Equal((230, 170), (preview.GetProperty("Amount").GetDecimal(), preview.GetProperty("Refund").GetDecimal()));
        var state = await StepAsync(desk, order, "Order/Cancel", new { Lines = Parts((line, 2)), Reason = "طلب العميل" });
        Assert.Equal((460, 230, 400, 0), Figures(state));
        var refund = Assert.Single(Money(state).GetProperty("Refunds").EnumerateArray());
        Assert.Equal(("requested", 170, false), (refund.GetProperty("Status").GetString(), refund.GetProperty("Amount").GetDecimal(), refund.GetProperty("MayDecide").GetBoolean()));
        var it = new { RefundId = refund.GetProperty("RefundId").GetInt32() };
        var done = new { it.RefundId, Method = "transfer", PaidOn = Today, Reference = "TR-1" };

        Assert.Equal("AccessDenied", await RefusedAsync(desk, order, "OrderMoney/ApproveRefund", it));
        Assert.Equal("InvalidStep", await RefusedAsync(finance, order, "OrderMoney/CompleteRefund", done));
        await StepAsync(finance, order, "OrderMoney/ApproveRefund", it);
        Assert.Equal("InvalidStep", await RefusedAsync(finance, order, "OrderMoney/ApproveRefund", it));
        Assert.Equal("AccessDenied", await RefusedAsync(desk, order, "OrderMoney/CompleteRefund", done));
        Assert.Equal("ReferenceNeeded", await RefusedAsync(finance, order, "OrderMoney/CompleteRefund", new { it.RefundId, Method = "transfer", PaidOn = Today }));
        state = await StepAsync(finance, order, "OrderMoney/CompleteRefund", done);
        Assert.Equal((170, 0, 0), (Money(state).GetProperty("Refunded").GetDecimal(), Money(state).GetProperty("Outstanding").GetDecimal(), Money(state).GetProperty("Unclaimed").GetDecimal()));
        Assert.Equal("InvalidStep", await RefusedAsync(finance, order, "OrderMoney/CompleteRefund", done));
        Assert.Equal("completed -170, approved -170, requested -170, cancel -230, payment 400", History(state));
        Assert.Equal("Status PaymentReceived CancelledGoods Reason AdjustedTotal RefundRequested RefundStatus RefundStatus RefundReference", await server.Database.ReadAsync<string>(Sql($"""
            SELECT string_agg(c->>'Field', ' ' ORDER BY "AuditEntryId", n) FROM "AuditEntries", jsonb_array_elements("Changes") WITH ORDINALITY AS x(c, n)
            WHERE "RecordType" = 'Sales.Order' AND "RecordId" = '{order}' AND "Action" = 'Update'
            """)));

        // Everyone who may approve was told, and the desk that asked was not.
        Assert.Equal("test-refund-finance", await server.Database.ReadAsync<string>(Sql($"""
            SELECT string_agg(u."Username", ' ') FROM "Notices" n JOIN "Users" u USING ("UserId") WHERE n."Kind" = 'RefundRequested' AND n."Values"->>1 = '{order}' AND u."Username" IN ('test-refund-finance', 'test-refund-desk')
            """)));
        var listed = Assert.Single((await AskAsync(finance, "Refund/List", new { ContainsText = order.ToString(CultureInfo.InvariantCulture), EqualityFilter = new { OrderId = order } })).GetProperty("Entities").EnumerateArray());
        Assert.Equal(("completed", "عميل الاسترداد", "test-refund-finance"), (listed.GetProperty("Status").GetString(), listed.GetProperty("CustomerName").GetString(), listed.GetProperty("DecidedBy").GetString()));
    }

    /// <summary>Two people decide at the same moment, and somebody presses twice.</summary>
    [Fact]
    public async Task The_same_refund_is_paid_once_however_often_it_is_sent()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var finance = await server.WithRightsAsync("test-refund-twice", OrderPermissions.ApproveRefunds, OrderPermissions.All, OrderPermissions.CompleteRefunds, OrderPermissions.Payments);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 10), 2));
        await server.Database.ReadAsync<int>(Sql($"""UPDATE "Orders" SET "CustomerEmail" = 'customer@example.com' WHERE "OrderId" = {order} RETURNING 1"""));
        await StepAsync(admin, order, "OrderMoney/Pay", Payment(23));
        var state = await StepAsync(admin, order, "Order/Cancel");
        var id = Refund(state);
        Assert.Equal("NeedsSecondPerson", await RefusedAsync(admin, order, "OrderMoney/ApproveRefund", new { RefundId = id }));
        // A refused refund leaves the money owed. Only a new request covers it, and never more than that.
        state = await StepAsync(finance, order, "OrderMoney/RefuseRefund", new { RefundId = id, Reason = "خطأ" });
        Assert.Equal(23, Money(state).GetProperty("Unclaimed").GetDecimal());
        Assert.Equal("TooMuch", await RefusedAsync(admin, order, "OrderMoney/RequestRefund", new { Amount = 23.01m, Reason = "مستحق" }));

        var version = await VersionAsync(order);
        var asked = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => SendAsync(admin, order, "OrderMoney/RequestRefund", version, new { Amount = 23, Reason = "مستحق" })));
        Assert.Single(asked, one => one.Status == HttpStatusCode.OK);
        id = Refund(await StateAsync(admin, order), 1);
        await StepAsync(finance, order, "OrderMoney/ApproveRefund", new { RefundId = id });

        version = await VersionAsync(order);
        var request = new { RequestId = Guid.NewGuid(), RefundId = id, Method = "transfer", PaidOn = Today, Reference = "TR-2" };
        var same = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => SendAsync(finance, order, "OrderMoney/CompleteRefund", version, request)));
        Assert.All(same, one => Assert.True(one.Status == HttpStatusCode.OK, one.Body));
        state = await StateAsync(admin, order);
        Assert.Equal((23, 0), (Money(state).GetProperty("Refunded").GetDecimal(), Money(state).GetProperty("Unclaimed").GetDecimal()));
        Assert.Equal("completed -23, approved -23, requested -23, refused -23, requested -23, cancel -23, payment 23", History(state));
        Assert.Equal("TooMuch", await RefusedAsync(admin, order, "OrderMoney/RequestRefund", new { Amount = 1, Reason = "مرة أخرى" }));
        Assert.Equal("order.cancelled, order.refundApproved, order.refundCompleted", await server.Database.ReadAsync<string>(Sql($"""SELECT string_agg("Kind", ', ' ORDER BY "MailMessageId") FROM "MailMessages" WHERE "RecordId" = {order} AND "Kind" LIKE 'order.%'""")));
    }

    /// <summary>Amounts that do not divide, taken back piece by piece: every cent goes back, and not one more.</summary>
    [Fact]
    public async Task Partial_returns_and_cancellations_add_up_to_the_whole_with_discount_tax_and_shipping()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (first, second, exempt) = (await ProductAsync(admin, 33.33m), await ProductAsync(admin, 0.07m), await ProductAsync(admin, 9.99m, tax: 0));
        var order = await OrderAsync(admin, "Confirm", 10.01m, 25, (first, 3), (second, 7), (exempt, 3));
        var state = await StateAsync(admin, order);
        var total = Money(state).GetProperty("Original").GetDecimal();
        await StepAsync(admin, order, "OrderMoney/Pay", Payment(total));
        await StepAsync(admin, order, "Order/StartPacking");
        var lines = state.GetProperty("Order").GetProperty("Lines").EnumerateArray().Select(line => line.GetProperty("OrderLineId").GetInt64()).ToList();
        await StepAsync(admin, order, "Order/Cancel", new { Lines = Parts((lines[0], 1), (lines[1], 2)) });
        await StepAsync(admin, order, "Order/Ship", new { WarehouseId = await MainAsync(), Lines = Parts((lines[0], 2), (lines[1], 5), (lines[2], 3)) });
        for (var i = 0; i < 5; i++)
            await ReturnAsync(admin, order, i < 2 ? [(lines[0], 1), (lines[1], 1), (lines[2], 1)] : i == 2 ? [(lines[1], 1), (lines[2], 1)] : [(lines[1], 1)]);

        state = await StateAsync(admin, order);
        // Something was shipped, so by the default the shipping stays.
        Assert.Equal((total, 25, total, 0), Figures(state));
        Assert.Equal((total - 25, 0), (Money(state).GetProperty("Requested").GetDecimal(), Money(state).GetProperty("Unclaimed").GetDecimal()));
        Assert.Equal(6, Money(state).GetProperty("Refunds").GetArrayLength());
        Assert.Equal("99.99 10.01", await server.Database.ReadAsync<string>(Sql($"""
            SELECT concat_ws(' ', (SELECT "Net" FROM "OrderLineMoney" WHERE "OrderLineId" = {lines[0]}), sum("Discount")) FROM "OrderAdjustments" WHERE "OrderId" = {order}
            """)));
    }

    [Fact]
    public async Task Damaged_goods_go_into_quarantine_and_leave_it_only_with_a_reason()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (product, 4));
        await StepAsync(admin, order, "Order/StartPacking");
        var line = Line(await StateAsync(admin, order));
        await StepAsync(admin, order, "Order/Ship", new { WarehouseId = await MainAsync(), Lines = Parts((line, 4)) });
        await ReturnAsync(admin, order, [(line, 3)], sellable: 1);
        Assert.Equal((97, 97, 2), await LevelsAsync(admin, product));
        Assert.Equal("shipment -4 0, return 1 0, quarantine 0 2", await server.Database.ReadAsync<string>(Sql($"""
            SELECT string_agg(concat_ws(' ', "Kind", "OnHandChange", "QuarantineChange"), ', ' ORDER BY "MovementId") FROM "StockMovements" WHERE "OrderId" = {order} AND "Kind" <> 'reserve'
            """)));

        var there = new { ProductId = product, WarehouseId = await MainAsync() };
        Assert.Equal("NeedsReason", (await DeskAsync(admin, "Restore", new { there.ProductId, there.WarehouseId, Quantity = 1 })).Code);
        Assert.Equal("NotInQuarantine", (await DeskAsync(admin, "Scrap", new { there.ProductId, there.WarehouseId, Quantity = 3, Reason = "مكسور" })).Code);
        Assert.Null((await DeskAsync(admin, "Restore", new { there.ProductId, there.WarehouseId, Quantity = 1, Reason = "أُصلح" })).Code);
        Assert.Equal((98, 98, 1), await LevelsAsync(admin, product));
        Assert.Null((await DeskAsync(admin, "Scrap", new { there.ProductId, there.WarehouseId, Quantity = 1, Reason = "مكسور" })).Code);
        Assert.Equal((98, 98, 0), await LevelsAsync(admin, product));
        using var viewer = await server.WithRightsAsync("test-quarantine-viewer", ProductPermissions.View);
        Assert.Equal("AccessDenied", (await DeskAsync(viewer, "Scrap", new { there.ProductId, there.WarehouseId, Quantity = 1, Reason = "x" })).Code);
    }

    [Theory]
    // Nothing left the house: the customer never pays for shipping.
    [InlineData("unshipped", true, false, 4, 4, 23)]
    [InlineData("unshipped", true, true, 4, 4, 0)]
    [InlineData("complete", true, true, 4, 4, 23)]
    [InlineData("complete", true, true, 3, 3, 0)]
    [InlineData("proportional", true, true, 1, 1, 5.75)]
    public async Task The_settings_decide_about_shipping(string policy, bool damaged, bool isShipped, int gone, int counted, decimal shipping)
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await OrderAsync(admin, "Confirm", 0, 23, (await ProductAsync(admin, 100), 4));
        var line = Line(await StateAsync(admin, order));
        if (isShipped)
        {
            await StepAsync(admin, order, "Order/StartPacking");
            await StepAsync(admin, order, "Order/Ship", new { WarehouseId = await MainAsync(), Lines = Parts((line, 4)) });
        }
        await WithPolicyAsync(policy, damaged, connection =>
        {
            var back = OrderMoney.Preview(connection, order, new Dictionary<long, int> { [line] = gone });
            Assert.Equal((shipping, 115m * counted + shipping, 0m), (back.Shipping, back.Amount, back.Refund));
        });
    }

    [Fact]
    public async Task The_settings_decide_about_damaged_goods()
    {
        var part = new ReturnPart { Quantity = 3, Sellable = 1 };
        await WithPolicyAsync("unshipped", true, connection => Assert.Equal(3, OrderMoney.CountsFor(connection, part)));
        await WithPolicyAsync("unshipped", false, connection => Assert.Equal(1, OrderMoney.CountsFor(connection, part)));
    }

    [Fact]
    public async Task A_payment_recorded_by_mistake_is_taken_back_and_both_lines_stay()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 100), 1));
        var state = await StepAsync(admin, order, "OrderMoney/Pay", Payment(115));
        var it = new { PaymentId = Money(state).GetProperty("Payments")[0].GetProperty("PaymentId").GetInt32(), Reason = "طلب آخر" };
        state = await StepAsync(admin, order, "OrderMoney/VoidPayment", it);
        Assert.Equal((115, 115, 0, 115), Figures(state));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "OrderMoney/VoidPayment", it));
        Assert.Equal("void -115, payment 115", History(state));

        state = await StepAsync(admin, order, "OrderMoney/Pay", Payment(115));
        await StepAsync(admin, order, "Order/Cancel");
        Assert.Equal("PaymentRefunded", await RefusedAsync(admin, order, "OrderMoney/VoidPayment", it with { PaymentId = Money(state).GetProperty("Payments")[1].GetProperty("PaymentId").GetInt32() }));
    }

    [Fact]
    public async Task The_database_itself_keeps_the_agreed_amounts_and_the_history_and_refuses_to_pay_back_too_much()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 100), 2));
        await StepAsync(admin, order, "OrderMoney/Pay", Payment(230));
        var refund = Refund(await StepAsync(admin, order, "Order/Cancel"));
        foreach (var sql in new[]
        {
            Sql($"""UPDATE "Orders" SET "Total" = 1 WHERE "OrderId" = {order} RETURNING 1"""),
            Sql($"""UPDATE "OrderLines" SET "Price" = 1 WHERE "OrderId" = {order} RETURNING 1"""),
            Sql($"""UPDATE "OrderPayments" SET "Amount" = 1 WHERE "OrderId" = {order} RETURNING 1"""),
            Sql($"""DELETE FROM "OrderAdjustments" WHERE "OrderId" = {order} RETURNING 1"""),
            Sql($"""DELETE FROM "OrderRefunds" WHERE "OrderId" = {order} RETURNING 1"""),
            Sql($"""UPDATE "OrderRefunds" SET "Amount" = 1 WHERE "RefundId" = {refund} RETURNING 1"""),
            Sql($"""UPDATE "OrderRefunds" SET "Status" = 'completed' WHERE "RefundId" = {refund} RETURNING 1"""),
            Sql($"""INSERT INTO "OrderRefunds" ("OrderId", "Amount", "RequestedDate", "RequestedUserId") VALUES ({order}, 0.01, now(), 1) RETURNING 1"""),
        })
            await Assert.ThrowsAsync<PostgresException>(() => server.Database.ReadAsync<int>(sql));
    }

    /// <summary>Whatever a program writes beside an order: never more goes back than was paid, no unit counts twice, and no line joins an order whose money has begun.</summary>
    [Fact]
    public async Task The_database_refuses_more_than_was_paid_even_when_the_adjustments_are_wrong()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 100);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (product, 2));
        await StepAsync(admin, order, "OrderMoney/Pay", Payment(230));
        await StepAsync(admin, order, "Order/Cancel");
        var line = Line(await StateAsync(admin, order));
        var draft = (await AskAsync(admin, "Order/SaveDraft", new { RequestId = Guid.NewGuid(), CustomerName = "عميل", Payment = "card", Lines = new[] { new { ProductId = product, Quantity = 1 } } })).GetProperty("OrderId").GetInt32();
        var adjustment = await server.Database.ReadAsync<int>(Sql($"""
            INSERT INTO "OrderAdjustments" ("OrderId", "Kind", "Net", "Discount", "Tax", "Shipping", "Amount", "Time") VALUES ({order}, 'cancel', 100, 0, 0, 0, 100, now()) RETURNING "AdjustmentId"
            """));
        var money = Money(await StateAsync(admin, order));
        Assert.Equal((0, 0), (money.GetProperty("Unclaimed").GetDecimal(), money.GetProperty("Outstanding").GetDecimal()));
        Assert.Equal("TooMuch", await RefusedAsync(admin, order, "OrderMoney/RequestRefund", new { Amount = 100, Reason = "خطأ" }));
        var accepted = new List<string>();
        foreach (var sql in new[]
        {
            Sql($"""INSERT INTO "OrderRefunds" ("OrderId", "Amount", "RequestedDate", "RequestedUserId") VALUES ({order}, 100, now(), 1) RETURNING 1"""),
            Sql($"""INSERT INTO "OrderAdjustmentLines" ("AdjustmentId", "OrderLineId", "Quantity") VALUES ({adjustment}, {line}, 1) RETURNING 1"""),
            Sql($"""INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") VALUES ({order}, {product}, 1, 100) RETURNING 1"""),
            Sql($"""UPDATE "OrderLines" SET "OrderId" = {order} WHERE "OrderId" = {draft} RETURNING 1"""),
        })
            if (await Record.ExceptionAsync(() => server.Database.ReadAsync<int>(sql)) is not PostgresException)
                accepted.Add(sql);
        Assert.Empty(accepted);
    }

    [Fact]
    public async Task Every_step_of_the_money_needs_its_right()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var viewer = await server.WithRightsAsync("test-money-view", OrderPermissions.All);
        using var changer = await server.WithRightsAsync("test-money-all-but", OrderPermissions.ChangeStatus, OrderPermissions.All, OrderPermissions.Cancel, OrderPermissions.ApproveReturns);
        var order = await OrderAsync(admin, "Confirm", 0, 0, (await ProductAsync(admin, 100), 1));
        foreach (var step in new[] { "Pay", "VoidPayment", "RequestRefund", "ApproveRefund", "RefuseRefund", "CompleteRefund" })
        {
            Assert.Equal("AccessDenied", await RefusedAsync(viewer, order, "OrderMoney/" + step, Payment(1)));
            Assert.Equal("AccessDenied", await RefusedAsync(changer, order, "OrderMoney/" + step, Payment(1)));
        }
    }

    /// <summary>An order from before has its amounts as they were, and what was cancelled or returned of it is beside them.</summary>
    [Fact]
    public async Task Orders_from_before_keep_every_amount()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        var migrator = factory.Services.GetRequiredService<DatabaseMigrator>();
        var versions = DatabaseMigrator.KnownVersions.Order().ToList();
        migrator.Down(versions[versions.IndexOf(202612240700) - 1]);
        await database.ReadAsync<int>("""
            INSERT INTO "Categories" ("ArabicName", "InsertDate", "InsertUserId") VALUES ('فئة', now(), 0);
            INSERT INTO "Products" ("Code", "ArabicName", "CategoryId", "Price", "TaxRate", "InsertDate", "InsertUserId") VALUES ('AA-101', 'أول', 1, 10, 15, now(), 0), ('AA-102', 'ثان', 1, 10, 0, now(), 0);
            ALTER SEQUENCE "Orders_OrderId_seq" RESTART WITH 1;
            INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId")
            VALUES ('أ', now(), 'cancelled', 'cash', 43, now(), 0), ('ب', now(), 'done', 'cash', 43, now(), 0), ('ج', now(), 'packing', 'cash', 50, now(), 0), ('د', now(), 'new', 'cash', 43, now(), 0);
            INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", p, 2, 10 FROM "Orders", (VALUES (1), (2)) v(p) ORDER BY 1, 2;
            UPDATE "OrderLines" SET "Cancelled" = 2 WHERE "OrderId" = 1;
            UPDATE "OrderLines" SET "Shipped" = 2 WHERE "OrderId" = 2;
            UPDATE "OrderLines" SET "Cancelled" = 1 WHERE "OrderId" = 3 AND "ProductId" = 1;
            INSERT INTO "Returns" ("OrderId", "WarehouseId", "Status", "InsertDate", "InsertUserId") VALUES (2, 1, 'approved', now(), 0), (2, 1, 'refused', now(), 0);
            INSERT INTO "ReturnLines" ("ReturnId", "OrderLineId", "Quantity", "Sellable") SELECT r, "OrderLineId", 1, 1 FROM "OrderLines", (VALUES (1), (2)) v(r) WHERE "OrderId" = 2 AND "ProductId" = 1;
            SELECT 1
            """);
        migrator.Up();
        Assert.Equal("43.00 43.00 50.00 43.00", await database.ReadAsync<string>("""SELECT string_agg("Total"::text, ' ' ORDER BY "OrderId") FROM "Orders" """));
        // The rates give the stored totals of the first two. The third one differs, so its 10 of tax are spread over its lines.
        Assert.Equal("cancel 43.00, return 11.50, cancel 12.50", await database.ReadAsync<string>("""SELECT string_agg("Kind" || ' ' || "Amount", ', ' ORDER BY "OrderId") FROM "OrderAdjustments" """));
        Assert.Equal("3.00 0.00", await database.ReadAsync<string>("""SELECT string_agg("Tax"::text, ' ' ORDER BY "OrderLineId") FROM "OrderLines" WHERE "OrderId" = 4"""));
        migrator.Down(versions[versions.IndexOf(202612240700) - 1]);
        Assert.Equal(179m, await database.ReadAsync<decimal>("""SELECT sum("Total") FROM "Orders" """));
    }

    // ---- helpers

    private static string Sql(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
    private static object Payment(decimal amount) => new { Amount = amount, Method = "card", PaidOn = Today };
    private static object[] Parts(params (long Line, int Quantity)[] parts) => [.. parts.Select(part => new { OrderLineId = part.Line, part.Quantity })];
    private static JsonElement Money(JsonElement state) => state.GetProperty("Money");
    private static long Line(JsonElement state) => state.GetProperty("Order").GetProperty("Lines")[0].GetProperty("OrderLineId").GetInt64();
    private static int Refund(JsonElement state, int at = 0) => Money(state).GetProperty("Refunds")[at].GetProperty("RefundId").GetInt32();
    private static string History(JsonElement state) => string.Join(", ", Money(state).GetProperty("History").EnumerateArray().Select(one => string.Create(CultureInfo.InvariantCulture, $"{one.GetProperty("Kind").GetString()} {one.GetProperty("Amount").GetDecimal():0.##}")));

    private static (decimal Original, decimal Adjusted, decimal Paid, decimal Outstanding) Figures(JsonElement state)
    {
        var money = Money(state);
        return (money.GetProperty("Original").GetDecimal(), money.GetProperty("Adjusted").GetDecimal(), money.GetProperty("Paid").GetDecimal(), money.GetProperty("Outstanding").GetDecimal());
    }

    /// <summary>In a transaction that is undone, because all tests share the settings.</summary>
    private async Task WithPolicyAsync(string shipping, bool refundsDamaged, Action<System.Data.IDbConnection> test)
    {
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<OrderRow>();
        using var work = new UnitOfWork(connection);
        connection.Execute("""UPDATE "SystemSettings" SET "ShippingRefund" = @shipping, "RefundsDamaged" = @refundsDamaged""", new { shipping, refundsDamaged });
        test(connection);
        await Task.CompletedTask;
    }

    private async Task ReturnAsync(HttpClient browser, int order, (long Line, int Quantity)[] parts, int? sellable = null)
    {
        var state = await StepAsync(browser, order, "Order/ExpectReturn", new { WarehouseId = await MainAsync(), Lines = Parts(parts), Reason = "لا يناسبني" });
        var id = state.GetProperty("Returns").EnumerateArray().Last().GetProperty("ReturnId").GetInt32();
        await StepAsync(browser, order, "Order/ReceiveReturn", new { ReturnId = id });
        await StepAsync(browser, order, "Order/InspectReturn", new { ReturnId = id, Lines = Parts([.. parts.Select(part => (part.Line, sellable ?? part.Quantity))]) });
        var preview = await AskAsync(browser, "OrderMoney/Preview", new { OrderId = order, ReturnId = id });
        var before = Figures(await StateAsync(browser, order)).Adjusted;
        state = await StepAsync(browser, order, "Order/ApproveReturn", new { ReturnId = id });
        Assert.Equal(before - Figures(state).Adjusted, preview.GetProperty("Amount").GetDecimal());
    }

    private Task<int> MainAsync() => server.Database.ReadAsync<int>("""SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault" """);
    private Task<int> VersionAsync(int order) => server.Database.ReadAsync<int>(Sql($"""SELECT "Version" FROM "Orders" WHERE "OrderId" = {order}"""));

    private static async Task<int> ProductAsync(HttpClient browser, decimal price, int tax = 15)
    {
        var number = Interlocked.Increment(ref lastCode);
        var category = (await AskAsync(browser, "Category/Create", new { Entity = new { ArabicName = $"فئة الاسترداد {number}" } })).GetProperty("EntityId").GetInt32();
        return (await AskAsync(browser, "Product/Create", new { Entity = new { Code = $"RE-{number}", ArabicName = $"منتج {number}", CategoryId = category, Price = price, TaxRate = tax, Status = "active", OpeningStock = 100 } })).GetProperty("EntityId").GetInt32();
    }

    private async Task<int> OrderAsync(HttpClient browser, string step, decimal discount, decimal shipping, params (int Product, int Quantity)[] lines)
    {
        var order = (await AskAsync(browser, "Order/SaveDraft", new
        {
            RequestId = Guid.NewGuid(), CustomerName = "عميل الاسترداد", Payment = "card", Discount = discount, Shipping = shipping,
            Lines = lines.Select(line => new { ProductId = line.Product, line.Quantity }),
        })).GetProperty("OrderId").GetInt32();
        await StepAsync(browser, order, "Order/" + step);
        return order;
    }

    private static Task<JsonElement> StateAsync(HttpClient browser, int order) => AskAsync(browser, "Order/State", new { OrderId = order });

    private static async Task<(HttpStatusCode Status, string Body)> SendAsync(HttpClient browser, int order, string step, int version, object? more = null)
    {
        var request = new Dictionary<string, object?> { ["RequestId"] = Guid.NewGuid(), ["OrderId"] = order, ["Version"] = version };
        foreach (var property in more?.GetType().GetProperties() ?? [])
            request[property.Name] = property.GetValue(more);
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + step, JsonSerializer.Serialize(request));
        return (answer.StatusCode, await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private async Task<JsonElement> StepAsync(HttpClient browser, int order, string step, object? more = null)
    {
        var (status, body) = await SendAsync(browser, order, step, await VersionAsync(order), more);
        Assert.True(status == HttpStatusCode.OK, $"{step}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private async Task<string?> RefusedAsync(HttpClient browser, int order, string step, object? more = null)
    {
        var (status, body) = await SendAsync(browser, order, step, await VersionAsync(order), more);
        Assert.True(status != HttpStatusCode.OK, $"{step} was not refused: {body}");
        return JsonDocument.Parse(body).RootElement.GetProperty("Error").GetProperty("Code").GetString();
    }

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private static async Task<(string? Code, string Body)> DeskAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/Inventory/Stock/{action}", JsonSerializer.Serialize(request).Insert(1, $"\"RequestId\":\"{Guid.NewGuid()}\","));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return (answer.StatusCode == HttpStatusCode.OK ? null : JsonDocument.Parse(body).RootElement.GetProperty("Error").GetProperty("Code").GetString(), body);
    }

    private static async Task<(int OnHand, int Available, int Quarantined)> LevelsAsync(HttpClient browser, int product)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Inventory/Stock/OfProduct", JsonSerializer.Serialize(new { ProductId = product }));
        var stock = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
        return (stock.GetProperty("OnHand").GetInt32(), stock.GetProperty("Available").GetInt32(), stock.GetProperty("Quarantined").GetInt32());
    }
}
