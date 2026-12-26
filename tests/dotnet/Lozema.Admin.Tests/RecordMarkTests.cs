using System.Net;
using System.Text.Json;
using Lozema.Admin.Marks;
using Lozema.Admin.Sales;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>CX-10: the flags and favorites that a person puts on records.</summary>
public sealed class RecordMarkTests(AdminServer server)
{
    private static int lastCode = 100_000;
    private static readonly string[] ByNumber = ["ProductId"];

    [Fact]
    public async Task A_mark_belongs_to_one_person_and_filters_the_list()
    {
        using var one = await server.WithRightsAsync("test-marks-one", ProductPermissions.View);
        using var two = await server.WithRightsAsync("test-marks-two", ProductPermissions.View);
        using var person = await server.AdministratorAsync();
        List<int> ids = [await ProductAsync(person.Browser), await ProductAsync(person.Browser), await ProductAsync(person.Browser)];

        // Twice is as good as once.
        await SetAsync(one, ids[0], MarkKinds.Favorite);
        await SetAsync(one, ids[0], MarkKinds.Favorite);
        await SetAsync(one, ids[0], MarkKinds.Flag);
        await SetAsync(one, ids[1], MarkKinds.Flag);
        await SetAsync(two, ids[2], MarkKinds.Favorite);

        Assert.Equal([ids[0]], await MarkedAsync(one, MarkKinds.Favorite));
        Assert.Equal([ids[0], ids[1]], await MarkedAsync(one, MarkKinds.Flag));
        Assert.Equal([ids[2]], await MarkedAsync(two, MarkKinds.Favorite));
        Assert.Equal("favorite,flag", MarksOf((await OkAsync(one, "Sales/Product/Retrieve", new { EntityId = ids[0] })).GetProperty("Entity")));
        Assert.Null(MarksOf((await OkAsync(two, "Sales/Product/Retrieve", new { EntityId = ids[0] })).GetProperty("Entity")));
        var rows = (await OkAsync(one, "Sales/Product/List", new { Take = 1000, Sort = ByNumber })).GetProperty("Entities").EnumerateArray().Where(row => ids.Contains(row.GetProperty("ProductId").GetInt32())).Select(MarksOf);
        Assert.Equal(new List<string?> { "favorite,flag", "flag", null }, rows);

        await SetAsync(one, ids[0], MarkKinds.Favorite, on: false);
        Assert.Empty(await MarkedAsync(one, MarkKinds.Favorite));
        Assert.Equal([ids[2]], await MarkedAsync(two, MarkKinds.Favorite));
    }

    [Fact]
    public async Task Nobody_marks_what_they_may_not_open()
    {
        using var reader = await server.WithRightsAsync("test-marks-reader", ProductPermissions.View);
        using var other = await server.WithRightsAsync("test-marks-other", OrderPermissions.View);
        using var person = await server.AdministratorAsync();
        var id = await ProductAsync(person.Browser);

        Assert.Equal("AccessDenied", await RefusedAsync(other, "Marks/RecordMark/Set", new { Subject = "product", Id = id, Kind = "flag", On = true }));
        Assert.Equal("AccessDenied", await RefusedAsync(reader, "Marks/RecordMark/Set", new { Subject = "nothing", Id = id, Kind = "flag", On = true }));
        Assert.Equal("EntityNotFound", await RefusedAsync(reader, "Marks/RecordMark/Set", new { Subject = "product", Id = int.MaxValue, Kind = "flag", On = true }));
        Assert.Equal("WrongValue", await RefusedAsync(reader, "Marks/RecordMark/Set", new { Subject = "product", Id = id, Kind = "locked", On = true }));
        Assert.Equal("WrongValue", await RefusedAsync(reader, "Sales/Product/List", new { EqualityFilter = new { Marks = "flag' OR '1'='1" } }));
        using var visitor = server.Browser();
        using var refused = await AdminServer.CallAsync(visitor, "/Services/Marks/RecordMark/Set", JsonSerializer.Serialize(new { Subject = "product", Id = id, Kind = "flag", On = true }));
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);
        Assert.Empty(await MarkedAsync(reader, MarkKinds.Flag));
    }

    [Fact]
    public async Task The_marks_of_a_person_have_a_limit_and_go_with_the_product()
    {
        using var person = await server.AdministratorAsync();
        var admin = person.Browser;
        var id = await ProductAsync(admin);
        await SetAsync(admin, id, MarkKinds.Favorite);

        // As many as there may be, on numbers that no product has.
        await server.Database.ReadAsync<long>($"""
            WITH added AS (INSERT INTO "RecordMarks" ("UserId", "Subject", "Kind", "SubjectId") SELECT "UserId", 'product', 'flag', 1000000000 + n FROM "RecordMarks", generate_series(1, {RecordMarks.Most}) n
                WHERE "Subject" = 'product' AND "SubjectId" = {id} RETURNING 1) SELECT count(*) FROM added
            """);
        Assert.Equal("TooMany", await RefusedAsync(admin, "Marks/RecordMark/Set", new { Subject = "product", Id = id, Kind = "flag", On = true }));
        await server.Database.ReadAsync<long>("""WITH gone AS (DELETE FROM "RecordMarks" WHERE "SubjectId" > 1000000000 RETURNING 1) SELECT count(*) FROM gone""");

        List<int> ids = [id];
        await OkAsync(admin, "Sales/Product/Delete", new { ProductIds = ids });
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "RecordMarks" WHERE "Subject" = 'product' AND "SubjectId" = {id}"""));
    }

    private static async Task<int> ProductAsync(HttpClient admin)
    {
        var code = $"MK-{Interlocked.Increment(ref lastCode)}";
        var category = await CreatedAsync("Category", new { ArabicName = "فئة " + code });
        return await CreatedAsync("Product", new { Code = code, ArabicName = "منتج للعلامات", CategoryId = category, Price = 5 });

        async Task<int> CreatedAsync(string record, object entity) => (await OkAsync(admin, $"Sales/{record}/Create", new { Entity = entity })).GetProperty("EntityId").GetInt32();
    }

    private static Task<JsonElement> SetAsync(HttpClient browser, int id, string kind, bool on = true) => OkAsync(browser, "Marks/RecordMark/Set", new { Subject = "product", Id = id, Kind = kind, On = on });

    private static async Task<List<int>> MarkedAsync(HttpClient browser, string kind) =>
        [.. (await OkAsync(browser, "Sales/Product/List", new { Take = 10, Sort = ByNumber, EqualityFilter = new { Marks = kind } })).GetProperty("Entities").EnumerateArray().Select(row => row.GetProperty("ProductId").GetInt32())];

    private static string? MarksOf(JsonElement row) => row.TryGetProperty("Marks", out var marks) ? marks.GetString() : null;

    private static async Task<JsonElement> OkAsync(HttpClient browser, string service, object request)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.True(status == HttpStatusCode.OK, body.ToString());
        return body;
    }

    private static async Task<string?> RefusedAsync(HttpClient browser, string service, object request)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.NotEqual(HttpStatusCode.OK, status);
        return body.GetProperty("Error").GetProperty("Code").GetString();
    }

    private static async Task<(HttpStatusCode, JsonElement)> CallAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/" + service, JsonSerializer.Serialize(request));
        return (answer.StatusCode, JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement);
    }
}
