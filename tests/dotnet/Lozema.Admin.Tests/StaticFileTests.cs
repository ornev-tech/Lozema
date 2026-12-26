using System.IO.Compression;
using System.Net;
using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A folder as a publish leaves it: a script with its compressed copies, and one without.</summary>
public sealed class StaticFileTests : IAsyncLifetime
{
    private const string Script = "console.log('lozema');";
    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("lozema-files-");
    private WebApplication? _app;
    private HttpClient? _browser;

    public async ValueTask InitializeAsync()
    {
        foreach (var name in new[] { "page.js", "plain.js", "ListTools-AY4R3VE5.js", "letters.woff2" })
            await File.WriteAllTextAsync(Path.Combine(_folder.FullName, name), Script);
        await using (var file = File.Create(Path.Combine(_folder.FullName, "page.js.br")))
        await using (var brotli = new BrotliStream(file, CompressionLevel.Optimal))
            await brotli.WriteAsync("console.log('lozema');"u8.ToArray());
        await using (var file = File.Create(Path.Combine(_folder.FullName, "page.js.gz")))
        await using (var gzip = new GZipStream(file, CompressionLevel.Optimal))
            await gzip.WriteAsync("console.log('lozema');"u8.ToArray());

        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath = _folder.FullName });
        builder.WebHost.UseTestServer();
        _app = builder.Build();
        _app.UseLozemaStaticFiles();
        _app.Run(context => context.Response.WriteAsync(context.Request.Path));
        await _app.StartAsync();
        _browser = _app.GetTestClient();
    }

    public async ValueTask DisposeAsync()
    {
        _browser?.Dispose();
        if (_app is not null)
            await _app.DisposeAsync();
        _folder.Delete(recursive: true);
    }

    [Theory]
    [InlineData("gzip, deflate, br", "br")]
    [InlineData("gzip", "gzip")]
    [InlineData("br;q=0, gzip", "gzip")]
    [InlineData("identity", null)]
    public async Task A_script_comes_compressed_as_the_browser_accepts_it(string accepted, string? sent)
    {
        using var answer = await AskAsync("/page.js", accepted);
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        Assert.Equal(sent, answer.Content.Headers.ContentEncoding.SingleOrDefault());
        Assert.Equal("text/javascript", answer.Content.Headers.ContentType?.MediaType);
        Assert.Contains("Accept-Encoding", answer.Headers.Vary);
        await using var body = await answer.Content.ReadAsStreamAsync(TestContext.Current.CancellationToken);
        await using Stream plain = sent switch
        {
            "br" => new BrotliStream(body, CompressionMode.Decompress),
            "gzip" => new GZipStream(body, CompressionMode.Decompress),
            _ => body,
        };
        using var reader = new StreamReader(plain);
        Assert.Equal(Script, await reader.ReadToEndAsync(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task A_file_without_a_copy_comes_as_it_is()
    {
        using var answer = await AskAsync("/plain.js", "br");
        Assert.Empty(answer.Content.Headers.ContentEncoding);
        Assert.Equal(Script, await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("/page.js?v=abc", "public, max-age=31536000, immutable")]
    [InlineData("/ListTools-AY4R3VE5.js", "public, max-age=31536000, immutable")]
    [InlineData("/letters.woff2", "public, max-age=604800")]
    [InlineData("/page.js", "no-cache")]
    public async Task The_browser_keeps_what_has_a_version_and_asks_again_for_the_rest(string address, string kept)
    {
        using var answer = await AskAsync(address, "br");
        Assert.Equal(kept, answer.Headers.GetValues("Cache-Control").Single());
    }

    [Fact]
    public async Task Other_addresses_pass_unchanged()
    {
        using var answer = await AskAsync("/nothing/page.js", "br");
        Assert.Equal("/nothing/page.js", await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private async Task<HttpResponseMessage> AskAsync(string address, string accepted)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, new Uri(address, UriKind.Relative));
        request.Headers.TryAddWithoutValidation("Accept-Encoding", accepted);
        return await _browser!.SendAsync(request, TestContext.Current.CancellationToken);
    }
}
