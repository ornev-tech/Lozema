using System.Globalization;
using System.Net;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-04.2: finding products (WF-2), changing several at once (WF-4), orders, and two people editing one record.</summary>
public sealed class SalesTests(AdminServer server)
{
    private static readonly string[] withProducts = ["Products"];
    private static int lastCode = 100_000;

    [Fact]
    public async Task Only_the_confirmed_fields_are_in_the_database()
    {
        var columns = await server.Database.ReadAsync<string>("""
            SELECT string_agg(column_name, ' ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_name = 'Products' AND is_generated = 'NEVER'
            """);
        Assert.Equal("ProductId Code ArabicName EnglishName CategoryId Status Price Cost TaxRate Stock LowStockLimit AvailableSince Note " +
            "Version InsertDate InsertUserId UpdateDate UpdateUserId", columns);
        // Not a field: the database makes it from the code and the two names, for the search box, and nobody can write or see it.
        Assert.Equal("SearchText", await server.Database.ReadAsync<string>("""
            SELECT string_agg(column_name, ' ') FROM information_schema.columns WHERE table_name = 'Products' AND is_generated <> 'NEVER'
            """));
    }

    [Fact]
    public async Task A_product_is_saved_read_and_checked()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة الحفظ");
        var code = NewCode();
        var id = await IdAsync(admin, "Product/Create", new { Entity = new { Code = $" {code.ToLowerInvariant()} ", ArabicName = "كرسي مكتب", EnglishName = "", CategoryId = category, Price = 640.5 } });
        var product = await ReadAsync(admin, "Product", id);
        Assert.Equal(code, product.GetProperty("Code").GetString());
        Assert.False(product.TryGetProperty("EnglishName", out _));
        Assert.Equal(("draft", 640.5m, 15, 0, "out", 1), (product.GetProperty("Status").GetString(), product.GetProperty("Price").GetDecimal(), product.GetProperty("TaxRate").GetInt32(),
            product.GetProperty("Stock").GetInt32(), product.GetProperty("StockState").GetString(), product.GetProperty("Version").GetInt32()));
        Assert.Equal("فئة الحفظ", product.GetProperty("CategoryArabicName").GetString());
        Assert.Equal(await server.Database.ReadAsync<string>($"""SELECT "DisplayName" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'"""), product.GetProperty("LastChangedBy").GetString());

