using System.Buffers.Binary;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Lozema.Admin.Sales;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-04.3 and SEC-12: the pictures of a product, and what is refused as one.</summary>
public sealed class PictureTests(AdminServer server)
{
    // Drawn in Chromium.
    private static readonly byte[] Png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAYAAACddGYaAAAAEklEQVR4AWISbpr2H4aZGJAAAAAA//9KZCjFAAAABklEQVQDAHq9BoNdjTPJAAAAAElFTkSuQmCC");
    private static readonly byte[] Jpeg = Convert.FromBase64String("/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAEAAUDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCAA5Ef/9k=");
    private static readonly byte[] WebP = Convert.FromBase64String("UklGRhYCAABXRUJQVlA4WAoAAAAgAAAABgAABQAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggKAAAAJABAJ0BKgcABgACwEwloAJ0ugADmAD+6Di+LYpDcz/4tDrQ60M6QAA=");
    private static readonly byte[] ClearWebP = Convert.FromBase64String("UklGRjICAABXRUJQVlA4WAoAAAAwAAAACAAAAgAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZBTFBIDwAAAAEHUMCICAAE4X/bRET/UwBWUDggLAAAANABAJ0BKgkAAwACwEwloAJ0ugH4AAOwAP7svY/8lNf423if/Cr43IWFAAAA");

    [Fact]
    public void A_picture_is_known_by_its_content()
    {
        Assert.Equal(new("image/png", 3, 2), PictureFile.Read(Png));
        Assert.Equal(new("image/jpeg", 5, 4), PictureFile.Read(Jpeg));
        Assert.Equal(new("image/webp", 7, 6), PictureFile.Read(WebP));
        Assert.Equal(new("image/webp", 9, 3), PictureFile.Read(ClearWebP));
        // The two plain kinds of WebP: with loss, and without.
        Assert.Equal(new("image/webp", 7, 6), PictureFile.Read(Riff(WebP[WebP.AsSpan().IndexOf("VP8 "u8)..])));
        Assert.Equal(new("image/webp", 300, 200), PictureFile.Read(Riff([.. "VP8L"u8, 10, 0, 0, 0, 0x2F, .. BitConverter.GetBytes(299u | (199u << 14)), 0, 0, 0, 0, 0])));

        static byte[] Riff(byte[] content)
        {
            byte[] file = [.. "RIFF"u8, 0, 0, 0, 0, .. "WEBP"u8, .. content];
            BinaryPrimitives.WriteInt32LittleEndian(file.AsSpan(4), file.Length - 8);
            return file;
        }
    }

