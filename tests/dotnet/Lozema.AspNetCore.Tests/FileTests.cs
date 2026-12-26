using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Lozema.AspNetCore.Files;
using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;

namespace Lozema.AspNetCore.Tests;

/// <summary>LZ-ADD-26. The server side of the file manager, asked as a browser asks it.</summary>
public sealed class FileTests : IAsyncLifetime
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0, 0, 0, 0, 0];
    private readonly string folder = Directory.CreateTempSubdirectory("lozema-files-").FullName;
    private readonly Rules rules = new();
    private WebApplication app = null!;
    private Uri address = null!;

    /// <summary>What is named here is refused: "right:name of the entry", with nothing for the top.</summary>
    private sealed class Rules : IFileRights
    {
        public HashSet<string> Refused { get; } = [];
        public ValueTask<bool> MayAsync(ClaimsPrincipal user, FileRight right, StoredFile? entry, CancellationToken cancel) => ValueTask.FromResult(!Refused.Contains($"{right}:{entry?.Name}"));
    }

    private sealed class ByHeader(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync() => Task.FromResult(Request.Headers["X-User"].ToString() is { Length: > 0 } name
            ? AuthenticateResult.Success(new(new(new ClaimsIdentity([new(ClaimTypes.Name, name)], "test")), Scheme.Name)) : AuthenticateResult.NoResult());
    }

    public async ValueTask InitializeAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddAuthentication("test").AddScheme<AuthenticationSchemeOptions, ByHeader>("test", null);
        builder.Services.AddAuthorization();
        builder.Services.AddDataProtection().UseEphemeralDataProtectionProvider();
        builder.Services.AddLozemaFiles(options =>
        {
            options.MaxSize = 100_000;
            options.IsSafe = (_, name, _) => Task.FromResult(!name.Contains("virus", StringComparison.Ordinal));
        });
        builder.Services.AddSingleton<IFileStore>(new DiskFileStore(folder));
        builder.Services.AddSingleton<IFileRights>(rules);
        app = builder.Build();
        app.UseLozemaSecurityHeaders();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapGet("/token", (HttpContext context, IAntiforgery antiforgery) => antiforgery.GetAndStoreTokens(context).RequestToken).RequireAuthorization();
        app.MapLozemaFiles("/files");
        await app.StartAsync(TestContext.Current.CancellationToken);
        address = new(app.Urls.First());
    }

    public async ValueTask DisposeAsync()
    {
        await app.DisposeAsync();
        Directory.Delete(folder, recursive: true);
    }

    private async Task<HttpClient> PersonAsync(bool withToken = true)
    {
        var client = new HttpClient { BaseAddress = address };
        client.DefaultRequestHeaders.Add("X-User", "sara");
        if (withToken)
            client.DefaultRequestHeaders.Add("RequestVerificationToken", await client.GetStringAsync("/token", TestContext.Current.CancellationToken));
        return client;
    }

    private static async Task<(HttpStatusCode Status, JsonElement Body)> SendAsync(HttpClient client, HttpMethod method, string path, HttpContent? content = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = content };
        using var answer = await client.SendAsync(request, TestContext.Current.CancellationToken);
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return (answer.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement : default);
    }

    private static Task<(HttpStatusCode Status, JsonElement Body)> UploadAsync(HttpClient client, string name, byte[] bytes, string? to = null)
    {
        var file = new ByteArrayContent(bytes);
        // The browser's own word for the type, which has to count for nothing.
        file.Headers.ContentType = new("text/html");
        return SendAsync(client, HttpMethod.Post, to is null ? "/files/files" : $"/files/files?folder={to}", new MultipartFormDataContent { { file, "file", name } });
    }

    private static async Task<string> FolderAsync(HttpClient client, string name, string? inside = null)
    {
        var (status, body) = await SendAsync(client, HttpMethod.Post, "/files/folders", JsonContent.Create(new { name, folder = inside }));
        Assert.Equal(HttpStatusCode.Created, status);
        return body.GetProperty("id").GetString()!;
    }

    private static async Task<string> FileAsync(HttpClient client, string name, string? to = null)
    {
        var (status, body) = await UploadAsync(client, name, name.EndsWith(".png", StringComparison.Ordinal) ? Png : "words"u8.ToArray(), to);
        Assert.Equal(HttpStatusCode.Created, status);
        return body.GetProperty("id").GetString()!;
    }

    private static async Task<string[]> NamesAsync(HttpClient client, string? folder = null) =>
        [.. (await SendAsync(client, HttpMethod.Get, folder is null ? "/files" : $"/files?folder={folder}")).Body.GetProperty("entries").EnumerateArray().Select(one => one.GetProperty("name").GetString()!).Order(StringComparer.Ordinal)];

    private static string? CodeOf(JsonElement body) => body.GetProperty("code").GetString();

    [Fact]
    public async Task Folders_and_files_are_made_renamed_moved_and_deleted()
    {
        using var client = await PersonAsync();
        var contracts = await FolderAsync(client, "العقود");
        var old = await FolderAsync(client, "2025", contracts);
        var plan = await FileAsync(client, "plan.txt");
        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(client, HttpMethod.Post, $"/files/{plan}/move", JsonContent.Create(new { folder = old }))).Status);
        var (_, renamed) = await SendAsync(client, HttpMethod.Patch, $"/files/{plan}", JsonContent.Create(new { name = " خطة " }));
        Assert.Equal("خطة.txt", renamed.GetProperty("name").GetString());

        var (_, opened) = await SendAsync(client, HttpMethod.Get, $"/files?folder={old}");
        Assert.Equal(["العقود", "2025"], opened.GetProperty("path").EnumerateArray().Select(one => one.GetProperty("name").GetString()));
        var file = Assert.Single(opened.GetProperty("entries").EnumerateArray());
        Assert.Equal(("خطة.txt", 5, "sara"), (file.GetProperty("name").GetString(), file.GetProperty("size").GetInt32(), file.GetProperty("changedBy").GetString()));

        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(client, HttpMethod.Delete, $"/files/{contracts}")).Status);
        Assert.Empty(await NamesAsync(client));
        Assert.Empty(Directory.GetFiles(Path.Combine(folder, "content")));
        // A new start of the application reads the same list.
        using var again = new DiskFileStore(folder);
        Assert.Null(await again.FindAsync(Guid.Parse(plan), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Nobody_gets_in_without_signing_in_or_changes_something_without_the_token()
    {
        using var stranger = new HttpClient { BaseAddress = address };
        Assert.Equal(HttpStatusCode.Unauthorized, (await stranger.GetAsync(new Uri("/files", UriKind.Relative), TestContext.Current.CancellationToken)).StatusCode);
        using var client = await PersonAsync();
        var plan = await FileAsync(client, "plan.txt");
        using var forged = await PersonAsync(withToken: false);
        foreach (var (method, path, content) in new (HttpMethod, string, HttpContent?)[] { (HttpMethod.Delete, $"/files/{plan}", null), (HttpMethod.Post, "/files/folders", JsonContent.Create(new { name = "x" })), (HttpMethod.Patch, $"/files/{plan}", JsonContent.Create(new { name = "x" })), (HttpMethod.Post, $"/files/{plan}/move", JsonContent.Create(new { })) })
            Assert.Equal((HttpStatusCode.BadRequest, "token"), await RefusalAsync(forged, method, path, content));
        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(forged, "a.txt", Png)).Status);
        Assert.Equal(["plan.txt"], await NamesAsync(client));
    }

    private static async Task<(HttpStatusCode, string?)> RefusalAsync(HttpClient client, HttpMethod method, string path, HttpContent? content = null)
    {
        var (status, body) = await SendAsync(client, method, path, content);
        return (status, CodeOf(body));
    }

    [Fact]
    public async Task What_somebody_does_not_see_is_not_there_for_them_nor_is_anything_in_it()
    {
        using var client = await PersonAsync();
        var secret = await FolderAsync(client, "secret");
        var below = await FolderAsync(client, "below", secret);
        var file = await FileAsync(client, "pay.txt", below);
        var open = await FileAsync(client, "open.txt");
        rules.Refused.Add("See:secret");
        Assert.Equal(["open.txt"], await NamesAsync(client));
        var gone = (HttpStatusCode.NotFound, "missing");
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Get, $"/files?folder={below}"));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Get, $"/files/{file}/content"));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Patch, $"/files/{file}", JsonContent.Create(new { name = "x" })));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Post, $"/files/{file}/move", JsonContent.Create(new { })));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Post, $"/files/{open}/move", JsonContent.Create(new { folder = secret })));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Post, "/files/folders", JsonContent.Create(new { name = "x", folder = below })));
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Delete, $"/files/{file}"));
        Assert.Equal(HttpStatusCode.NotFound, (await UploadAsync(client, "a.txt", "a"u8.ToArray(), below)).Status);
        // The same answer as for something that never was.
        Assert.Equal(gone, await RefusalAsync(client, HttpMethod.Get, $"/files/{Guid.NewGuid()}/content"));
    }

    [Fact]
    public async Task Each_right_is_asked_for_by_itself()
    {
        using var client = await PersonAsync();
        var closed = await FolderAsync(client, "closed");
        var keep = await FileAsync(client, "keep.txt", closed);
        var plan = await FileAsync(client, "plan.txt");
        rules.Refused.UnionWith(["AddFiles:closed", "AddFolders:closed", "Download:plan.txt", "Rename:plan.txt", "Delete:plan.txt", "Delete:keep.txt", "Move:keep.txt"]);
        var denied = (HttpStatusCode.Forbidden, "denied");
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Get, $"/files/{plan}/content"));
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Patch, $"/files/{plan}", JsonContent.Create(new { name = "x" })));
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Delete, $"/files/{plan}"));
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Post, $"/files/{plan}/move", JsonContent.Create(new { folder = closed })));
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Post, $"/files/{keep}/move", JsonContent.Create(new { })));
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Post, "/files/folders", JsonContent.Create(new { name = "x", folder = closed })));
        Assert.Equal(HttpStatusCode.Forbidden, (await UploadAsync(client, "a.txt", "a"u8.ToArray(), closed)).Status);
        // A folder does not take with it what may not be deleted.
        Assert.Equal(denied, await RefusalAsync(client, HttpMethod.Delete, $"/files/{closed}"));
        Assert.Equal(["keep.txt"], await NamesAsync(client, closed));
        var (_, opened) = await SendAsync(client, HttpMethod.Get, $"/files?folder={closed}");
        Assert.False(opened.GetProperty("can").GetProperty("addFiles").GetBoolean());
        Assert.False(opened.GetProperty("entries")[0].GetProperty("can").GetProperty("remove").GetBoolean());
        Assert.True(opened.GetProperty("entries")[0].GetProperty("can").GetProperty("rename").GetBoolean());
    }

    [Fact]
    public async Task A_folder_never_goes_into_itself_and_a_name_stands_once()
    {
        using var client = await PersonAsync();
        var first = await FolderAsync(client, "a");
        var second = await FolderAsync(client, "b", first);
        Assert.Equal((HttpStatusCode.Conflict, "inside"), await RefusalAsync(client, HttpMethod.Post, $"/files/{first}/move", JsonContent.Create(new { folder = second })));
        Assert.Equal((HttpStatusCode.Conflict, "inside"), await RefusalAsync(client, HttpMethod.Post, $"/files/{first}/move", JsonContent.Create(new { folder = first })));
        Assert.Equal((HttpStatusCode.Conflict, "nameTaken"), await RefusalAsync(client, HttpMethod.Post, "/files/folders", JsonContent.Create(new { name = "A" })));
        await FileAsync(client, "plan.txt");
        await FileAsync(client, "PLAN.txt");
        Assert.Equal(["PLAN (2).txt", "a", "plan.txt"], await NamesAsync(client));
        // A file is no folder.
        var file = await FileAsync(client, "x.txt");
        Assert.Equal((HttpStatusCode.NotFound, "missing"), await RefusalAsync(client, HttpMethod.Post, $"/files/{second}/move", JsonContent.Create(new { folder = file })));
    }

    [Fact]
    public async Task Many_uploads_of_one_name_at_once_all_get_their_own()
    {
        using var client = await PersonAsync();
        var answers = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => UploadAsync(client, "plan.txt", "words"u8.ToArray())));
        Assert.All(answers, one => Assert.Equal(HttpStatusCode.Created, one.Status));
        Assert.Equal(8, (await NamesAsync(client)).Distinct().Count());
        Assert.Equal(8, Directory.GetFiles(Path.Combine(folder, "content")).Length);
    }

    [Theory]
    [InlineData("a/b")]
    [InlineData("..")]
    [InlineData(" ")]
    [InlineData("a\u202Egpj")]
    [InlineData("a\nb")]
    [InlineData("a\0")]
    [InlineData("C:")]
    public async Task A_name_that_could_be_a_path_or_deceives_is_refused(string name)
    {
        using var client = await PersonAsync();
        Assert.Equal((HttpStatusCode.BadRequest, "name"), await RefusalAsync(client, HttpMethod.Post, "/files/folders", JsonContent.Create(new { name })));
    }

    [Fact]
    public void Names_are_read_in_one_way()
    {
        Assert.False(FileNames.TryRead(new string('a', 201), out _));
        Assert.False(FileNames.TryRead("a\uD800", out _));
        Assert.True(FileNames.TryRead("  e\u0301.pdf ", out var name));
        Assert.Equal("\u00E9.pdf", name);
        Assert.Equal("Plan (3).pdf", FileNames.Numbered("Plan.pdf", 3));
        Assert.Equal(200, FileNames.Numbered(new string('a', 196) + ".pdf", 12).Length);
    }

    private static byte[] Zip(params string[] parts)
    {
        using var stream = new MemoryStream();
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
            foreach (var part in parts)
                zip.CreateEntry(part);
        return stream.ToArray();
    }

    [Fact]
    public async Task A_file_is_what_its_bytes_say()
    {
        const string docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        (string Name, byte[] Bytes, string? Type)[] cases =
        [
            ("a.png", Png, "image/png"), ("a.jpg", Png, null), ("a.png", "<script>"u8.ToArray(), null), ("a.html", "<p>"u8.ToArray(), null), ("a.svg", "<svg>"u8.ToArray(), null), ("a", Png, null),
            ("a.pdf", "%PDF-1.4 x %%EOF"u8.ToArray(), "application/pdf"), ("a.pdf", "%PDF-1.4 cut"u8.ToArray(), null), ("a.txt", "كلام"u8.ToArray(), "text/plain; charset=utf-8"), ("a.txt", [1, 0, 2], null), ("a.csv", [], null),
            ("a.docx", Zip("[Content_Types].xml", "word/document.xml"), docx), ("a.docx", Zip("[Content_Types].xml", "word/document.xml", "word/vbaProject.bin"), null), ("a.docx", Zip("xl/workbook.xml"), null),
            ("a.zip", Zip("x"), "application/zip"), ("a.zip", "PK\x03\x04 broken"u8.ToArray(), null),
        ];
        foreach (var (name, bytes, type) in cases)
        {
            using var content = new MemoryStream(bytes);
            Assert.Equal((name, type), (name, await FileContent.TypeOfAsync(name, content, TestContext.Current.CancellationToken)));
        }
    }

    [Fact]
    public async Task What_is_not_allowed_leaves_nothing_behind()
    {
        using var client = await PersonAsync();
        Assert.Equal(HttpStatusCode.UnsupportedMediaType, (await UploadAsync(client, "page.html", "<script>"u8.ToArray())).Status);
        Assert.Equal("kind", CodeOf((await UploadAsync(client, "fake.pdf", Png)).Body));
        Assert.Equal("unsafe", CodeOf((await UploadAsync(client, "virus.png", Png)).Body));
        Assert.Equal("tooLarge", CodeOf((await UploadAsync(client, "big.txt", new byte[100_001].Select(_ => (byte)'a').ToArray())).Body));
        Assert.Equal("tooLarge", CodeOf((await UploadAsync(client, "bigger.txt", new byte[400_000].Select(_ => (byte)'a').ToArray())).Body));
        Assert.Equal("name", CodeOf((await UploadAsync(client, "a:b.png", Png)).Body));
        Assert.Empty(await NamesAsync(client));
        Assert.Empty(Directory.Exists(Path.Combine(folder, "content")) ? Directory.GetFiles(Path.Combine(folder, "content")) : []);
        // A path in the name is only a name.
        await UploadAsync(client, "..\\..\\etc\\plan.png", Png);
        Assert.Equal(["plan.png"], await NamesAsync(client));
    }

    [Fact]
    public async Task The_bytes_are_sent_so_that_nothing_in_them_runs()
    {
        using var client = await PersonAsync();
        var file = await FileAsync(client, "صورة.png");
        using var shown = await client.GetAsync(new Uri($"/files/{file}/content", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(Png, await shown.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
        Assert.Equal("image/png", shown.Content.Headers.ContentType!.MediaType);
        Assert.Equal("inline", shown.Content.Headers.ContentDisposition!.DispositionType);
        Assert.Equal("صورة.png", shown.Content.Headers.ContentDisposition.FileNameStar);
        Assert.Equal("nosniff", Assert.Single(shown.Headers.GetValues("X-Content-Type-Options")));
        Assert.StartsWith("default-src 'none'", Assert.Single(shown.Headers.GetValues("Content-Security-Policy")), StringComparison.Ordinal);
        Assert.True(shown.Headers.CacheControl!.NoStore);
        using var saved = await client.GetAsync(new Uri($"/files/{file}/content?download=true", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal("attachment", saved.Content.Headers.ContentDisposition!.DispositionType);
        var (_, archive) = await UploadAsync(client, "a.zip", Zip("x"));
        using var zip = await client.GetAsync(new Uri($"/files/{archive.GetProperty("id").GetString()}/content", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal("attachment", zip.Content.Headers.ContentDisposition!.DispositionType);
        using var part = new HttpRequestMessage(HttpMethod.Get, $"/files/{file}/content");
        part.Headers.Range = new RangeHeaderValue(1, 3);
        using var some = await client.SendAsync(part, TestContext.Current.CancellationToken);
        Assert.Equal((HttpStatusCode.PartialContent, "PNG"), (some.StatusCode, await some.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)));
    }

    [Fact]
    public async Task The_store_keeps_its_limits_and_never_starts_over_a_lost_list()
    {
        var cancel = TestContext.Current.CancellationToken;
        var place = Directory.CreateTempSubdirectory("lozema-store-").FullName;
        static StoredFile Entry(string name, Guid? folder = null, bool isFolder = false) => new(Guid.NewGuid(), name, folder, isFolder, isFolder ? 0 : 6, null, DateTimeOffset.UnixEpoch, null);
        try
        {
            using var store = new DiskFileStore(place, maxTotalSize: 10);
            var box = Entry("box", isFolder: true);
            Assert.Equal(FileChange.Done, await store.AddAsync(box, null, cancel));
            Assert.Equal(FileChange.Done, await store.AddAsync(Entry("a.txt", box.Id), new MemoryStream("123456"u8.ToArray()), cancel));
            Assert.Equal(FileChange.Full, await store.AddAsync(Entry("b.txt"), new MemoryStream("123456"u8.ToArray()), cancel));
            // Somebody put a file into the folder after the rights were asked.
            Assert.Equal(FileChange.Changed, await store.RemoveAsync(new HashSet<Guid> { box.Id }, cancel));
            Assert.Single(Directory.GetFiles(Path.Combine(place, "content")));
            File.Delete(Path.Combine(place, "index.json"));
            using var next = new DiskFileStore(place);
            await Assert.ThrowsAsync<InvalidOperationException>(() => next.ListAsync(null, cancel));
        }
        finally
        {
            Directory.Delete(place, recursive: true);
        }
    }

    [Fact]
    public async Task Without_rights_the_application_does_not_start()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.Services.AddLozemaFiles();
        builder.Services.AddSingleton<IFileStore>(new DiskFileStore(folder));
        await using var bare = builder.Build();
        Assert.Contains(nameof(IFileRights), Assert.Throws<InvalidOperationException>(() => bare.MapLozemaFiles("/files")).Message, StringComparison.Ordinal);
    }
}