        await RefusedAsync("UniqueViolation", "Code", new { Code = code, ArabicName = "كرسي آخر", CategoryId = category, Price = 1 });
        await RefusedAsync("InvalidCode", "Code", new { Code = "FU1007", ArabicName = "كرسي", CategoryId = category, Price = 1 });
        await RefusedAsync("NameTooShort", "ArabicName", new { Code = NewCode(), ArabicName = " كر ", CategoryId = category, Price = 1 });
        await RefusedAsync("InvalidPrice", "Price", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 0 });
        await RefusedAsync("InvalidPrice", "Price", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 1.005 });
        await RefusedAsync("InvalidPrice", "Price", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 10_000_000_000m });
        await RefusedAsync("InvalidCost", "Cost", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 1, Cost = -1 });
        await RefusedAsync("InvalidTax", "TaxRate", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 1, TaxRate = 5 });
        await RefusedAsync("InvalidQuantity", "OpeningStock", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = category, Price = 1, OpeningStock = -1 });
        await RefusedAsync("NoSuchCategory", "CategoryId", new { Code = NewCode(), ArabicName = "كرسي", CategoryId = 999_999, Price = 1 });

        async Task RefusedAsync(string error, string field, object entity)
        {
            var refused = await ErrorAsync(admin, "Product/Create", new { Entity = entity });
            Assert.Equal((error, field), (refused.GetProperty("Code").GetString(), refused.GetProperty("Arguments").GetString()));
        }
    }

    [Fact]
    public async Task A_category_stands_below_another_one_but_never_below_itself()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var ids = new List<int>();
        for (var level = 1; level <= CategorySaveHandler.MostLevels; level++)
            ids.Add(await IdAsync(admin, "Category/Create", new { Entity = new { ArabicName = $"مستوى الشجرة {level}", ParentId = level == 1 ? (int?)null : ids[^1] } }));
        Assert.Equal("TooManyLevels", (await ErrorAsync(admin, "Category/Create", new { Entity = new { ArabicName = "مستوى زائد", ParentId = ids[^1] } })).GetProperty("Code").GetString());
        Assert.Equal("NoSuchCategory", (await ErrorAsync(admin, "Category/Create", new { Entity = new { ArabicName = "بلا أصل", ParentId = 999_999 } })).GetProperty("Code").GetString());

        // Not below itself, nor below one of its own. Without a version nobody saves over somebody else.
        foreach (var parent in new[] { ids[0], ids[2] })
            Assert.Equal("BelowItself", (await ErrorAsync(admin, "Category/Update", Move(ids[0], parent, 1))).GetProperty("Code").GetString());
        Assert.Equal("Required", (await ErrorAsync(admin, "Category/Update", new { EntityId = ids[1], Entity = new { ParentId = (int?)null } })).GetProperty("Code").GetString());

        // A branch moves with all that is below it, as far as there are levels for it.
        await AskAsync(admin, "Category/Update", Move(ids[1], null, 1));
        Assert.Equal("ConcurrencyConflict", (await ErrorAsync(admin, "Category/Update", Move(ids[1], ids[0], 1))).GetProperty("Code").GetString());
        var other = await IdAsync(admin, "Category/Create", new { Entity = new { ArabicName = "فرع آخر", ParentId = ids[0] } });
        Assert.Equal("TooManyLevels", (await ErrorAsync(admin, "Category/Update", Move(ids[1], other, 2))).GetProperty("Code").GetString());
        await AskAsync(admin, "Category/Update", Move(ids[1], ids[0], 2));

        await IdAsync(admin, "Product/Create", new { Entity = new { Code = NewCode(), ArabicName = "منتج في فئة", CategoryId = ids[2], Price = 1 } });
        var list = (await AskAsync(admin, "Category/List", new { IncludeColumns = withProducts })).GetProperty("Entities").EnumerateArray().Single(one => one.GetProperty("CategoryId").GetInt32() == ids[2]);
        Assert.Equal((1, ids[1]), (list.GetProperty("Products").GetInt32(), list.GetProperty("ParentId").GetInt32()));

        using var reader = await server.WithRightsAsync("test-category-reader", ProductPermissions.View);
        using var refused = await AdminServer.CallAsync(reader, "/Services/Sales/Category/Update", JsonSerializer.Serialize(Move(ids[1], null, 3)));
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);

        static object Move(int id, int? parent, int version) => new { EntityId = id, Entity = new { ParentId = parent, Version = version } };
    }

    /// <summary>WF-3 and AD-04.2: the second of two people is told, and nothing of the first is lost.</summary>
    [Fact]
    public async Task Of_two_people_editing_one_product_the_second_is_told()
    {
        using var first = await server.SignedInAsync(AdminServer.Administrator);
        using var second = await server.WithRightsAsync("test-second-editor", ProductPermissions.Edit, ProductPermissions.Price);
        var id = await ProductAsync(first, await CategoryAsync(first, "فئة اثنين"), "منتج مشترك");
        var seen = (await ReadAsync(first, "Product", id)).GetProperty("Version").GetInt32();
        Assert.Equal(seen, (await ReadAsync(second, "Product", id)).GetProperty("Version").GetInt32());

        await IdAsync(first, "Product/Update", new { EntityId = id, Entity = new { Price = 90, Version = seen } });
        var error = await ErrorAsync(second, "Product/Update", new { EntityId = id, Entity = new { ArabicName = "اسم آخر", Version = seen } });
        Assert.Equal("ConcurrencyConflict", error.GetProperty("Code").GetString());
        Assert.Contains("مستخدم آخر", error.GetProperty("Message").GetString(), StringComparison.Ordinal);

        var now = await ReadAsync(second, "Product", id);
        Assert.Equal(("منتج مشترك", 90m, seen + 1), (now.GetProperty("ArabicName").GetString(), now.GetProperty("Price").GetDecimal(), now.GetProperty("Version").GetInt32()));
        await IdAsync(second, "Product/Update", new { EntityId = id, Entity = new { ArabicName = "اسم آخر", Version = seen + 1 } });

        // A screen that forgets the version is refused, and does not overwrite silently.
        foreach (var entity in new object[] { new { ArabicName = "بلا إصدار" }, new { ArabicName = "بلا إصدار", Version = (int?)null } })
            Assert.Equal("Version", (await ErrorAsync(first, "Product/Update", new { EntityId = id, Entity = entity })).GetProperty("Arguments").GetString());
    }

    /// <summary>Both requests have read the product before either has saved.</summary>
    [Fact]
    public async Task Of_two_saves_at_the_same_moment_one_wins()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var id = await ProductAsync(admin, await CategoryAsync(admin, "فئة اللحظة"), "منتج اللحظة");
        await using var other = new NpgsqlConnection(server.Database.ConnectionString);
        await other.OpenAsync(TestContext.Current.CancellationToken);
        await using var transaction = await other.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await using (var command = new NpgsqlCommand($"""UPDATE "Products" SET "LowStockLimit" = 7 WHERE "ProductId" = {id}""", other, transaction))
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        var saving = ErrorAsync(admin, "Product/Update", new { EntityId = id, Entity = new { LowStockLimit = 9, Version = 1 } });
        await Task.Delay(500, TestContext.Current.CancellationToken);
        Assert.False(saving.IsCompleted);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);
        Assert.Equal("ConcurrencyConflict", (await saving).GetProperty("Code").GetString());
        Assert.Equal(7, (await ReadAsync(admin, "Product", id)).GetProperty("LowStockLimit").GetInt32());
    }

    [Fact]
    public async Task Prices_and_stock_need_their_own_rights()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة الصلاحيات");
        var id = await ProductAsync(admin, category, "منتج الصلاحيات");

        using var viewer = await server.WithRightsAsync("test-product-viewer", ProductPermissions.View);
        using var editor = await server.WithRightsAsync("test-product-editor", ProductPermissions.Edit);
        using var pricer = await server.WithRightsAsync("test-product-pricer", ProductPermissions.Edit, ProductPermissions.Price);
        using var nobody = await server.SignedInAsync(AdminServer.WithoutRights);

        object create = new { Entity = new { Code = NewCode(), ArabicName = "منتج جديد", CategoryId = category, Price = 5 } };
        await ReadAsync(viewer, "Product", id);
        await ForbiddenAsync(nobody, "Product/List", "Product/Retrieve", "Category/List", "Order/List", "Order/Retrieve");
        await ForbiddenAsync(viewer, "Product/Create", "Product/Update", "Product/SetStatus", "Product/Delete", "Category/Create", "Order/List");
        await ForbiddenAsync(editor, "Product/Create", "Product/Delete");
        await ForbiddenAsync(pricer, "Product/Delete");

        // The right to edit includes the right to see.
        await ReadAsync(editor, "Product", id);
        foreach (var entity in new object[] { new { Price = 1, Version = 1 }, new { Cost = 1, Version = 1 }, new { TaxRate = 0, Version = 1 }, new { OpeningStock = 1, Version = 1 }, new { LowStockLimit = 1, Version = 1 } })
            await ErrorAsync(editor, "Product/Update", new { EntityId = id, Entity = entity });
        await ErrorAsync(pricer, "Product/Update", new { EntityId = id, Entity = new { LowStockLimit = 1, Version = 1 } });
        Assert.Equal(1, (await ReadAsync(admin, "Product", id)).GetProperty("Version").GetInt32());

        await IdAsync(editor, "Product/Update", new { EntityId = id, Entity = new { Note = "وصف", Version = 1 } });
        await IdAsync(pricer, "Product/Update", new { EntityId = id, Entity = new { Price = 12.25, Version = 2 } });
        await IdAsync(pricer, "Product/Create", create);

        async Task ForbiddenAsync(HttpClient browser, params string[] services)
        {
            foreach (var service in services)
            {
                using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(new { EntityId = id, Entity = new { } }));
                Assert.True(answer.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.BadRequest, $"{service}: {answer.StatusCode}");
                Assert.Contains("AccessDenied", await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
            }
        }
    }

    [Fact]
    public async Task Search_filters_order_and_pages_work_together()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var chairs = await CategoryAsync(admin, "كراسي البحث");
        var lamps = await CategoryAsync(admin, "مصابيح البحث");
        await ProductAsync(admin, chairs, "كرسي إداري أحمر", new() { ["OpeningStock"] = 3, ["LowStockLimit"] = 10, ["Status"] = "active" });
        await ProductAsync(admin, chairs, "كرسي زوار", new() { ["OpeningStock"] = 0, ["Status"] = "active", ["EnglishName"] = "Red visitor chair" });
        await ProductAsync(admin, chairs, "طاولة", new() { ["OpeningStock"] = 40, ["LowStockLimit"] = 10 });
        await ProductAsync(admin, lamps, "مصباح إداري", new() { ["OpeningStock"] = 5, ["LowStockLimit"] = 5, ["Status"] = "active" });
        int[] both = [chairs, lamps];

        Assert.Equal(["طاولة", "كرسي إداري أحمر", "كرسي زوار", "مصباح إداري"], await NamesAsync(new { EqualityFilter = new { CategoryId = both }, Sort = (string[])["ArabicName"] }));
        Assert.Equal(["كرسي إداري أحمر", "مصباح إداري"], await NamesAsync(new { ContainsText = "اداري", EqualityFilter = new { CategoryId = both }, Sort = (string[])["ArabicName"] }));
        Assert.Equal(["كرسي زوار"], await NamesAsync(new { ContainsText = "visitor red", EqualityFilter = new { CategoryId = chairs } }));
        Assert.Equal(["كرسي إداري أحمر"], await NamesAsync(new { EqualityFilter = new { CategoryId = both, Status = "active", StockState = "low" } }));
        Assert.Equal(["كرسي زوار"], await NamesAsync(new { EqualityFilter = new { CategoryId = both, StockState = "out" } }));
        // At the limit is not below it.
        Assert.Equal(["طاولة", "مصباح إداري"], await NamesAsync(new { EqualityFilter = new { CategoryId = both, StockState = "ok" }, Sort = (string[])["ArabicName"] }));

        // The count comes with the page, and is also right behind the last page.
        foreach (var (skip, shown) in new[] { (0, 1), (1, 1), (2, 0) })
        {
            var page = await AskAsync(admin, "Product/List", new { EqualityFilter = new { CategoryId = both, StockState = "ok" }, Sort = (string[])["Available DESC"], Skip = skip, Take = 1 });
            Assert.Equal((2, shown), (page.GetProperty("TotalCount").GetInt32(), page.GetProperty("Entities").GetArrayLength()));
        }

        // What the columns of the list show, without asking for each.
        var first = (await AskAsync(admin, "Product/List", new { EqualityFilter = new { CategoryId = lamps } })).GetProperty("Entities")[0];
        Assert.Equal(("مصابيح البحث", "ok", 1), (first.GetProperty("CategoryArabicName").GetString(), first.GetProperty("StockState").GetString(), first.GetProperty("Version").GetInt32()));
        Assert.EndsWith("Z", first.GetProperty("LastChanged").GetString(), StringComparison.Ordinal);

        // Three of the four have one status. Each product is on one page, whatever the size of the page is.
        var paged = new List<string>();
        for (var skip = 0; skip < 4; skip++)
            paged.AddRange(await NamesAsync(new { EqualityFilter = new { CategoryId = both }, Sort = (string[])["Status"], Skip = skip, Take = 1 }));
        Assert.Equal(["كرسي إداري أحمر", "كرسي زوار", "مصباح إداري", "طاولة"], paged);
        Assert.Equal(4, (await AskAsync(admin, "Product/List", new { EqualityFilter = new { CategoryId = both }, Take = 1 })).GetProperty("TotalCount").GetInt32());

        async Task<string[]> NamesAsync(object request) =>
            [.. (await AskAsync(admin, "Product/List", request)).GetProperty("Entities").EnumerateArray().Select(e => e.GetProperty("ArabicName").GetString()!)];
    }

    /// <summary>WF-4: "8 of 10 were changed", with the ones that failed and why, and undo.</summary>
    [Fact]
    public async Task Several_products_change_status_at_once_and_back()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة الجماعي");
        var a = await ProductAsync(admin, category, "جماعي أول");
        var b = await ProductAsync(admin, category, "جماعي ثان", new() { ["Status"] = "stopped" });
        var c = await ProductAsync(admin, category, "جماعي ثالث", new() { ["Status"] = "active" });

        var answer = await AskAsync(admin, "Product/SetStatus", new { Changes = new object[]
        {
            new { ProductId = a, Status = "active" }, new { ProductId = 999_999, Status = "active" }, new { ProductId = b, Status = "active", WasStatus = "stopped" },
            new { ProductId = c, Status = "stopped", WasStatus = "draft" },
        } });
        Assert.Equal([(a, "active", "draft"), (b, "active", "stopped")], Changes(answer));
        var failed = answer.GetProperty("Failed").EnumerateArray().ToList();
        Assert.Equal([(c, "StatusChanged"), (999_999, "EntityNotFound")], failed.Select(f => (f.GetProperty("ProductId").GetInt32(), f.GetProperty("ErrorCode").GetString()!)));
        Assert.Equal("جماعي ثالث", failed[0].GetProperty("ArabicName").GetString());
        Assert.Matches(@"\p{IsArabic}", failed[0].GetProperty("Message").GetString()!);

        var undo = Changes(answer).Select(change => new { change.ProductId, Status = change.WasStatus, WasStatus = change.Status });
        Assert.Equal(2, Changes(await AskAsync(admin, "Product/SetStatus", new { Changes = undo })).Length);
        Assert.Equal(["draft", "stopped", "active"], await StatusesAsync(a, b, c));
        Assert.Equal(["Insert", "Update", "Update"], (await server.Database.ReadAsync<string>(
            $"""SELECT string_agg("Action", ' ' ORDER BY "AuditEntryId") FROM "AuditEntries" WHERE "RecordType" = 'Sales.Product' AND "RecordId" = '{a}'"""))!.Split(' '));

        await ErrorAsync(admin, "Product/SetStatus", new { Changes = new[] { new { ProductId = a, Status = "sold" } } });
        await ErrorAsync(admin, "Product/SetStatus", new { Changes = Array.Empty<object>() });
        await ErrorAsync(admin, "Product/SetStatus", new { Changes = Enumerable.Range(1, ProductBulk.Most + 1).Select(id => new { ProductId = id, Status = "draft" }) });

        static (int ProductId, string Status, string WasStatus)[] Changes(JsonElement answer) => [.. answer.GetProperty("Changed").EnumerateArray()
            .Select(e => (e.GetProperty("ProductId").GetInt32(), e.GetProperty("Status").GetString()!, e.GetProperty("WasStatus").GetString()!))];
    }

    [Fact]
    public async Task A_product_in_an_open_order_stays_and_finished_orders_keep_their_lines()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة الحذف");
        var free = await ProductAsync(admin, category, "بلا طلبات");
        var open = await ProductAsync(admin, category, "في طلب مفتوح");
        var past = await ProductAsync(admin, category, "في طلب مكتمل");
        await OrderAsync("packing", open);
        var done = await OrderAsync("done", past);

        var answer = await AskAsync(admin, "Product/Delete", new { ProductIds = new[] { free, open, past } });
        Assert.Equal([free, past], answer.GetProperty("Deleted").EnumerateArray().Select(e => e.GetInt32()));
        var failure = Assert.Single(answer.GetProperty("Failed").EnumerateArray());
        Assert.Equal((open, "المنتج مرتبط بطلب مفتوح."), (failure.GetProperty("ProductId").GetInt32(), failure.GetProperty("Message").GetString()));

        var line = Assert.Single((await ReadAsync(admin, "Order", done)).GetProperty("Lines").EnumerateArray());
        Assert.False(line.TryGetProperty("ProductId", out _));
        Assert.Equal((2, 10m), (line.GetProperty("Quantity").GetInt32(), line.GetProperty("Price").GetDecimal()));
    }

    /// <summary>Its steps are in StockTests.</summary>
    [Fact]
    public async Task An_order_is_changed_only_by_its_steps()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var shipped = await OrderAsync("shipped", await ProductAsync(admin, await CategoryAsync(admin, "فئة الطلبات"), "منتج الطلبات"));
        foreach (var service in new[] { "Order/Create", "Order/Update", "Order/Delete" })
            Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(admin, service, new { EntityId = shipped, Entity = new { Status = "done", Version = 1 } }));

        var found = (await AskAsync(admin, "Order/List", new { ContainsText = $"{shipped}" })).GetProperty("Entities").EnumerateArray().ToList();
        Assert.Equal((shipped, 1), (Assert.Single(found).GetProperty("OrderId").GetInt32(), found[0].GetProperty("LineCount").GetInt32()));
    }

    [Fact]
    public async Task The_invented_goods_match_the_preview_and_the_roles_can_work_with_them()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host =>
            host.UseEnvironment("Staging").ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("Database:AllowDemoData", "true")])));
        factory.Services.GetRequiredService<FirstAdministrator>().Create("test-first", null);
        var password = factory.Services.GetRequiredService<DemoData>().Add(null)!;

        Assert.Equal("10 68 520", await database.ReadAsync<string>("""SELECT concat_ws(' ', (SELECT count(*) FROM "Categories"), (SELECT count(*) FROM "Products"), (SELECT count(*) FROM "Orders"))"""));
        Assert.Equal(0L, await database.ReadAsync<long>("""
            SELECT count(*) FROM "Orders" o WHERE "Total" <> (SELECT round(sum("Quantity" * "Price") * 1.15, 2) FROM "OrderLines" l WHERE l."OrderId" = o."OrderId")
            """));
        Assert.Equal("10241 10760", await database.ReadAsync<string>("""SELECT concat_ws(' ', min("OrderId"), max("OrderId")) FROM "Orders" """));

        using var editor = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        editor.DefaultRequestHeaders.Add("Accept", "text/html");
        (await AdminServer.SignInAsync(editor, "demo-editor", password)).Dispose();
        Assert.Equal(68, (await AskAsync(editor, "Product/List", new { Take = 20 })).GetProperty("TotalCount").GetInt32());
        Assert.Equal(520, (await AskAsync(editor, "Order/List", new { Take = 20 })).GetProperty("TotalCount").GetInt32());
        Assert.NotEqual(HttpStatusCode.OK, await StatusOfAsync(editor, "Product/Delete", new { ProductIds = (int[])[1] }));
    }

    private static string NewCode() => $"TS-{Interlocked.Increment(ref lastCode)}";

    private static Task<int> CategoryAsync(HttpClient browser, string name) => IdAsync(browser, "Category/Create", new { Entity = new { ArabicName = name } });

    private static Task<int> ProductAsync(HttpClient browser, int category, string name, Dictionary<string, object>? more = null) =>
        IdAsync(browser, "Product/Create", new { Entity = new Dictionary<string, object>(more ?? []) { ["Code"] = NewCode(), ["ArabicName"] = name, ["CategoryId"] = category, ["Price"] = 10 } });

    [Fact]
    public async Task The_page_of_products_needs_the_right_and_says_what_the_reader_may_do()
    {
        using var viewer = await server.WithRightsAsync("test-product-page", ProductPermissions.View);
        using var editor = await server.WithRightsAsync("test-product-page-edit", ProductPermissions.Edit);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        var address = new Uri("/products", UriKind.Relative);
        using var refused = await stranger.GetAsync(address, TestContext.Current.CancellationToken);
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
        Assert.Contains("\"MayEdit\":false,\"MayPrice\":false,\"MaySeeCost\":false,\"MayStock\":false,\"MaySeeMovements\":false,\"MayDelete\":false", await viewer.GetStringAsync(address, TestContext.Current.CancellationToken), StringComparison.Ordinal);
        Assert.Contains("\"MayEdit\":true,\"MayPrice\":false,\"MaySeeCost\":false,\"MayStock\":false,\"MaySeeMovements\":false,\"MayDelete\":false", await editor.GetStringAsync(address, TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_search_of_the_header_finds_only_what_the_person_may_open()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, await CategoryAsync(admin, "فئة بحث الرأس"), "أريكة <b>البحث</b>");
        var order = await OrderAsync("new", product);
        server.AddPerson("test-header-search-found");
        using var viewer = await server.WithRightsAsync("test-header-search", ProductPermissions.View);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        using var visitor = server.Browser();

        // Without the marks and with another form of the letter, as people type.
        Assert.Contains($"\"url\":\"/products/{product}\"", await FindAsync(admin, "اريكه البحث"), StringComparison.Ordinal);
        Assert.Contains($"\"url\":\"/orders/{order}\"", await FindAsync(admin, order.ToString(CultureInfo.InvariantCulture)), StringComparison.Ordinal);
        var arabicDigits = string.Concat(order.ToString(CultureInfo.InvariantCulture).Select(digit => (char)('\u0660' + digit - '0')));
        Assert.Contains($"\"url\":\"/orders/{order}\"", await FindAsync(admin, arabicDigits), StringComparison.Ordinal);
        Assert.Contains("\"url\":\"/people?q=test-header-search-found\"", await FindAsync(admin, "test-header-search-found"), StringComparison.Ordinal);

        // A person who may not edit is led to the list, and learns of nothing else.
        var seen = await FindAsync(viewer, "اريكه البحث");
        Assert.Contains("\"url\":\"/products?q=", seen, StringComparison.Ordinal);
        Assert.DoesNotContain("<b>", seen, StringComparison.Ordinal);
        Assert.Equal("[]", await FindAsync(viewer, order.ToString(CultureInfo.InvariantCulture)));
        Assert.Equal("[]", await FindAsync(viewer, "test-header-search-found"));
        Assert.Equal("[]", await FindAsync(stranger, "اريكه"));
        Assert.Equal("[]", await FindAsync(admin, " "));
        using var refused = await visitor.GetAsync(new Uri("/search?q=x", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);

        static Task<string> FindAsync(HttpClient person, string typed) =>
            person.GetStringAsync(new Uri($"/search?q={Uri.EscapeDataString(typed)}", UriKind.Relative), TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task The_page_of_one_product_needs_the_right_to_edit_and_a_new_one_also_that_to_set_a_price()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var id = await ProductAsync(admin, await CategoryAsync(admin, "فئة صفحة المنتج"), "منتج <b>الصفحة</b>");
        using var viewer = await server.WithRightsAsync("test-editor-page-view", ProductPermissions.View);
        using var editor = await server.WithRightsAsync("test-editor-page", ProductPermissions.View, ProductPermissions.Edit);
        using var pricer = await server.WithRightsAsync("test-editor-page-price", ProductPermissions.View, ProductPermissions.Edit, ProductPermissions.Price);
        Assert.Equal((false, false), (await OpensAsync(viewer, $"/products/{id}"), await OpensAsync(viewer, "/products/new")));
        Assert.Equal((true, false), (await OpensAsync(editor, $"/products/{id}"), await OpensAsync(editor, "/products/new")));
        Assert.Equal((true, true), (await OpensAsync(pricer, $"/products/{id}"), await OpensAsync(pricer, "/products/new")));
        Assert.False(await OpensAsync(pricer, "/products/999999999"));
        Assert.DoesNotContain("<b>", await editor.GetStringAsync(new Uri($"/products/{id}", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);

        static async Task<bool> OpensAsync(HttpClient person, string address)
        {
            using var answer = await person.GetAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
            return answer.StatusCode == HttpStatusCode.OK;
        }
    }

    [Fact]
    public async Task The_page_of_one_product_carries_its_history_only_for_those_who_may_read_the_audit_log()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var id = await ProductAsync(admin, await CategoryAsync(admin, "فئة سجل المنتج"), "منتج له سجل");
        using var editor = await server.WithRightsAsync("test-editor-no-history", ProductPermissions.View, ProductPermissions.Edit);
        using var auditor = await server.WithRightsAsync("test-editor-history", ProductPermissions.View, ProductPermissions.Edit, AuditPermissions.Read);
        Assert.DoesNotContain("GrantedRights", await PageAsync(editor, $"/products/{id}"), StringComparison.Ordinal);
        Assert.Contains("GrantedRights", await PageAsync(auditor, $"/products/{id}"), StringComparison.Ordinal);
        Assert.DoesNotContain("GrantedRights", await PageAsync(admin, "/products/new"), StringComparison.Ordinal);

        static Task<string> PageAsync(HttpClient person, string address) => person.GetStringAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task The_sum_is_that_of_every_order_of_the_list()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, await CategoryAsync(admin, "فئة المجموع"), "منتج المجموع");
        foreach (var (status, total) in new[] { ("new", "23.40"), ("new", "23.50"), ("done", "23.45") })
            await server.Database.ReadAsync<int>($"""UPDATE "Orders" SET "CustomerName" = 'أحمد المجموع', "Total" = {total}, "Status" = '{status}' WHERE "OrderId" = {await OrderAsync("new", product)} RETURNING "OrderId" """);

        Assert.Equal(70.35m, await SumAsync(new { ContainsText = "احمد المجموع" }));
        // The size of a page does not matter.
        Assert.Equal(46.90m, await SumAsync(new { ContainsText = "احمد المجموع", EqualityFilter = new { Status = "new" }, Skip = 1, Take = 1 }));
        Assert.Equal(0m, await SumAsync(new { ContainsText = "لا أحد بهذا الاسم" }));

        // The database counts the other numbers, over the same orders, and nothing is not zero.
        var own = (await AskAsync(admin, "Order/List", new { ContainsText = "احمد المجموع" })).GetProperty("Entities").EnumerateArray().Select(order => (Total: order.GetProperty("Total").GetDecimal(), Lines: order.GetProperty("LineCount").GetInt32())).ToList();
        var figures = await AskAsync(admin, "Order/Sum", new { ContainsText = "احمد المجموع", Take = 1 });
        decimal Figure(string name) => figures.GetProperty(name).GetDecimal();
        Assert.Equal([own.Average(one => one.Total), own.Min(one => one.Total), own.Max(one => one.Total)], [Figure("Average"), Figure("Smallest"), Figure("Largest")]);
        Assert.Equal([own.Sum(one => one.Lines), (decimal)own.Average(one => one.Lines), own.Min(one => one.Lines), own.Max(one => one.Lines)], [Figure("Lines"), Figure("AverageLines"), Figure("FewestLines"), Figure("MostLines")]);
        var none = await AskAsync(admin, "Order/Sum", new { ContainsText = "لا أحد بهذا الاسم" });
        Assert.False(none.TryGetProperty("Average", out var average) && average.ValueKind != JsonValueKind.Null);

        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        using var refused = await AdminServer.CallAsync(stranger, "/Services/Sales/Order/Sum", "{}");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);

        async Task<decimal> SumAsync(object request) => (await AskAsync(admin, "Order/Sum", request)).GetProperty("Total").GetDecimal();
    }

    [Fact]
    public async Task Conditions_on_a_list_follow_the_Arabic_rules_and_reach_the_sum()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, await CategoryAsync(admin, "فئة الشروط"), "منتج الشروط");
        foreach (var (name, total) in new[] { ("أحمد الشروط", "10.5"), ("سارة الشروط 50%", "20"), ("سارة الشروط 500", "40") })
            await server.Database.ReadAsync<int>($"""UPDATE "Orders" SET "CustomerName" = '{name}', "Total" = {total}, "OrderDate" = '2025-03-04 21:30Z' WHERE "OrderId" = {await OrderAsync("new", product)} RETURNING "OrderId" """);
        const string All = """[["CustomerName"], "like", "%الشُّروط%"]""";
        foreach (var (condition, sum) in new[]
        {
            (All, 70.5m),
            ("""[["CustomerName"], "like", "%احمد الشروط%"]""", 10.5m),
            ("""[["CustomerName"], "like", "%الشروط 50!%%", "!"]""", 20m),
            ("""[["CustomerName"], "like", "%الشروط!_50%", "!"]""", 0m),
            (And("""[["Total"], ">", 10.5]"""), 60m),
            (And("""[["Status"], "in", [["new", "done"]]]"""), 70.5m),
            (And("""[["Payment"], "in", [["nothing"]]]"""), 0m),
            (And("""[[["OrderDate"], ">=", "2025-03-04T21:00:00.000Z"], "and", [["OrderDate"], "<", "2025-03-05T21:00:00.000Z"]]"""), 70.5m),
            (And("""[["OrderDate"], "<", "2025-03-04T21:00:00.000Z"]"""), 0m),
            (And("""[["LineCount"], ">=", 1]"""), 70.5m),
        })
        {
            var found = (await AskAsync(admin, "Order/Sum", Request(condition))).GetProperty("Total").GetDecimal();
            Assert.True(sum == found, $"{condition} comes to {found}, not {sum}.");
        }

        // Otherwise a condition would tell what a hidden field holds, one letter at a time.
        foreach (var (list, condition) in new[]
        {
            ("Administration/User", """[["PasswordHash"], "like", "%a%"]"""),
            ("Administration/User", """[["PasswordHash"], ">", "a"]"""),
            ("Sales/Order", """[["NoSuchField"], "like", "%a%"]"""),
        })
        {
            using var refused = await AdminServer.CallAsync(admin, $"/Services/{list}/List", JsonSerializer.Serialize(Request(condition)));
            Assert.True(refused.StatusCode != HttpStatusCode.OK, condition);
        }

        static string And(string condition) => $"[{All}, \"and\", {condition}]";
        static object Request(string condition) => new { Criteria = JsonSerializer.Deserialize<JsonElement>(condition) };
    }

    /// <summary>Every column that the pages offer for a typed condition, with a value of its kind.</summary>
    [Theory]
    [InlineData("Sales/Product", "Code,ArabicName,EnglishName:text CategoryId:key Price,Stock:number StockState,Status:choice LastChanged:moment")]
    [InlineData("Audit/AuditEntry", "Username,RecordName,RecordId,IPAddress:text Action,RecordType:choice Time:moment")]
    [InlineData("Administration/User", "DisplayName,Username,Email,RoleNames:text IsActive:key HasSecondFactor:yesNo LastSignIn:moment")]
    public async Task Every_column_with_conditions_can_be_asked_for(string list, string columns)
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        foreach (var part in columns.Split(' ').Select(one => one.Split(':')))
            foreach (var field in part[0].Split(','))
            {
                var condition = part[1] switch
                {
                    "text" => $$"""[["{{field}}"], "like", "%أحمد%"]""",
                    "key" => $$"""[["{{field}}"], "in", [[1, 2]]]""",
                    "yesNo" => $$"""[["{{field}}"], "in", [[true]]]""",
                    "number" => $$"""[["{{field}}"], ">", 10.5]""",
                    "choice" => $$"""[["{{field}}"], "in", [["a", "b"]]]""",
                    _ => $$"""[["{{field}}"], ">=", "2026-12-21T21:00:00.000Z"]""",
                };
                using var answer = await AdminServer.CallAsync(admin, $"/Services/{list}/List", $$"""{"Criteria":{{condition}}}""");
                Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{condition}: {await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)}");
            }
    }

    [Fact]
    public async Task A_yes_or_no_condition_and_one_on_a_number_pick_the_right_people()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        // Other tests add and change people meanwhile, so it has three of its own.
        foreach (var name in new[] { "test-condition-on", "test-condition-too", "test-condition-off" })
            server.AddPerson(name);
        await server.Database.ReadAsync<int>("""UPDATE "Users" SET "IsActive" = 0 WHERE "Username" = 'test-condition-off'""");
        Assert.Equal(3, await CountAsync("""[["UserId"], ">", 0]"""));
        Assert.Equal((2, 1), (await CountAsync("""[["IsActive"], "in", [[1]]]"""), await CountAsync("""[["IsActive"], "in", [[0]]]""")));
        Assert.Equal((0, 3), (await CountAsync("""[["HasSecondFactor"], "in", [[true]]]"""), await CountAsync("""[["HasSecondFactor"], "in", [[false]]]""")));

        async Task<int> CountAsync(string condition)
        {
            using var answer = await AdminServer.CallAsync(admin, "/Services/Administration/User/List", $$"""{"Take":1,"Criteria":[{{condition}},"and",[["Username"],"like","test-condition-%"]]}""");
            var body = JsonSerializer.Deserialize<JsonElement>(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
            return body.GetProperty("TotalCount").GetInt32();
        }
    }

    [Fact]
    public async Task The_pages_of_orders_need_the_right_and_say_what_the_reader_may_do()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var id = await OrderAsync("new", await ProductAsync(admin, await CategoryAsync(admin, "فئة الصفحة"), "منتج الصفحة"));
        using var viewer = await server.WithRightsAsync("test-order-page", OrderPermissions.All);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        foreach (var address in new[] { "/orders", $"/orders/{id}" })
        {
            Assert.NotEqual(HttpStatusCode.OK, await OpenAsync(stranger, address));
            var page = await viewer.GetStringAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.Contains("\"MayChange\":false,\"MayEdit\":false,\"MayCancel\":false", page, StringComparison.Ordinal);
            Assert.Contains("\"shipped\":", page, StringComparison.Ordinal);
        }
        Assert.Equal(HttpStatusCode.NotFound, await OpenAsync(viewer, "/orders/999999"));

        static async Task<HttpStatusCode> OpenAsync(HttpClient browser, string address)
        {
            using var answer = await browser.GetAsync(new Uri(address, UriKind.Relative), TestContext.Current.CancellationToken);
            return answer.StatusCode;
        }
    }

    /// <summary>Orders arrive from outside, so there is no service that adds one.</summary>
    private async Task<int> OrderAsync(string status, int product) => await server.Database.ReadAsync<int>($"""
        WITH o AS (INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId")
            VALUES ('عميل تجريبي', now(), '{status}', 'cash', 23, now(), 0) RETURNING "OrderId"),
        l AS (INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", {product}, 2, 10 FROM o)
        SELECT "OrderId" FROM o
        """);

    private async Task<string[]> StatusesAsync(params int[] ids) => (await server.Database.ReadAsync<string>(
        $"""SELECT string_agg("Status", ' ' ORDER BY "ProductId") FROM "Products" WHERE "ProductId" IN ({string.Join(',', ids)})"""))!.Split(' ');

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }

    private static async Task<int> IdAsync(HttpClient browser, string service, object request) => (await AskAsync(browser, service, request)).GetProperty("EntityId").GetInt32();

    private static async Task<JsonElement> ReadAsync(HttpClient browser, string record, int id) =>
        (await AskAsync(browser, record + "/Retrieve", new { EntityId = id })).GetProperty("Entity");

    private static async Task<JsonElement> ErrorAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.BadRequest, $"{service} {JsonSerializer.Serialize(request)}: {answer.StatusCode} {body}");
        return JsonDocument.Parse(body).RootElement.GetProperty("Error");
    }

    private static async Task<HttpStatusCode> StatusOfAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/" + service, JsonSerializer.Serialize(request));
        return answer.StatusCode;
    }
}
