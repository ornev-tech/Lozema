using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Inventory;
using Lozema.Admin.Sales;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The stock rules of 2026-12-23: reservations, shipments, cancellations and returns in parts, several warehouses, and the ledger.</summary>
public sealed class StockTests(AdminServer server)
{
    private static int lastCode = 200_000;

    [Fact]
    public async Task An_order_reserves_ships_in_parts_and_is_delivered_without_taking_twice()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await OrderAsync((product, 4));
        Assert.Equal((10, 0, 10), await LevelsAsync(admin, product));

        var state = await StepAsync(admin, order, "Confirm");
        Assert.Equal(("confirmed", (10, 4, 6)), (Status(state), await LevelsAsync(admin, product)));
        state = await StepAsync(admin, order, "StartPacking");
        Assert.Equal(("packing", (10, 4, 6)), (Status(state), await LevelsAsync(admin, product)));

        var line = Lines(state)[0];
        state = await StepAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(line, 3) });
        Assert.Equal(("packing", (7, 1, 6)), (Status(state), await LevelsAsync(admin, product)));
        Assert.Equal("NotReserved", await RefusedAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(line, 2) }));
        state = await StepAsync(admin, order, "Deliver", new() { ["ShipmentId"] = Shipment(state, 0) });
        Assert.Equal(("packing", (7, 1, 6)), (Status(state), await LevelsAsync(admin, product)));

        state = await StepAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(line, 1) });
        Assert.Equal(("shipped", (6, 0, 6)), (Status(state), await LevelsAsync(admin, product)));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "Deliver", new() { ["ShipmentId"] = Shipment(state, 0) }));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "Cancel"));
        state = await StepAsync(admin, order, "Deliver", new() { ["ShipmentId"] = Shipment(state, 1) });
        Assert.Equal(("done", (6, 0, 6)), (Status(state), await LevelsAsync(admin, product)));

        Assert.Equal("opening 10 0, reserve 0 4, shipment -3 -3, shipment -1 -1", await MovementsAsync(product));
        await LedgerAgreesAsync(product);
    }

    [Fact]
    public async Task Going_back_before_shipping_gives_the_reservation_back()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 5);
        var order = await OrderAsync((product, 5));
        await StepAsync(admin, order, "Confirm");
        await StepAsync(admin, order, "StartPacking");
        Assert.Equal("confirmed", Status(await StepAsync(admin, order, "StepBack")));
        Assert.Equal((5, 5, 0), await LevelsAsync(admin, product));
        Assert.Equal("new", Status(await StepAsync(admin, order, "StepBack")));
        Assert.Equal((5, 0, 5), await LevelsAsync(admin, product));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "StepBack"));
        await LedgerAgreesAsync(product);
    }

    [Fact]
    public async Task An_order_for_more_than_there_is_is_refused_whole_and_names_what_is_missing()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (plenty, scarce) = (await ProductAsync(admin, 100), await ProductAsync(admin, 3));
        // The same product twice: each line alone would fit.
        var order = await OrderAsync((plenty, 1), (scarce, 2), (scarce, 2));
        var error = await ErrorAsync(admin, order, "Confirm");
        Assert.Equal("NotEnoughStock", error.GetProperty("Code").GetString());
        Assert.Contains("هو 3 والمطلوب 4", error.GetProperty("Message").GetString(), StringComparison.Ordinal);
        Assert.Equal((100, 0, 100), await LevelsAsync(admin, plenty));
        Assert.Equal((3, 0, 3), await LevelsAsync(admin, scarce));
    }

    /// <summary>Ten orders of three for ten pieces, all at once: three fit. Each names its two products in another order, which must not end in a deadlock.</summary>
    [Fact]
    public async Task Many_people_at_once_cannot_sell_more_than_there_is()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (a, b) = (await ProductAsync(admin, 10), await ProductAsync(admin, 1000));
        var orders = new List<int>();
        for (var i = 0; i < 10; i++)
            orders.Add(i % 2 == 0 ? await OrderAsync((a, 3), (b, 1)) : await OrderAsync((b, 1), (a, 3)));
        var answers = await Task.WhenAll(orders.Select(async order =>
        {
            using var answer = await SendAsync(admin, order, "Confirm", 1);
            var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            Assert.True(answer.StatusCode == HttpStatusCode.OK || body.Contains("NotEnoughStock", StringComparison.Ordinal), body);
            return answer.StatusCode == HttpStatusCode.OK;
        }));
        Assert.Equal(3, answers.Count(fits => fits));
        Assert.Equal((10, 9, 1), await LevelsAsync(admin, a));
        Assert.Equal((1000, 3, 997), await LevelsAsync(admin, b));
        await LedgerAgreesAsync(a, b);
    }

    /// <summary>A step waits for the database on its thread. More of them than the server has processors must not keep everybody else waiting.</summary>
    [Fact]
    public async Task While_many_wait_for_the_same_goods_the_server_answers_everybody_else()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 100);
        var orders = new List<int>();
        for (var i = 0; i < Math.Clamp(Environment.ProcessorCount * 5, 20, 40); i++)
            orders.Add(await OrderAsync((product, 1)));
        await using var connection = new NpgsqlConnection(server.Database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var holding = await connection.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await using (var hold = new NpgsqlCommand("""SELECT 1 FROM "WarehouseStock" WHERE "ProductId" = $1 FOR UPDATE""", connection, holding) { Parameters = { new() { Value = product } } })
            await hold.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        var confirming = orders.Select(order => SendAsync(admin, order, "Confirm", 1)).ToList();

        // Looked at from a thread of its own, which does not wait for the others.
        var longest = await Task.Factory.StartNew(() =>
        {
            var longest = TimeSpan.Zero;
            for (var i = 0; i < 20; i++)
            {
                var watch = Stopwatch.StartNew();
                using var answer = admin.GetAsync(new Uri("/health/live", UriKind.Relative)).GetAwaiter().GetResult();
                Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
                longest = watch.Elapsed > longest ? watch.Elapsed : longest;
                Thread.Sleep(50);
            }
            return longest;
        }, TestContext.Current.CancellationToken, TaskCreationOptions.LongRunning, TaskScheduler.Default);
        Assert.All(confirming, one => Assert.False(one.IsCompleted));
        await holding.CommitAsync(TestContext.Current.CancellationToken);

        foreach (var answer in await Task.WhenAll(confirming))
            using (answer)
                Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        Assert.Equal((100, orders.Count, 100 - orders.Count), await LevelsAsync(admin, product));
        Assert.True(longest < TimeSpan.FromSeconds(2), $"Somebody else waited {longest}.");
    }

    /// <summary>A double click or a repeat after a lost answer.</summary>
    [Fact]
    public async Task The_same_request_again_ships_nothing_more()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await OrderAsync((product, 6));
        await StepAsync(admin, order, "Confirm");
        var state = await StepAsync(admin, order, "StartPacking");
        var (version, id) = (Version(state), Guid.NewGuid());
        var part = new Dictionary<string, object?> { ["RequestId"] = id, ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(Lines(state)[0], 2) };
        var answers = await Task.WhenAll(Enumerable.Range(0, 5).Select(async _ =>
        {
            using var answer = await SendAsync(admin, order, "Ship", version, part);
            return (answer.StatusCode, Body: await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        }));
        Assert.All(answers, answer => Assert.True(answer.StatusCode == HttpStatusCode.OK, answer.Body));
        Assert.Equal((8, 4, 4), await LevelsAsync(admin, product));
        Assert.Equal(1L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Shipments" WHERE "OrderId" = {order}"""));

        part["Lines"] = Part(Lines(state)[0], 1);
        Assert.Equal("RequestReused", await RefusedAsync(admin, order, "Ship", part));
        // Two people who saw the same order: the second is told, even with a request of its own.
        part["RequestId"] = Guid.NewGuid();
        using var late = await SendAsync(admin, order, "Ship", version, part);
        Assert.Contains("ConcurrencyConflict", await late.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        part["RequestId"] = null;
        Assert.Equal("RequestIdNeeded", await RefusedAsync(admin, order, "Ship", part));
        await LedgerAgreesAsync(product);
    }

    [Fact]
    public async Task A_part_can_be_cancelled_and_what_was_shipped_cannot()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 10);
        var order = await OrderAsync((product, 5));
        await StepAsync(admin, order, "Confirm");
        var state = await StepAsync(admin, order, "StartPacking");
        var line = Lines(state)[0];
        await StepAsync(admin, order, "Cancel", new() { ["Lines"] = Part(line, 1), ["Reason"] = "طلب العميل" });
        Assert.Equal((10, 4, 6), await LevelsAsync(admin, product));
        await StepAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(line, 2) });
        Assert.Equal("TooMany", await RefusedAsync(admin, order, "Cancel", new() { ["Lines"] = Part(line, 3) }));
        // The rest is cancelled, so the order is on its way with what was shipped.
        state = await StepAsync(admin, order, "Cancel");
        Assert.Equal(("shipped", (8, 0, 8)), (Status(state), await LevelsAsync(admin, product)));

        var whole = await OrderAsync((product, 8));
        await StepAsync(admin, whole, "Confirm");
        Assert.Equal("cancelled", Status(await StepAsync(admin, whole, "Cancel")));
        Assert.Equal((8, 0, 8), await LevelsAsync(admin, product));
        Assert.Equal("cancelled", Status(await StepAsync(admin, await OrderAsync((product, 1)), "Cancel")));
        await LedgerAgreesAsync(product);
    }

    [Fact]
    public async Task Returned_goods_are_sold_again_only_after_they_were_approved()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var desk = await server.WithRightsAsync("test-returns-desk", OrderPermissions.Returns, OrderPermissions.All);
        var product = await ProductAsync(admin, 10);
        var order = await OrderAsync((product, 5));
        await StepAsync(admin, order, "Confirm");
        var state = await StepAsync(admin, order, "StartPacking");
        var line = Lines(state)[0];
        Assert.Equal("TooMany", await RefusedAsync(admin, order, "ExpectReturn", new() { ["Lines"] = Part(line, 1), ["Reason"] = "تالف" }));
        await StepAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(line, 5) });

        Assert.Equal("NeedsReason", await RefusedAsync(desk, order, "ExpectReturn", new() { ["Lines"] = Part(line, 3) }));
        state = await StepAsync(desk, order, "ExpectReturn", new() { ["Lines"] = Part(line, 3), ["Reason"] = "لون آخر" });
        Assert.Equal("TooMany", await RefusedAsync(desk, order, "ExpectReturn", new() { ["Lines"] = Part(line, 3), ["Reason"] = "لون آخر" }));
        var id = state.GetProperty("Returns")[0].GetProperty("ReturnId").GetInt32();
        var it = new Dictionary<string, object?> { ["ReturnId"] = id };
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "ApproveReturn", it));
        await StepAsync(desk, order, "ReceiveReturn", it);
        Assert.Equal((5, 0, 5), await LevelsAsync(admin, product));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "ApproveReturn", it));
        Assert.Equal("InvalidInspection", await RefusedAsync(desk, order, "InspectReturn", new(it) { ["Lines"] = Part(line, 4) }));
        // Two of three can be sold again.
        await StepAsync(desk, order, "InspectReturn", new(it) { ["Lines"] = Part(line, 2) });
        Assert.Equal((5, 0, 5), await LevelsAsync(admin, product));
        Assert.Equal("AccessDenied", await RefusedAsync(desk, order, "ApproveReturn", it));
        await StepAsync(admin, order, "ApproveReturn", it);
        Assert.Equal((7, 0, 7), await LevelsAsync(admin, product));
        Assert.Equal("InvalidStep", await RefusedAsync(admin, order, "ApproveReturn", it));

        // A refused return changes nothing, and its goods can be returned again.
        state = await StepAsync(admin, order, "ExpectReturn", new() { ["Lines"] = Part(line, 2), ["Reason"] = "خطأ" });
        await StepAsync(admin, order, "RefuseReturn", new() { ["ReturnId"] = state.GetProperty("Returns")[1].GetProperty("ReturnId").GetInt32() });
        await StepAsync(admin, order, "ExpectReturn", new() { ["Lines"] = Part(line, 2), ["Reason"] = "خطأ" });
        Assert.Equal((7, 0, 7), await LevelsAsync(admin, product));
        await LedgerAgreesAsync(product);
    }

    [Fact]
    public async Task Goods_are_received_counted_and_moved_between_warehouses()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (main, second) = (await MainAsync(), await WarehouseAsync(admin));
        var product = await ProductAsync(admin, 0);
        await DeskAsync(admin, "Receive", new { ProductId = product, WarehouseId = main, Quantity = 10 });
        await DeskAsync(admin, "Transfer", new { ProductId = product, WarehouseId = main, ToWarehouseId = second, Quantity = 4 });
        Assert.Equal((10, 0, 10), await LevelsAsync(admin, product));

        // Eight is more than either has: the default one gives what it has, and the rest comes from the other.
        var order = await OrderAsync((product, 8));
        var state = await StepAsync(admin, order, "Confirm");
        Assert.Equal([(main, 6), (second, 2)], state.GetProperty("Reservations").EnumerateArray().Select(one => (one.GetProperty("WarehouseId").GetInt32(), one.GetProperty("Quantity").GetInt32())));

        Assert.Equal("NotEnoughStock", await DeskErrorAsync(admin, "Transfer", new { ProductId = product, WarehouseId = second, ToWarehouseId = main, Quantity = 3 }));
        Assert.Equal("SameWarehouse", await DeskErrorAsync(admin, "Transfer", new { ProductId = product, WarehouseId = second, ToWarehouseId = second, Quantity = 1 }));
        Assert.Equal("NeedsReason", await DeskErrorAsync(admin, "Count", new { ProductId = product, WarehouseId = main, Was = 6, Quantity = 7 }));
        Assert.Equal("StockChanged", await DeskErrorAsync(admin, "Count", new { ProductId = product, WarehouseId = main, Was = 5, Quantity = 7, Reason = "جرد" }));
        Assert.Equal("BelowReserved", await DeskErrorAsync(admin, "Count", new { ProductId = product, WarehouseId = main, Was = 6, Quantity = 5, Reason = "جرد" }));
        Assert.Equal("InvalidQuantity", await DeskErrorAsync(admin, "Receive", new { ProductId = product, WarehouseId = main, Quantity = -1 }));
        Assert.Equal("NoSuchWarehouse", await DeskErrorAsync(admin, "Receive", new { ProductId = product, WarehouseId = 999_999, Quantity = 1 }));
        await DeskAsync(admin, "Count", new { ProductId = product, WarehouseId = main, Was = 6, Quantity = 7, Reason = "جرد" });
        Assert.Equal((11, 8, 3), await LevelsAsync(admin, product));

        // One warehouse that has everything is better than two parcels, also when it is not the default one.
        var other = await ProductAsync(admin, 2);
        await DeskAsync(admin, "Receive", new { ProductId = other, WarehouseId = second, Quantity = 5 });
        state = await StepAsync(admin, await OrderAsync((other, 4)), "Confirm");
        Assert.Equal(second, Assert.Single(state.GetProperty("Reservations").EnumerateArray()).GetProperty("WarehouseId").GetInt32());

        using var editor = await server.WithRightsAsync("test-stock-editor", ProductPermissions.Edit);
        Assert.Equal("AccessDenied", await DeskErrorAsync(editor, "Receive", new { ProductId = product, WarehouseId = main, Quantity = 1 }));
        await LedgerAgreesAsync(product, other);
    }

    [Fact]
    public async Task A_warehouse_with_goods_and_the_default_one_stay_in_use()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var warehouse = await WarehouseAsync(admin);
        var product = await ProductAsync(admin, 0);
        await DeskAsync(admin, "Receive", new { ProductId = product, WarehouseId = warehouse, Quantity = 1 });
        Assert.Equal("WarehouseInUse", await SaveAsync(warehouse, new { IsActive = 0, Version = 1 }));
        await DeskAsync(admin, "Transfer", new { ProductId = product, WarehouseId = warehouse, ToWarehouseId = await MainAsync(), Quantity = 1 });
        Assert.Null(await SaveAsync(warehouse, new { IsActive = 0, Version = 1 }));
        Assert.Equal("NoSuchWarehouse", await DeskErrorAsync(admin, "Receive", new { ProductId = product, WarehouseId = warehouse, Quantity = 1 }));
        var version = await server.Database.ReadAsync<int>("""SELECT "Version" FROM "Warehouses" WHERE "IsDefault" """);
        Assert.Equal("DefaultStays", await SaveAsync(await MainAsync(), new { IsActive = 0, Version = version }));
        Assert.Equal("DefaultStays", await SaveAsync(await MainAsync(), new { IsDefault = false, Version = version }));

        async Task<string?> SaveAsync(int id, object entity)
        {
            using var answer = await AdminServer.CallAsync(admin, "/Services/Inventory/Warehouse/Update", JsonSerializer.Serialize(new { EntityId = id, Entity = entity }));
            var body = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
            return answer.StatusCode == HttpStatusCode.OK ? null : body.GetProperty("Error").GetProperty("Code").GetString();
        }
    }

    [Fact]
    public async Task The_database_itself_refuses_to_oversell_and_to_change_the_ledger()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 2);
        foreach (var sql in new[]
        {
            $"""UPDATE "WarehouseStock" SET "Reserved" = 3 WHERE "ProductId" = {product} RETURNING 1""",
            $"""UPDATE "WarehouseStock" SET "OnHand" = -1 WHERE "ProductId" = {product} RETURNING 1""",
            $"""UPDATE "StockMovements" SET "OnHandChange" = 5 WHERE "ProductId" = {product} RETURNING 1""",
            $"""DELETE FROM "StockMovements" WHERE "ProductId" = {product} RETURNING 1""",
        })
            await Assert.ThrowsAsync<PostgresException>(() => server.Database.ReadAsync<int>(sql));
    }

    [Fact]
    public async Task A_deleted_product_leaves_its_movements_and_a_last_one()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, 7);
        using var answer = await AdminServer.CallAsync(admin, "/Services/Sales/Product/Delete", JsonSerializer.Serialize(new { ProductIds = new[] { product } }));
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        Assert.Equal("opening 7 0, removed -7 0", await MovementsAsync(product));
        using var reader = await server.WithRightsAsync("test-ledger-reader", InventoryPermissions.View);
        using var list = await AdminServer.CallAsync(reader, "/Services/Inventory/StockMovement/List", JsonSerializer.Serialize(new { EqualityFilter = new { ProductId = product } }));
        Assert.Contains("\"TotalCount\":2", await list.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        using var stranger = await server.WithRightsAsync("test-ledger-stranger", ProductPermissions.View);
        using var refused = await AdminServer.CallAsync(stranger, "/Services/Inventory/StockMovement/List");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
    }

    [Fact]
    public async Task Every_step_needs_its_right()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var viewer = await server.WithRightsAsync("test-flow-view", OrderPermissions.All);
        using var canceller = await server.WithRightsAsync("test-flow-cancel", OrderPermissions.Cancel, OrderPermissions.All);
        var order = await OrderAsync((await ProductAsync(admin, 5), 1));
        foreach (var step in new[] { "Confirm", "ReserveMissing", "StartPacking", "StepBack", "Ship", "Deliver", "Cancel", "ExpectReturn", "ReceiveReturn", "InspectReturn", "ApproveReturn", "RefuseReturn" })
            Assert.Equal("AccessDenied", await RefusedAsync(viewer, order, step));
        Assert.Equal("AccessDenied", await RefusedAsync(canceller, order, "Confirm"));
        Assert.Equal("cancelled", Status(await StepAsync(canceller, order, "Cancel")));
    }

    /// <summary>What a database from before has: one number for each product, and orders that never touched it.</summary>
    [Fact]
    public async Task Products_and_orders_from_before_come_along_and_back()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        var migrator = factory.Services.GetRequiredService<DatabaseMigrator>();
        var versions = DatabaseMigrator.KnownVersions.Order().ToList();
        migrator.Down(versions[versions.IndexOf(202612240200) - 1]);
        await database.ReadAsync<int>("""
            INSERT INTO "Categories" ("ArabicName", "InsertDate", "InsertUserId") VALUES ('فئة', now(), 0);
            INSERT INTO "Products" ("Code", "ArabicName", "CategoryId", "Price", "Stock", "InsertDate", "InsertUserId") VALUES ('AA-101', 'أول', 1, 5, 10, now(), 0), ('AA-102', 'ثان', 1, 5, 0, now(), 0);
            INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId")
            SELECT 'عميل', now() - interval '1 day' * (10 - n), s, 'cash', 1, now(), 0 FROM unnest(ARRAY['new', 'packing', 'packing', 'shipped', 'done', 'cancelled']) WITH ORDINALITY AS o(s, n);
            INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", 1, 6, 5 FROM "Orders";
            SELECT 1
            """);
        migrator.Up();
        Assert.Equal("10 10, 0 0", await database.ReadAsync<string>("""SELECT string_agg("OnHand" || ' ' || "Reserved", ', ' ORDER BY "ProductId") FROM "WarehouseStock" """));
        // The older of the two orders in preparation has all it needs, and the other what was left.
        Assert.Equal("new 0 0 0, packing 6 0 0, packing 4 0 0, shipped 0 6 0, done 0 6 0, cancelled 0 0 6", await database.ReadAsync<string>("""
            SELECT string_agg(concat_ws(' ', o."Status", COALESCE(r."Quantity", 0), l."Shipped", l."Cancelled"), ', ' ORDER BY o."OrderId")
            FROM "Orders" o JOIN "OrderLines" l USING ("OrderId") LEFT JOIN "Reservations" r USING ("OrderLineId")
            """));
        Assert.Equal("2 1", await database.ReadAsync<string>("""SELECT count(*) || ' ' || count("DeliveredDate") FROM "Shipments" """));
        Assert.Equal(10L, await database.ReadAsync<long>("""SELECT sum("OnHandChange") FROM "StockMovements" """));

        await database.ReadAsync<int>("""UPDATE "WarehouseStock" SET "OnHand" = 12 WHERE "ProductId" = 1 RETURNING 1""");
        migrator.Down(versions[versions.IndexOf(202612240200) - 1]);
        Assert.Equal("12 0", await database.ReadAsync<string>("""SELECT string_agg("Stock"::text, ' ' ORDER BY "ProductId") FROM "Products" """));
    }

    [Fact]
    public async Task What_happened_to_the_goods_is_in_the_audit_log()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await OrderAsync((await ProductAsync(admin, 5), 2));
        await StepAsync(admin, order, "Confirm");
        var state = await StepAsync(admin, order, "StartPacking");
        await StepAsync(admin, order, "Ship", new() { ["WarehouseId"] = await MainAsync(), ["Lines"] = Part(Lines(state)[0], 1) });
        var fields = await server.Database.ReadAsync<string>($"""
            SELECT string_agg(c->>'Field', ' ' ORDER BY "AuditEntryId") FROM "AuditEntries", jsonb_array_elements("Changes") c WHERE "RecordType" = 'Sales.Order' AND "RecordId" = '{order}'
            """);
        Assert.Equal("Status Status ShippedGoods", fields);
    }

    // ---- helpers

    [Fact]
    public async Task Whoever_looks_after_the_stock_hears_once_that_a_product_reached_its_limit()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var keeper = await server.WithRightsAsync("test-stock-keeper", ProductPermissions.View, ProductPermissions.Stock);
        using var viewer = await server.WithRightsAsync("test-stock-viewer", ProductPermissions.View);
        var product = await ProductAsync(admin, 10);
        await server.Database.ReadAsync<int>($"""UPDATE "Products" SET "LowStockLimit" = 4 WHERE "ProductId" = {product} RETURNING 1""");
        var second = await WarehouseAsync(admin);
        await DeskAsync(admin, "Transfer", new { ProductId = product, WarehouseId = await MainAsync(), ToWarehouseId = second, Quantity = 8 });
        Assert.Equal("", await ToldAsync());

        await StepAsync(admin, await OrderAsync((product, 5)), "Confirm");
        Assert.Equal("", await ToldAsync());
        var order = await OrderAsync((product, 1));
        await StepAsync(admin, order, "Confirm");
        Assert.Equal("test-stock-keeper 4 4", await ToldAsync());
        // Lower still, and shipped: nothing new.
        await StepAsync(admin, await OrderAsync((product, 1)), "Confirm");
        Assert.Equal("test-stock-keeper 4 4", await ToldAsync());

        Task<string?> ToldAsync() => server.Database.ReadAsync<string>($"""
            SELECT coalesce(string_agg(concat_ws(' ', u."Username", n."Values"->>2, n."Values"->>3), ', '), '') FROM "Notices" n JOIN "Users" u USING ("UserId")
            WHERE n."Kind" = 'StockLow' AND u."Username" LIKE 'test-stock-%' AND n."Values"->>1 = (SELECT "Code" FROM "Products" WHERE "ProductId" = {product})
            """)!;
    }

    private async Task LedgerAgreesAsync(params int[] products)
    {
        foreach (var product in products)
        {
            Assert.Equal(0L, await server.Database.ReadAsync<long>($"""
                SELECT count(*) FROM "WarehouseStock" s, LATERAL (SELECT COALESCE(sum("OnHandChange"), 0) AS h, COALESCE(sum("ReservedChange"), 0) AS r
                    FROM "StockMovements" m WHERE m."ProductId" = s."ProductId" AND m."WarehouseId" = s."WarehouseId") m
                WHERE s."ProductId" = {product} AND (s."OnHand" <> h OR s."Reserved" <> r)
                """));
            Assert.Equal(0L, await server.Database.ReadAsync<long>($"""
                SELECT count(*) FROM "WarehouseStock" s WHERE s."ProductId" = {product} AND s."Reserved" <>
                    (SELECT COALESCE(sum(r."Quantity"), 0) FROM "Reservations" r JOIN "OrderLines" l USING ("OrderLineId") WHERE l."ProductId" = s."ProductId" AND r."WarehouseId" = s."WarehouseId")
                """));
            // What the database keeps for the lists.
            Assert.Equal(0L, await server.Database.ReadAsync<long>("""
                SELECT count(*) FROM "Orders" o LEFT JOIN "OrderSizes" s USING ("OrderId") WHERE s."Lines" IS DISTINCT FROM (SELECT count(*) FROM "OrderLines" l WHERE l."OrderId" = o."OrderId")
                """));
            Assert.Equal(await server.Database.ReadAsync<string>($"""SELECT sum("OnHand") || ' ' || sum("Reserved") FROM "WarehouseStock" WHERE "ProductId" = {product}"""),
                await server.Database.ReadAsync<string>($"""SELECT "OnHand" || ' ' || "Reserved" FROM "ProductStock" WHERE "ProductId" = {product}"""));
        }
    }

    private Task<string?> MovementsAsync(int product) => server.Database.ReadAsync<string>(
        $"""SELECT string_agg(concat_ws(' ', "Kind", "OnHandChange", "ReservedChange"), ', ' ORDER BY "MovementId") FROM "StockMovements" WHERE "ProductId" = {product}""");

    private Task<int> MainAsync() => server.Database.ReadAsync<int>("""SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault" """);

    private static async Task<int> WarehouseAsync(HttpClient browser)
    {
        var number = Interlocked.Increment(ref lastCode);
        return (await AskAsync(browser, "Inventory/Warehouse/Create", new { Entity = new { Code = $"W-{number}", ArabicName = $"مستودع {number}" } })).GetProperty("EntityId").GetInt32();
    }

    private static async Task<int> ProductAsync(HttpClient browser, int stock)
    {
        var number = Interlocked.Increment(ref lastCode);
        var category = (await AskAsync(browser, "Sales/Category/Create", new { Entity = new { ArabicName = $"فئة المخزون {number}" } })).GetProperty("EntityId").GetInt32();
        return (await AskAsync(browser, "Sales/Product/Create", new { Entity = new { Code = $"ST-{number}", ArabicName = $"منتج {number}", CategoryId = category, Price = 10, OpeningStock = stock } })).GetProperty("EntityId").GetInt32();
    }

    private async Task<int> OrderAsync(params (int Product, int Quantity)[] lines) => await server.Database.ReadAsync<int>($"""
        WITH o AS (INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") VALUES ('عميل المخزون', now(), 'cash', 23, now(), 0) RETURNING "OrderId"),
        l AS (INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", p, q, 10 FROM o, (VALUES {string.Join(',', lines.Select(line => $"({line.Product}, {line.Quantity})"))}) AS v(p, q))
        SELECT "OrderId" FROM o
        """);

    private static async Task<(int OnHand, int Reserved, int Available)> LevelsAsync(HttpClient browser, int product)
    {
        var row = (await AskAsync(browser, "Sales/Product/Retrieve", new { EntityId = product })).GetProperty("Entity");
        return (row.GetProperty("Stock").GetInt32(), row.GetProperty("Reserved").GetInt32(), row.GetProperty("Available").GetInt32());
    }

    private static OrderPart[] Part(long line, int quantity) => [new() { OrderLineId = line, Quantity = quantity }];
    private static string? Status(JsonElement state) => state.GetProperty("Order").GetProperty("Status").GetString();
    private static int Version(JsonElement state) => state.GetProperty("Order").GetProperty("Version").GetInt32();
    private static List<long> Lines(JsonElement state) => [.. state.GetProperty("Order").GetProperty("Lines").EnumerateArray().Select(line => line.GetProperty("OrderLineId").GetInt64())];
    private static int Shipment(JsonElement state, int at) => state.GetProperty("Shipments")[at].GetProperty("ShipmentId").GetInt32();

    private static Task<HttpResponseMessage> SendAsync(HttpClient browser, int order, string step, int version, Dictionary<string, object?>? more = null) =>
        AdminServer.CallAsync(browser, $"/Services/Sales/Order/{step}", JsonSerializer.Serialize(new Dictionary<string, object?> { ["RequestId"] = Guid.NewGuid(), ["OrderId"] = order, ["Version"] = version }
            .Concat(more ?? []).GroupBy(one => one.Key).ToDictionary(group => group.Key, group => group.Last().Value)));

    private async Task<JsonElement> StepAsync(HttpClient browser, int order, string step, Dictionary<string, object?>? more = null)
    {
        using var answer = await SendAsync(browser, order, step, await VersionAsync(order), more);
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{step}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private async Task<JsonElement> ErrorAsync(HttpClient browser, int order, string step, Dictionary<string, object?>? more = null)
    {
        using var answer = await SendAsync(browser, order, step, await VersionAsync(order), more);
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, $"{step} was not refused: {body}");
        return JsonDocument.Parse(body).RootElement.GetProperty("Error");
    }

    private async Task<string?> RefusedAsync(HttpClient browser, int order, string step, Dictionary<string, object?>? more = null) => (await ErrorAsync(browser, order, step, more)).GetProperty("Code").GetString();

    private Task<int> VersionAsync(int order) => server.Database.ReadAsync<int>(string.Create(CultureInfo.InvariantCulture, $"""SELECT "Version" FROM "Orders" WHERE "OrderId" = {order}"""));

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private static string WithId(object request) => JsonSerializer.Serialize(request).Insert(1, $"\"RequestId\":\"{Guid.NewGuid()}\",");

    private static async Task DeskAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/Inventory/Stock/{action}", WithId(request));
        Assert.True(answer.StatusCode == HttpStatusCode.OK, await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private static async Task<string?> DeskErrorAsync(HttpClient browser, string action, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/Inventory/Stock/{action}", WithId(request));
        Assert.NotEqual(HttpStatusCode.OK, answer.StatusCode);
        return JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement.GetProperty("Error").GetProperty("Code").GetString();
    }
}