    [Fact]
    public void Anything_else_and_every_cut_off_file_is_refused()
    {
        foreach (var text in new[] { "", "MZ", "GIF89a", "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "<html><script>alert(1)</script></html>" })
            Assert.Null(PictureFile.Read(Encoding.UTF8.GetBytes(text)));
        foreach (var picture in new[] { Png, Jpeg, WebP, ClearWebP })
        {
            for (var length = 0; length < picture.Length; length++)
                Assert.Null(PictureFile.Read(picture.AsSpan(0, length)));
        }
        // No size, and a part that says it is longer than the file.
        byte[] empty = [.. Png];
        empty.AsSpan(16, 8).Clear();
        Assert.Null(PictureFile.Read(empty));
        Assert.Null(PictureFile.Read([0xFF, 0xD8, 0xFF, 0xE0, 0xFF, 0xFF, 0, 0, 0, 0, 0, 0, 0xFF, 0xD9]));
    }

    [Fact]
    public async Task Pictures_are_added_arranged_shown_and_deleted_and_the_history_says_so()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, "PC-100001");
        var first = await AddAsync(admin, product, "front.png", Png);
        Assert.Equal(("front.png", Png.Length, 3, 2), (first.GetProperty("Name").GetString(), first.GetProperty("Size").GetInt32(), first.GetProperty("Width").GetInt32(), first.GetProperty("Height").GetInt32()));
        // The name and the kind that the browser sends are not believed.
        var second = await AddAsync(admin, product, "C:\\photos\\صورة.exe", Jpeg);
        Assert.Equal("صورة.exe", second.GetProperty("Name").GetString());
        var (a, b) = (IdOf(first), IdOf(second));
        Assert.Equal([a, b], await ListAsync(admin, product));

        using (var shown = await admin.GetAsync(Address(product, b), TestContext.Current.CancellationToken))
        {
            Assert.Equal("image/jpeg", shown.Content.Headers.ContentType!.MediaType);
            Assert.Equal("nosniff", shown.Headers.GetValues("X-Content-Type-Options").Single());
            Assert.True(shown.Headers.CacheControl!.NoStore);
            Assert.Equal(Jpeg, await shown.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
        }

        await AskAsync(admin, "Arrange", new { ProductId = product, PictureIds = new[] { b, a } });
        Assert.Equal([b, a], await ListAsync(admin, product));
        Assert.Equal("PicturesChanged", await RefusedAsync(admin, "Arrange", new { ProductId = product, PictureIds = new[] { a } }));
        Assert.Equal("PicturesChanged", await RefusedAsync(admin, "Arrange", new { ProductId = product, PictureIds = new[] { a, a } }));
        await AskAsync(admin, "Delete", new { ProductId = product, PictureIds = new[] { b } });
        Assert.Equal([a], await ListAsync(admin, product));

        Assert.Equal("""+front.png +صورة.exe front.png | صورة.exe>صورة.exe | front.png -صورة.exe""", await server.Database.ReadAsync<string>($"""
            SELECT string_agg(CASE WHEN c->>'Field' = 'PictureOrder' THEN (c->>'Old') || '>' || (c->>'New')
                WHEN c ? 'New' THEN '+' || (c->>'NewText') ELSE '-' || (c->>'OldText') END, ' ' ORDER BY e."AuditEntryId")
            FROM "AuditEntries" e, jsonb_array_elements(e."Changes") c
            WHERE e."RecordType" = 'Sales.Product' AND e."RecordId" = '{product}' AND e."Action" = 'Update'
            """));

        // They go with their product.
        using var deleted = await AdminServer.CallAsync(admin, "/Services/Sales/Product/Delete", JsonSerializer.Serialize(new { ProductIds = new[] { product } }));
        Assert.Equal(HttpStatusCode.OK, deleted.StatusCode);
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "ProductPictures" WHERE "ProductId" = {product}"""));
    }

    [Fact]
    public async Task What_is_no_picture_or_too_much_is_refused()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var product = await ProductAsync(admin, "PC-100002");
        Assert.Equal("NotAPicture", await RefusedFileAsync(product, Encoding.UTF8.GetBytes("<script>alert(1)</script>")));
        byte[] wide = [.. Png];
        BinaryPrimitives.WriteInt32BigEndian(wide.AsSpan(16), ProductPictures.LongestSide + 1);
        Assert.Equal("PictureTooLarge", await RefusedFileAsync(product, wide));
        Assert.Equal("PictureTooLarge", await RefusedFileAsync(product, new byte[ProductPictures.LargestFile + 1]));
        Assert.Equal("EntityNotFound", await RefusedFileAsync(999_999_999, Png));
        for (var i = 0; i < ProductPictures.Most; i++)
            await AddAsync(admin, product, $"{i}.png", Png);
        Assert.Equal("TooManyPictures", await RefusedFileAsync(product, Png));

        async Task<string?> RefusedFileAsync(int id, byte[] file)
        {
            using var answer = await SendAsync(admin, id, "a.png", file);
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
            return CodeIn(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        }
    }

    [Fact]
    public async Task Pictures_need_the_rights_of_the_product()
    {
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var (product, other) = (await ProductAsync(admin, "PC-100003"), await ProductAsync(admin, "PC-100004"));
        var id = IdOf(await AddAsync(admin, product, "a.webp", WebP));
        using var viewer = await server.WithRightsAsync("test-picture-view", ProductPermissions.View);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);

        Assert.Equal([id], await ListAsync(viewer, product));
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(viewer, product));
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(viewer, other));
        Assert.NotEqual(HttpStatusCode.OK, await StatusAsync(stranger, product));
        using (var nobody = server.Browser())
            Assert.NotEqual(HttpStatusCode.OK, await StatusAsync(nobody, product));

        using (var added = await SendAsync(viewer, product, "b.png", Png))
            Assert.NotEqual(HttpStatusCode.OK, added.StatusCode);
        foreach (var action in new[] { "Arrange", "Delete" })
        {
            using var answer = await CallAsync(viewer, action, new { ProductId = product, PictureIds = new[] { id } });
            Assert.NotEqual(HttpStatusCode.OK, answer.StatusCode);
        }
        using (var answer = await CallAsync(stranger, "List", new { ProductId = product }))
            Assert.NotEqual(HttpStatusCode.OK, answer.StatusCode);
        // The picture of one product cannot be deleted through another.
        await AskAsync(admin, "Delete", new { ProductId = other, PictureIds = new[] { id } });
        Assert.Equal([id], await ListAsync(admin, product));

        async Task<HttpStatusCode> StatusAsync(HttpClient person, int of)
        {
            using var answer = await person.GetAsync(Address(of, id), TestContext.Current.CancellationToken);
            return answer.StatusCode;
        }
    }

    private static Uri Address(int product, int picture) => new($"/products/{product}/pictures/{picture}", UriKind.Relative);

    private static int IdOf(JsonElement picture) => picture.GetProperty("PictureId").GetInt32();

    private static async Task<int> ProductAsync(HttpClient admin, string code)
    {
        var category = await CreateAsync("Category", new { ArabicName = "فئة " + code });
        return await CreateAsync("Product", new { Code = code, ArabicName = "منتج بصور", CategoryId = category, Price = 10 });

        async Task<int> CreateAsync(string record, object entity)
        {
            using var answer = await AdminServer.CallAsync(admin, $"/Services/Sales/{record}/Create", JsonSerializer.Serialize(new { Entity = entity }));
            return (await BodyAsync(answer)).GetProperty("EntityId").GetInt32();
        }
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient person, int product, string name, byte[] file)
    {
        var page = await person.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative));
        using var content = new ByteArrayContent(file) { Headers = { ContentType = new MediaTypeHeaderValue("image/png") } };
        using var form = new MultipartFormDataContent { { content, "file", name } };
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/Services/Sales/ProductPicture/Add?productId={product}") { Content = form };
        request.Headers.Add("X-CSRF-TOKEN", AdminServer.TokenIn(page));
        return await person.SendAsync(request);
    }

    private static async Task<JsonElement> AddAsync(HttpClient person, int product, string name, byte[] file)
    {
        using var answer = await SendAsync(person, product, name, file);
        return (await BodyAsync(answer)).GetProperty("Picture");
    }

    private static Task<HttpResponseMessage> CallAsync(HttpClient person, string action, object request) =>
        AdminServer.CallAsync(person, "/Services/Sales/ProductPicture/" + action, JsonSerializer.Serialize(request));

    private static async Task<JsonElement> AskAsync(HttpClient person, string action, object request)
    {
        using var answer = await CallAsync(person, action, request);
        return await BodyAsync(answer);
    }

    private static async Task<int[]> ListAsync(HttpClient person, int product) =>
        [.. (await AskAsync(person, "List", new { ProductId = product })).GetProperty("Entities").EnumerateArray().Select(IdOf)];

    private static async Task<string?> RefusedAsync(HttpClient person, string action, object request)
    {
        using var answer = await CallAsync(person, action, request);
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
        return CodeIn(await answer.Content.ReadAsStringAsync());
    }

    private static string? CodeIn(string body) => JsonDocument.Parse(body).RootElement.GetProperty("Error").GetProperty("Code").GetString();

    private static async Task<JsonElement> BodyAsync(HttpResponseMessage answer)
    {
        var body = await answer.Content.ReadAsStringAsync();
        Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{answer.StatusCode}: {body}");
        return JsonDocument.Parse(body).RootElement;
    }
}
