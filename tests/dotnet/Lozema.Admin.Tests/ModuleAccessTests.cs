using System.Net;
using Lozema.Admin.AddOns;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A publisher that gives its modules only to servers with a token. The token is a secret: it reaches that publisher and nobody else.</summary>
public sealed class ModuleAccessTests(UpdateServer server) : IClassFixture<UpdateServer>
{
    private const string Publisher = "Test publisher";
    private const string Token = "a-token.of_the~tests+/=";
    private static CancellationToken Now => TestContext.Current.CancellationToken;
    private UpdateOptions Updates => server.App.Services.GetRequiredService<IOptions<UpdateOptions>>().Value;
    private ManagingPublisher Management => server.App.Services.GetRequiredService<IOptions<ManagementOptions>>().Value.Publishers[Publisher];

    /// <summary>One test, because the options and the publisher belong to the whole server.</summary>
    [Fact]
    public async Task The_token_reaches_its_publisher_and_nobody_else()
    {
        var release = server.Offer(ModulePackage.Create(ProbePackage.Files("test.paid", "1.0.0"), ModuleServer.Key.Private));
        server.Publish(release);
        server.PublishCore();
        server.Files[UpdateServer.Installation + ".json"] = ManagedConfiguration.For(UpdateServer.Installation, 1, DateTimeOffset.UtcNow).ToArray(UpdateServer.ConfigurationKey.Private);
        var configurations = server.App.Services.GetRequiredService<ModuleConfigurations>();
        server.Needed = Token;

        // Without the token: no list and no configuration, and a reason that says whom to ask. The list of Lozema itself is open.
        Assert.Equal(1, await server.Source.RefreshAsync(Now));
        var refused = (await server.Source.ReadAsync(Now)).Single(one => one.Name == Publisher);
        Assert.Contains("Ask the publisher", refused.Problem, StringComparison.Ordinal);
        Assert.Equal(0, await configurations.RefreshAsync(Now));
        Assert.All(server.Asked, one => Assert.Null(one.Access));

        server.Asked.Clear();
        (Updates.Access[Publisher], Management.Access) = (Token, Token);
        Assert.Equal(2, await server.Source.RefreshAsync(Now));
        Assert.Equal(1, await configurations.RefreshAsync(Now));
        Assert.Equal(release.Size, await DownloadAsync(release));
        Assert.Null(server.Asked.Single(one => one.File == "core.json").Access);
        Assert.All(server.Asked.Where(one => one.File != "core.json"), one => Assert.Equal("Bearer " + Token, one.Access));

        // The file on another server, named by the list or behind a redirect. Another port is another server.
        await using var other = new UpdateServer();
        other.Listen();
        other.Files["elsewhere"] = server.Files[release.File.ToString()];
        server.Moved["moved"] = other.Address + "elsewhere";
        Assert.Equal(release.Size, await DownloadAsync(release with { File = new(other.Address + "elsewhere") }));
        Assert.Equal(release.Size, await DownloadAsync(release with { File = new("moved", UriKind.Relative) }));
        Assert.Equal([("elsewhere", null), ("elsewhere", null)], other.Asked);

        // Nothing that could write a header of its own.
        Updates.Access[Publisher] = "a\r\nHost: other";
        server.Asked.Clear();
        Assert.Equal(1, await server.Source.RefreshAsync(Now));
        Assert.Equal("core.json", Assert.Single(server.Asked).File);

        // Neither the page nor the database shows it.
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        Assert.DoesNotContain(Token, await admin.GetStringAsync(new Uri("/modules", UriKind.Relative), Now), StringComparison.Ordinal);
        using var listed = await AdminServer.CallAsync(admin, "/Services/AddOns/List");
        Assert.Equal(HttpStatusCode.OK, listed.StatusCode);
        Assert.DoesNotContain(Token, await listed.Content.ReadAsStringAsync(Now), StringComparison.Ordinal);
    }

    private async Task<long> DownloadAsync(Release release)
    {
        using var target = new MemoryStream();
        await server.Source.DownloadAsync(Publisher, release, target, Now);
        return target.Length;
    }
}
