using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using ClosedXML.Excel;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>LZ-GRD-19 and SEC-12: products from an Excel or CSV file, by the same rules, rights and log as on the product page.</summary>
public sealed class ImportTests(AdminServer server)
{
    private static int lastCode = 400_000;
    private static readonly string[] usual = ["Code", "ArabicName", "CategoryId", "Price"];

    [Fact]
    public async Task A_check_saves_nothing_and_the_import_saves_the_good_rows_and_names_the_bad_ones()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "إلكترونيات الاستيراد");
        var (first, second, third) = (Code(), Code(), Code());
        var file = $"""
            الرمز,الاسم,الفئة,السعر
            {first.ToLowerInvariant()},"كرسي, دوار",الكترونيات الاستيراد,"1,250.50"
            {second},طاولة,فئة لا يعرفها أحد,10

            {third},رف,{category},كثير
            {first},كرسي آخر,{category},5
            """;
        var source = await ReadAsync(admin, Encoding.UTF8.GetBytes(file));
        Assert.Equal(4, source.GetProperty("Rows").GetInt32());

        foreach (var isTest in new[] { true, false })
        {
            var answer = await ImportAsync(admin, source, isTest, usual);
            Assert.Equal((1, 0, 0, 3), Numbers(answer));
            // The numbers are those that Excel shows, with the empty row counted.
            Assert.Equal("3 CategoryId, 5 Price, 6 Code", Problems(answer));
            Assert.Equal(isTest ? 0L : 1L, await CountAsync(first, second, third));
        }
        Assert.Equal("كرسي, دوار 1250.50 draft", await ProductAsync(first));
        // The file is gone once it was saved.
        Assert.Equal("FileGone", await RefusedAsync(admin, source, usual));
    }

    [Fact]
    public async Task A_known_code_changes_the_product_an_empty_cell_changes_nothing_and_the_same_again_writes_nothing()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة تحديث الاستيراد");
        var code = Code();
        await SavedAsync(admin, $"a,b,c,d,e\n{code},خزانة,{category},100,Closet", [.. usual, "EnglishName"]);
        var changed = $"a,b,c,d,e\n{code},,,120,";
        Assert.Equal((0, 1, 0, 0), Numbers(await SavedAsync(admin, changed, [.. usual, "EnglishName"])));
        Assert.Equal("خزانة 120.00 draft", await ProductAsync(code));
        Assert.Equal("Closet", await server.Database.ReadAsync<string>($"""SELECT "EnglishName" FROM "Products" WHERE "Code" = '{code}'"""));
        var entries = await EntriesAsync(code);
        Assert.Equal((0, 0, 1, 0), Numbers(await SavedAsync(admin, changed, [.. usual, "EnglishName"])));
        Assert.Equal((2L, 2L), (entries, await EntriesAsync(code)));
    }

    [Fact]
    public async Task The_first_quantity_is_a_movement_and_an_import_never_changes_the_goods_of_a_product_that_exists()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var category = await CategoryAsync(admin, "فئة كميات الاستيراد");
        var code = Code();
        string[] fields = [.. usual, "OpeningStock"];
        Assert.Equal((1, 0, 0, 0), Numbers(await SavedAsync(admin, $"a,b,c,d,e\n{code},صندوق,{category},5,٢٥", fields)));
        Assert.Equal("opening 25", await server.Database.ReadAsync<string>($"""SELECT string_agg("Kind" || ' ' || "OnHandChange", ',') FROM "StockMovements" WHERE "ProductCode" = '{code}'"""));
        // An exported file comes back with the quantity that is there.
        Assert.Equal((0, 1, 0, 0), Numbers(await SavedAsync(admin, $"a,b,c,d,e\n{code},صندوق كبير,{category},5,25", fields)));
        var refused = await SavedAsync(admin, $"a,b,c,d,e\n{code},صندوق صغير,{category},5,30", fields);
        Assert.Equal(((0, 0, 0, 1), "2 OpeningStock"), (Numbers(refused), Problems(refused)));
        Assert.Equal("صندوق كبير 5.00 draft", await ProductAsync(code));
        Assert.Equal(25L, await server.Database.ReadAsync<long>($"""SELECT sum("OnHand") FROM "WarehouseStock" JOIN "Products" USING ("ProductId") WHERE "Code" = '{code}'"""));
    }

    [Fact]
    public async Task What_the_export_writes_can_be_imported_again()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (code, category) = (Code(), await CategoryAsync(admin, "فئة الذهاب والإياب"));
        await SavedAsync(admin, $"a,b,c,d,e\n{code},=1+1 خطرة,{category},9.5,0", [.. usual, "TaxRate"]);
        foreach (var format in new[] { "xlsx", "csv" })
        {
            using var exported = await AdminServer.CallAsync(admin, "/Services/Sales/Product/Export", JsonSerializer.Serialize(new { ContainsText = code, Format = format, TimeZone = "Asia/Riyadh" }));
            Assert.Equal(HttpStatusCode.OK, exported.StatusCode);
            var source = await ReadAsync(admin, await exported.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
            var fields = await FieldsAsync(admin);
            var columns = source.GetProperty("Columns").EnumerateArray().Select(name => name.GetString()!).ToList();
            var mapping = fields.Select(field => (field.Id, At: columns.FindIndex(name => field.Names.Contains(name)))).Where(one => one.At >= 0).ToDictionary(one => one.Id, one => (int?)one.At);
            foreach (var needed in new[] { "Code", "ArabicName", "CategoryId", "Status", "Price", "TaxRate" })
                Assert.True(mapping.ContainsKey(needed), $"{format}: {needed} is not in {string.Join(", ", columns)}");
            var answer = await AskAsync(admin, new { Token = source.GetProperty("Token").GetString(), Mapping = mapping, IsTest = false });
            Assert.True(Numbers(answer) == (0, 0, 1, 0), $"{format}: {answer}");
        }
    }

    [Fact]
    public async Task An_Excel_file_is_read_by_its_values_and_the_sample_can_be_imported()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (code, category) = (Code(), await CategoryAsync(admin, "فئة إكسل"));
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("1");
        sheet.Cell("A1").InsertData(new[] { new object[] { "Code", "Name", "Category", "Price", "Tax" } });
        sheet.Cell("A2").InsertData(new[] { new object[] { code, "ساعة", category, 0.1 + 0.2, 0.15 } });
        sheet.Cell("E2").Style.NumberFormat.Format = "0%";
        using var stream = new MemoryStream();
        book.SaveAs(stream);
        var source = await ReadAsync(admin, stream.ToArray(), "whatever.txt");
        Assert.Equal((1, 0, 0, 0), Numbers(await ImportAsync(admin, source, false, [.. usual, "TaxRate"])));
        Assert.Equal("ساعة 0.30 draft", await ProductAsync(code));
        Assert.Equal((short)15, await server.Database.ReadAsync<short>($"""SELECT "TaxRate" FROM "Products" WHERE "Code" = '{code}'"""));

        var sample = await admin.GetByteArrayAsync(new Uri("/products/import-sample", UriKind.Relative), TestContext.Current.CancellationToken);
        var read = await ReadAsync(admin, sample);
        Assert.Equal((await FieldsAsync(admin)).Count, read.GetProperty("Columns").GetArrayLength());
        Assert.Equal((1, 0, 0, 0), Numbers(await ImportAsync(admin, read, true, [.. (await FieldsAsync(admin)).Select(field => field.Id)])));
    }

    [Fact]
    public async Task A_file_that_is_no_table_or_too_large_is_refused_in_words()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        Assert.Equal("NotATable", await UnreadableAsync(admin, [0x89, (byte)'P', (byte)'N', (byte)'G', 0, 0, 0, 1]));
        Assert.Equal("NotATable", await UnreadableAsync(admin, "PK\x03\x04 broken"u8.ToArray()));
        Assert.Equal("NoColumns", await UnreadableAsync(admin, []));
        Assert.Equal("NoColumns", await UnreadableAsync(admin, "\nAB-1,name"u8.ToArray()));
        Assert.Equal("TooManyRows", await UnreadableAsync(admin, Encoding.UTF8.GetBytes("a\n" + string.Join('\n', Enumerable.Range(0, ImportFile.MostRows + 1)))));
        Assert.Equal("TooManyColumns", await UnreadableAsync(admin, Encoding.UTF8.GetBytes(string.Join(',', Enumerable.Range(0, ImportFile.MostColumns + 1)))));

        // 40 MB of zeros in a few kilobytes.
        using var stream = new MemoryStream();
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
        {
            using var part = zip.CreateEntry("xl/workbook.xml", CompressionLevel.SmallestSize).Open();
            for (var i = 0; i < 40; i++)
                part.Write(new byte[1_000_000]);
        }
        Assert.Equal("FileTooLarge", await UnreadableAsync(admin, stream.ToArray()));

        // Nothing in it, but in very many parts.
        using var parts = new MemoryStream();
        using (var zip = new ZipArchive(parts, ZipArchiveMode.Create, leaveOpen: true))
            for (var i = 0; i <= 1_000; i++)
                zip.CreateEntry($"xl/{i}.xml");
        Assert.Equal("FileTooLarge", await UnreadableAsync(admin, parts.ToArray()));
    }

    [Fact]
    public async Task An_import_needs_the_rights_of_the_product_page_and_a_file_belongs_to_one_person()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var viewer = await server.WithRightsAsync("test-import-viewer", ProductPermissions.View);
        using var editor = await server.WithRightsAsync("test-import-editor", ProductPermissions.View, ProductPermissions.Edit);
        var (code, category) = (Code(), await CategoryAsync(admin, "فئة حقوق الاستيراد"));
        await SavedAsync(admin, $"a,b,c,d\n{code},مصباح,{category},50", usual);
        var file = Encoding.UTF8.GetBytes($"a,b,c,d\n{code},مصباح مكتب,{category},60\n{Code()},جديد,{category},1");

        Assert.Equal("AccessDenied", await UnreadableAsync(viewer, file));
        using (var page = await viewer.GetAsync(new Uri("/products/import-sample", UriKind.Relative), TestContext.Current.CancellationToken))
            Assert.NotEqual(HttpStatusCode.OK, page.StatusCode);

        var source = await ReadAsync(editor, file);
        Assert.Equal("AccessDenied", await RefusedAsync(editor, source, usual));
        Assert.Equal("FileGone", await RefusedAsync(admin, source, usual));
        Assert.Equal("InvalidMapping", await RefusedAsync(editor, source, ["ArabicName"]));
        // Without the right to set prices nobody adds a product.
        Assert.Equal((0, 1, 0, 1), Numbers(await ImportAsync(editor, source, false, usual[..3])));
        Assert.Equal("مصباح مكتب 50.00 draft", await ProductAsync(code));
    }

    [Theory]
    [InlineData("1,250.50", "1250.50")]
    [InlineData("١٬٢٥٠٫٥", "1250.5")]
    [InlineData("\u200F15٪ ", "15")]
    [InlineData("-3", "-3")]
    [InlineData("12,50", null)]
    [InlineData("1e5", null)]
    [InlineData("12 34", null)]
    public void A_number_is_read_as_people_write_it_and_never_guessed(string typed, string? expected) =>
        Assert.Equal(expected, ImportCells.Number(typed)?.ToString(CultureInfo.InvariantCulture));

    [Fact]
    public void Files_of_an_Arabic_Windows_and_other_separators_are_read()
    {
        var texts = Serenity.NullTextLocalizer.Instance;
        var old = ImportFile.Read(CodePagesEncodingProvider.Instance.GetEncoding(1256)!.GetBytes("الرمز;الاسم\r\nA;\"كرسي; \"\"كبير\"\"\"\r\n"), texts);
        Assert.Equal(("الرمز|الاسم", "A|كرسي; \"كبير\""), (string.Join('|', old.Columns), string.Join('|', old.Rows[0].Cells)));
        var tabs = ImportFile.Read(Encoding.Unicode.GetPreamble().Concat(Encoding.Unicode.GetBytes("أ\tب\n1\t2")).ToArray(), texts);
        Assert.Equal("2", tabs.Rows[0].Cells[1]);
    }

    private static string Code() => $"IM-{Interlocked.Increment(ref lastCode)}";

    private static async Task<string> CategoryAsync(HttpClient browser, string name)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/Category/Create", JsonSerializer.Serialize(new { Entity = new { ArabicName = name } }));
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        return name;
    }

    private Task<string?> ProductAsync(string code) => server.Database.ReadAsync<string>($"""SELECT concat_ws(' ', "ArabicName", "Price", "Status") FROM "Products" WHERE "Code" = '{code}'""")!;
    private Task<long> CountAsync(params string[] codes) => server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Products" WHERE "Code" IN ({string.Join(',', codes.Select(code => $"'{code}'"))})""");
    private Task<long> EntriesAsync(string code) => server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Sales.Product' AND "RecordId" = (SELECT "ProductId"::text FROM "Products" WHERE "Code" = '{code}')""");

    private static async Task<HttpResponseMessage> SendAsync(HttpClient browser, byte[] file, string name)
    {
        using var content = new ByteArrayContent(file);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        using var form = new MultipartFormDataContent { { content, "file", name } };
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative), TestContext.Current.CancellationToken);
        using var request = new HttpRequestMessage(HttpMethod.Post, "/Services/Sales/Product/ReadImport") { Content = form };
        request.Headers.Add("X-CSRF-TOKEN", AdminServer.TokenIn(page));
        return await browser.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private static async Task<JsonElement> ReadAsync(HttpClient browser, byte[] file, string name = "products.csv")
    {
        using var answer = await SendAsync(browser, file, name);
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
        return JsonDocument.Parse(body).RootElement;
    }

    private static async Task<string?> UnreadableAsync(HttpClient browser, byte[] file)
    {
        using var answer = await SendAsync(browser, file, "products.xlsx");
        return await CodeOfAsync(answer);
    }

    private static async Task<string?> CodeOfAsync(HttpResponseMessage answer)
    {
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode != HttpStatusCode.OK, body);
        return JsonDocument.Parse(body).RootElement.GetProperty("Error").GetProperty("Code").GetString();
    }

    /// <summary>The columns of the file are the fields, in this order.</summary>
    private static object Request(JsonElement source, bool isTest, string[] fields) =>
        new { Token = source.GetProperty("Token").GetString(), Mapping = fields.Index().ToDictionary(one => one.Item, one => (int?)one.Index), IsTest = isTest };

    private static Task<JsonElement> ImportAsync(HttpClient browser, JsonElement source, bool isTest, string[] fields) => AskAsync(browser, Request(source, isTest, fields));
    private static async Task<JsonElement> SavedAsync(HttpClient browser, string file, string[] fields) => await ImportAsync(browser, await ReadAsync(browser, Encoding.UTF8.GetBytes(file)), false, fields);

    private static async Task<string?> RefusedAsync(HttpClient browser, JsonElement source, string[] fields)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/Product/Import", JsonSerializer.Serialize(Request(source, false, fields)));
        return await CodeOfAsync(answer);
    }

    private static async Task<JsonElement> AskAsync(HttpClient browser, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/Sales/Product/Import", JsonSerializer.Serialize(request));
        var body = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(answer.StatusCode == HttpStatusCode.OK, body);
        return JsonDocument.Parse(body).RootElement;
    }

    private static (int Added, int Updated, int Same, int Failed) Numbers(JsonElement answer) =>
        (answer.GetProperty("Added").GetInt32(), answer.GetProperty("Updated").GetInt32(), answer.GetProperty("Same").GetInt32(), answer.GetProperty("Failed").GetInt32());

    private static string Problems(JsonElement answer) =>
        string.Join(", ", answer.GetProperty("Problems").EnumerateArray().Select(one => $"{one.GetProperty("Row").GetInt32()} {one.GetProperty("Field").GetString()}"));

    private static async Task<List<(string Id, List<string> Names)>> FieldsAsync(HttpClient browser)
    {
        var page = await browser.GetStringAsync(new Uri("/products", UriKind.Relative), TestContext.Current.CancellationToken);
        var start = page.IndexOf('>', page.IndexOf("id=\"page-data\"", StringComparison.Ordinal)) + 1;
        var data = JsonDocument.Parse(page[start..page.IndexOf("</script>", start, StringComparison.Ordinal)]).RootElement;
        return [.. data.GetProperty("ImportFields").EnumerateArray().Select(field => (field.GetProperty("Id").GetString()!, field.GetProperty("Also").EnumerateArray().Select(name => name.GetString()!).ToList()))];
    }
}
