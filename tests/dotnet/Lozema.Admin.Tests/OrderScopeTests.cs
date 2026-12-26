using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Sales;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>SEC-05 for orders: each role opens the own orders, those of the teams, those of the warehouses or all, and no way around it.</summary>
public sealed class OrderScopeTests(AdminServer server)
{
    private static int lastCode = 700_000;

    [Fact]
    public async Task Somebody_with_the_plain_right_meets_only_the_own_orders_everywhere()
    {
        using var admin = await server.AdministratorAsync();
        using var sara = await server.PersonAsync(OrderPermissions.Edit, OrderPermissions.ChangeStatus, OrderPermissions.Cancel, OrderPermissions.Payments, OrderPermissions.ApproveRefunds, TaskPermissions.View);
        var (product, customer) = (await ProductAsync(admin), Unique("عميل"));
        var (own, other) = (await OrderAsync(sara, product, customer), await OrderAsync(admin, product, customer));

        Assert.Equal([own], await FoundAsync(sara, customer));
        Assert.Equal(2, (await FoundAsync(admin, customer)).Count);
        Assert.Equal(1, (await sara.OkAsync("Sales/Order/CountByStatus", new { })).GetProperty("All").GetInt32());
        Assert.Equal(1, (await sara.OkAsync("Sales/Order/Sum", new { ContainsText = customer })).GetProperty("Lines").GetInt32());
        // Nobody asks for more with a condition of their own.
        Assert.Equal([own], await FoundAsync(sara, customer, new { ContainsText = customer, Criteria = JsonDocument.Parse($"""[[["OrderId"],"=",{other}],"or",[["OrderId"],"=",{own}]]""").RootElement }));
        using (var export = await AdminServer.CallAsync(sara.Browser, "/Services/Sales/Order/Export", JsonSerializer.Serialize(new { Format = "csv", TimeZone = "Asia/Riyadh", ContainsText = customer })))
            Assert.Equal(2, (await export.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Trim().Split('\n').Length);
        var found = await sara.Browser.GetStringAsync(new Uri($"/search?q={Uri.EscapeDataString(customer)}", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Contains($"/orders/{own}\"", found, StringComparison.Ordinal);
        Assert.DoesNotContain($"/orders/{other}\"", found, StringComparison.Ordinal);

        foreach (var address in new[] { "/orders/{0}", "/orders/{0}/messages" })
        {
            Assert.Equal(HttpStatusCode.OK, await OpenAsync(sara, address, own));
            Assert.Equal(HttpStatusCode.NotFound, await OpenAsync(sara, address, other));
        }
        Assert.NotEqual(HttpStatusCode.OK, await OpenAsync(sara, "/orders/{0}/edit", other));
        using (var letter = await AdminServer.PostAsync(sara.Browser, $"/orders/{other}/messages", ("email", "elsewhere@example.com"), ("language", "en")))
            Assert.Equal(HttpStatusCode.NotFound, letter.StatusCode);
        Assert.Null(await server.Database.ReadAsync<string>($"""SELECT "CustomerEmail" FROM "Orders" WHERE "OrderId" = {other}"""));

        // As if it did not exist, whatever is asked, and nothing of it changed.
        Assert.Equal("EntityNotFound", await sara.RefusedAsync("Sales/Order/Retrieve", new { EntityId = other }));
        Assert.Equal("EntityNotFound", await sara.RefusedAsync("Sales/Order/State", new { OrderId = other }));
        Assert.Equal("EntityNotFound", await sara.RefusedAsync("Sales/OrderMoney/Preview", new { OrderId = other }));
        foreach (var step in new[] { "Order/Confirm", "Order/Cancel", "OrderMoney/Pay" })
            Assert.Equal("EntityNotFound", await sara.RefusedAsync("Sales/" + step, new { RequestId = Guid.NewGuid(), OrderId = other, Version = 1 }));
        Assert.Equal("EntityNotFound", await sara.RefusedAsync("Sales/Order/SaveDraft", Draft(product, customer, other)));
        Assert.Equal("new 1", await server.Database.ReadAsync<string>($"""SELECT "Status" || ' ' || "Version" FROM "Orders" WHERE "OrderId" = {other}"""));
        await sara.OkAsync("Sales/Order/Confirm", new { RequestId = Guid.NewGuid(), OrderId = own, Version = 1 });
        await StepAsync(admin, other, "Order/Confirm");

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var report = await FigureAsync(sara, "Reports/Orders", new { From = today.AddDays(-1), To = today.AddDays(1), TimeZone = "UTC" });
        Assert.Equal(1, report.GetProperty("Rows").EnumerateArray().Sum(row => row.GetProperty("Orders").GetInt32()));
        Assert.Equal(1, (await FigureAsync(sara, "Reports/Products", new { From = today.AddDays(-1), To = today.AddDays(1), TimeZone = "UTC" })).GetProperty("Rows").EnumerateArray().Sum(row => row.GetProperty("Lines").GetInt32()));
        Assert.Equal(1, (await FigureAsync(sara, "Dashboard/Sales", new { Days = 7, TimeZone = "UTC" })).GetProperty("Current").GetProperty("Orders").GetInt32());
        Assert.Equal(1, (await FigureAsync(sara, "Dashboard/Progress", new { Days = 7, TimeZone = "UTC" })).GetProperty("Placed").GetInt32());
        Assert.Equal(20, Assert.Single((await FigureAsync(sara, "Dashboard/TopCategories", new { Days = 7, TimeZone = "UTC" })).GetProperty("Categories").EnumerateArray()).GetProperty("Total").GetDecimal());
        using var connection = server.Services.GetRequiredService<Serenity.Data.ISqlConnections>().NewByKey("Default");
        var records = server.Services.GetServices<ITaskRecordProvider>().OfType<OrderRecords>().Single();
        Assert.Equal(own.ToString(CultureInfo.InvariantCulture), Assert.Single(records.Read(connection, new(sara.UserId, 1, right => right == OrderPermissions.View), [$"{own}", $"{other}"])).RecordId);
    }

    [Fact]
    public async Task A_team_opens_the_orders_of_its_members_while_it_is_active()
    {
        using var admin = await server.AdministratorAsync();
        using var lead = await server.PersonAsync(OrderPermissions.Team);
        using var member = await server.PersonAsync(OrderPermissions.Edit);
        using var outsider = await server.PersonAsync(OrderPermissions.Edit);
        var (product, customer) = (await ProductAsync(admin), Unique("عميل"));
        var seen = await OrderAsync(member, product, customer);
        await OrderAsync(outsider, product, customer);
        Assert.Empty(await FoundAsync(lead, customer));

        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { lead.UserId }, new { member.UserId } } } })).GetProperty("Entity");
        Assert.Equal([seen], await FoundAsync(lead, customer));
        Assert.Equal([seen], await FoundAsync(member, customer));
        await admin.OkAsync("Team/Save", new { TeamId = team.Number("TeamId"), Version = team.Number("Version"), Entity = new { IsActive = 0 } });
        Assert.Empty(await FoundAsync(lead, customer));
    }

    [Fact]
    public async Task A_warehouse_opens_what_reserves_or_left_there()
    {
        using var admin = await server.AdministratorAsync();
        using var keeper = await server.PersonAsync(OrderPermissions.Warehouse, OrderPermissions.ChangeStatus);
        using var elsewhere = await server.PersonAsync(OrderPermissions.Warehouse);
        var main = await server.Database.ReadAsync<int>("""SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault" """);
        var empty = (await admin.OkAsync("Inventory/Warehouse/Create", new { Entity = new { Code = $"S{Interlocked.Increment(ref lastCode)}", ArabicName = "مستودع النطاق" } })).Number("EntityId");
        await admin.OkAsync("Administration/UserWarehouse/Update", new { keeper.UserId, Warehouses = new[] { main } });
        await admin.OkAsync("Administration/UserWarehouse/Update", new { elsewhere.UserId, Warehouses = new[] { empty } });
        Assert.Contains("\"Warehouses\"", await server.Database.ReadAsync<string>($"""SELECT "Changes"::text FROM "AuditEntries" WHERE "RecordType" = 'Administration.User' AND "RecordId" = '{keeper.UserId}' ORDER BY "AuditEntryId" DESC LIMIT 1"""), StringComparison.Ordinal);

        var (product, customer) = (await ProductAsync(admin), Unique("عميل"));
        var order = await OrderAsync(admin, product, customer);
        // A draft is in no warehouse.
        Assert.Empty(await FoundAsync(keeper, customer));
        await StepAsync(admin, order, "Order/Confirm");
        Assert.Equal([order], await FoundAsync(keeper, customer));
        await StepAsync(keeper, order, "Order/StartPacking");
        var line = (await keeper.OkAsync("Sales/Order/State", new { OrderId = order })).GetProperty("Order").GetProperty("Lines")[0].GetProperty("OrderLineId").GetInt64();
        await StepAsync(keeper, order, "Order/Ship", new { WarehouseId = main, Lines = new[] { new { OrderLineId = line, Quantity = 2 } } });
        Assert.Equal([order], await FoundAsync(keeper, customer));
        Assert.Empty(await FoundAsync(elsewhere, customer));
        await admin.OkAsync("Administration/UserWarehouse/Update", new { keeper.UserId, Warehouses = Array.Empty<int>() });
        Assert.Empty(await FoundAsync(keeper, customer));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Administration/UserWarehouse/Update", new { keeper.UserId, Warehouses = (int[])[999_999] }));
    }

    /// <summary>A right that reaches as far as a team or a warehouse means something else for each person, so only somebody who sees all orders gives it.</summary>
    [Fact]
    public async Task Nobody_opens_more_orders_than_they_see_themselves()
    {
        using var admin = await server.AdministratorAsync();
        using var officer = await server.PersonAsync(AdministrationPermissions.Security, OrderPermissions.Team, OrderPermissions.Warehouse, TaskPermissions.Teams);
        using var chief = await server.PersonAsync(AdministrationPermissions.Security, OrderPermissions.All, TaskPermissions.Teams);
        using var person = await server.PersonAsync();
        object Rights(string right) => new { person.UserId, Rights = new Dictionary<string, bool> { [right] = true } };
        await officer.OkAsync("Administration/UserPermission/Update", Rights(OrderPermissions.View));
        foreach (var right in new[] { OrderPermissions.All, OrderPermissions.Team, OrderPermissions.Warehouse })
            Assert.Equal("MoreThanOwn", await officer.RefusedAsync("Administration/UserPermission/Update", Rights(right)));
        await chief.OkAsync("Administration/UserPermission/Update", Rights(OrderPermissions.Warehouse));
        Assert.Equal("MoreThanOwn", await officer.RefusedAsync("Administration/UserWarehouse/Update", new { person.UserId, Warehouses = Array.Empty<int>() }));
        Assert.Equal("OwnAccess", await officer.RefusedAsync("Administration/UserWarehouse/Update", new { officer.UserId, Warehouses = (int[])[1] }));
        Assert.Equal("AccessDenied", await person.RefusedAsync("Administration/UserWarehouse/List", new { person.UserId }));

        // The own team would open the orders of whoever is put into it.
        object Team(params int[] people) => new { Entity = new { ArabicName = Unique("فريق"), Members = people.Select(id => new { UserId = id }) } };
        Assert.Equal("MoreThanOwn", await officer.RefusedAsync("Team/Save", Team(officer.UserId, person.UserId)));
        await officer.OkAsync("Team/Save", Team(person.UserId));
        await chief.OkAsync("Team/Save", Team(officer.UserId, person.UserId));
    }

    [Fact]
    public async Task A_request_for_a_refund_reaches_only_those_who_see_the_order()
    {
        using var admin = await server.AdministratorAsync();
        using var near = await server.PersonAsync(OrderPermissions.ApproveRefunds, OrderPermissions.All);
        using var far = await server.PersonAsync(OrderPermissions.ApproveRefunds);
        var order = await OrderAsync(admin, await ProductAsync(admin), Unique("عميل"));
        await StepAsync(admin, order, "Order/Confirm");
        await StepAsync(admin, order, "OrderMoney/Pay", new { Amount = 23, Method = "card", PaidOn = DateOnly.FromDateTime(DateTime.UtcNow) });
        await StepAsync(admin, order, "Order/Cancel");
        Assert.Equal((1L, 0L), (await ToldAsync(near), await ToldAsync(far)));
        int Refunds(JsonElement list) => list.GetProperty("Entities").EnumerateArray().Count(one => one.Number("OrderId") == order);
        Assert.Equal((1, 0), (Refunds(await near.OkAsync("Sales/Refund/List", new { })), Refunds(await far.OkAsync("Sales/Refund/List", new { }))));

        Task<long> ToldAsync(Colleague who) => server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Notices" WHERE "UserId" = {who.UserId} AND "Kind" = 'RefundRequested'""");
    }

    [Fact]
    public async Task An_update_takes_no_order_away_from_anybody()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        var migrator = factory.Services.GetRequiredService<DatabaseMigrator>();
        var versions = DatabaseMigrator.KnownVersions.Order().ToList();
        migrator.Down(versions[versions.IndexOf(202612260900) - 1]);
        await database.ReadAsync<int>("""
            INSERT INTO "Roles" ("RoleKey", "RoleName", "InsertDate", "InsertUserId") VALUES ('desk', 'desk', now(), 0), ('goods', 'goods', now(), 0);
            INSERT INTO "RolePermissions" ("RoleId", "PermissionKey") SELECT "RoleId", k FROM "Roles", (VALUES ('desk', 'Orders:Cancel'), ('desk', 'Orders:Edit'), ('goods', 'Products:View')) v(r, k) WHERE "RoleKey" = r;
            """);
        migrator.Up();
        Assert.Equal("desk", await database.ReadAsync<string>("""SELECT string_agg("RoleKey", ',') FROM "RolePermissions" JOIN "Roles" USING ("RoleId") WHERE "PermissionKey" = 'Orders:All'"""));
    }

    private static object Draft(int product, string customer, int? order = null) =>
        new { RequestId = Guid.NewGuid(), OrderId = order, Version = order is null ? (int?)null : 1, CustomerName = customer, Payment = "card", Lines = new[] { new { ProductId = product, Quantity = 2 } } };

    private static async Task<int> OrderAsync(Colleague who, int product, string customer) => (await who.OkAsync("Sales/Order/SaveDraft", Draft(product, customer))).Number("OrderId");

    private static async Task<int> ProductAsync(Colleague admin)
    {
        var number = Interlocked.Increment(ref lastCode);
        var category = (await admin.OkAsync("Sales/Category/Create", new { Entity = new { ArabicName = $"فئة النطاق {number}" } })).Number("EntityId");
        return (await admin.OkAsync("Sales/Product/Create", new { Entity = new { Code = $"SC-{number}", ArabicName = $"منتج {number}", CategoryId = category, Price = 10, Status = "active", OpeningStock = 100 } })).Number("EntityId");
    }

    private async Task StepAsync(Colleague who, int order, string step, object? more = null)
    {
        var request = JsonSerializer.SerializeToNode(more ?? new { })!.AsObject();
        (request["RequestId"], request["OrderId"], request["Version"]) = (Guid.NewGuid(), order, await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Orders" WHERE "OrderId" = {order}"""));
        await who.OkAsync("Sales/" + step, request);
    }

    private static async Task<JsonElement> FigureAsync(Colleague who, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(who.Browser, $"/Services/{service}", JsonSerializer.Serialize(request));
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {text}");
        return JsonDocument.Parse(text).RootElement;
    }

    private static async Task<List<int>> FoundAsync(Colleague who, string customer, object? request = null) =>
        [.. (await who.OkAsync("Sales/Order/List", request ?? new { ContainsText = customer, Take = 50 })).List("Entities").Select(order => order.Number("OrderId"))];

    private static async Task<HttpStatusCode> OpenAsync(Colleague who, string address, int order)
    {
        using var answer = await who.GetAsync(string.Format(CultureInfo.InvariantCulture, address, order));
        return answer.StatusCode;
    }
}
