using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;
using static Lozema.Admin.Tests.ModuleTests;

namespace Lozema.Admin.Tests;

/// <summary>A server that trusts one publisher, takes the modules of another into processes of their own, and those of strangers too.</summary>
public sealed class GuestServer : IAsyncLifetime
{
    public static readonly (string Private, string Public) Guest = PublisherKey.Create();

    public AdminServer App { get; } = new()
    {
        Settings = new Dictionary<string, string?>(ModuleServer.Settings)
        {
            ["Modules:IsolatedPublishers:Guest"] = Guest.Public,
            ["Modules:AllowUnknownPublishers"] = "true",
        },
    };
    public ModuleManager Manager => App.Services.GetRequiredService<ModuleManager>();
    public ModuleRuntime Runtime => App.Services.GetRequiredService<ModuleRuntime>();
    public UpdateDesk Desk => App.Services.GetRequiredService<UpdateDesk>();

    public ValueTask InitializeAsync() => App.InitializeAsync();
    public ValueTask DisposeAsync() => App.DisposeAsync();

    /// <summary>Installs and switches on, with the approval of whatever it needs.</summary>
    public async Task<ModulePackage> StartAsync(Dictionary<string, byte[]> files, string key)
    {
        var package = ModulePackage.Create(files, key);
        await Manager.AddAsync(package.ToArray(), null, CancellationToken.None);
        await Manager.InstallAsync(package.Manifest.Id, package.Manifest.Version, (await Manager.NeedsAsync(package, CancellationToken.None)).ToText(), null, CancellationToken.None);
        await Manager.ActivateAsync(package.Manifest.Id, CancellationToken.None);
        return package;
    }
}

/// <summary>Who may run where, what somebody has to agree to, and how the pages of modules that nobody trusts stay in their frames.</summary>
public sealed class ModuleApprovalTests(GuestServer server) : IClassFixture<GuestServer>
{
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    private static object Server(string host, string reason = "الطقس") => new { host, reason = new { ar = reason, en = "Weather" } };

    [Fact]
    public async Task Everything_that_a_version_can_reach_is_shown_and_agreed_to_before_it_runs()
    {
        const string id = "guest.reach";
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        Assert.Equal("{}", await UploadAsync(admin, ModulePackage.Create(HostileModule.Files(id, network: new[] { Server("api.example.com") }), GuestServer.Guest.Private)));
        var access = (await ListAsync(admin)).GetProperty("Waiting").EnumerateArray().Single(one => one.GetProperty("Id").GetString() == id).GetProperty("Access");
        Assert.False(access.GetProperty("IsInside").GetBoolean());
        Assert.Equal(("api.example.com", "الطقس", true), Read(access.GetProperty("Servers")[0]));
        Assert.Equal(["core/administration.role/*", "test.other/told"], access.GetProperty("Events").EnumerateArray().Select(one => one.GetProperty("Name").GetString()!));
        var approval = access.GetProperty("Approval").GetString()!;
        foreach (var wrong in new[] { null, "", approval.Replace("api.example.com", "api.example.org", StringComparison.Ordinal) })
            Assert.Contains("\"NotApproved\"", await SaidAsync(admin, "Install", new { Id = id, Version = "1.0.0", Approval = wrong }), StringComparison.Ordinal);
        await DoneAsync(admin, "Install", new { Id = id, Version = "1.0.0", Approval = approval });
        await DoneAsync(admin, "TurnOn", new { Id = id });
        Assert.True(server.Runtime.Current.Running[id].IsIsolated);

        // The next version wants another server too. The server does not install that by itself, and says so.
        await UploadAsync(admin, ModulePackage.Create(HostileModule.Files(id, "1.1.0", new[] { Server("api.example.com"), Server("more.example.com", "الأخبار") }), GuestServer.Guest.Private));
        await DoneAsync(admin, "Follow", new { Id = id, Channel = "Stable", IsAutomatic = true });
        Assert.Equal(0, await server.Desk.UpdateAutomaticallyAsync(Now));
        var newer = Installed(await ListAsync(admin), id).GetProperty("Newer");
        Assert.Equal(("1.1.0", true), (newer.GetProperty("Version").GetString(), newer.GetProperty("WaitsForApproval").GetBoolean()));
        Assert.Contains("\"NotApproved\"", await SaidAsync(admin, "Update", new { Id = id, Version = "1.1.0" }), StringComparison.Ordinal);
        var next = JsonDocument.Parse(await SaidAsync(admin, "Access", new { Id = id, Version = "1.1.0" })).RootElement.GetProperty("Access");
        Assert.Equal([("api.example.com", "الطقس", false), ("more.example.com", "الأخبار", true)], next.GetProperty("Servers").EnumerateArray().Select(Read));
        await DoneAsync(admin, "Update", new { Id = id, Version = "1.1.0", Approval = next.GetProperty("Approval").GetString() });

        // One that needs less, or the same, needs nobody.
        await UploadAsync(admin, ModulePackage.Create(HostileModule.Files(id, "1.2.0"), GuestServer.Guest.Private));
        Assert.Equal(1, await server.Desk.UpdateAutomaticallyAsync(Now));
        Assert.Equal("1.2.0", Installed(await ListAsync(admin), id).GetProperty("Version").GetString());
        await DoneAsync(admin, "GoBack", new { Id = id, Version = "1.1.0" });
        Assert.Equal("ModuleInstall, ModuleActivate, ModuleApprove, ModuleUpdate, ModuleUpdate, ModuleRollback",
            await server.App.Database.ReadAsync<string>($"""SELECT string_agg("Action", ', ' ORDER BY "AuditEntryId") FROM "AuditEntries" WHERE "RecordType" = 'Module' AND "RecordId" = '{id}'"""));

        static (string, string, bool) Read(JsonElement one) => (one.GetProperty("Name").GetString()!, one.GetProperty("Reason").GetString()!, one.GetProperty("IsNew").GetBoolean());
    }

    [Fact]
    public async Task A_module_without_an_approval_stands_still_until_somebody_agrees()
    {
        const string id = "guest.old";
        await server.StartAsync(HostileModule.Files(id), GuestServer.Guest.Private);
        await server.Manager.DeactivateAsync(id, Now);
        // As one that was installed before servers asked.
        await server.App.Database.ReadAsync<int>($"""UPDATE "Modules" SET "Approval" = NULL WHERE "ModuleId" = '{id}'; SELECT 1""");
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        Assert.Contains("\"NotApproved\"", await SaidAsync(admin, "TurnOn", new { Id = id }), StringComparison.Ordinal);
        var access = Installed(await ListAsync(admin), id).GetProperty("Access");
        Assert.True(access.GetProperty("IsNew").GetBoolean());
        Assert.Contains("\"NotApproved\"", await SaidAsync(admin, "Approve", new { Id = id }), StringComparison.Ordinal);
        await DoneAsync(admin, "Approve", new { Id = id, Approval = access.GetProperty("Approval").GetString() });
        await DoneAsync(admin, "TurnOn", new { Id = id });
    }

    [Fact]
    public async Task Pages_of_a_module_that_nobody_trusts_reach_the_browser_only_in_a_closed_frame()
    {
        const string id = "guest.pages";
        await server.StartAsync(HostileModule.Files(id), GuestServer.Guest.Private);
        using var worker = await server.App.WithRightsAsync("guest-worker", $"Module:{id}:Do");
        using var nobody = await server.App.SignedInAsync(AdminServer.WithoutRights);

        var page = await worker.GetStringAsync(new Uri($"/m/{id}?say=hello", UriKind.Relative), Now);
        Assert.Contains($"sandbox=\"allow-scripts allow-forms\"", page, StringComparison.Ordinal);
        Assert.Contains($"src=\"/m/{id}/frame/page/?say=hello\"", page, StringComparison.Ordinal);
        Assert.DoesNotContain("guest-worker: hello", page, StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(nobody, $"/m/{id}"));
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(worker, $"/m/{id}/none"));

        using (var frame = await worker.GetAsync(new Uri($"/m/{id}/frame/page/?say=hello", UriKind.Relative), Now))
        {
            Assert.Contains("guest-worker: hello", await frame.Content.ReadAsStringAsync(Now), StringComparison.Ordinal);
            var policy = Assert.Single(frame.Headers.GetValues("Content-Security-Policy"));
            Assert.StartsWith("sandbox allow-scripts allow-forms; default-src 'none'; script-src localhost/host/modules.js localhost/host/kit/ localhost/m/guest.pages/files/1.0.0/;", policy, StringComparison.Ordinal);
            Assert.Contains("form-action 'none'", policy, StringComparison.Ordinal);
            Assert.DoesNotContain("allow-same-origin", policy, StringComparison.Ordinal);
        }
        foreach (var (address, status) in new[] { ("page/", HttpStatusCode.Forbidden), ("page/none", HttpStatusCode.NotFound), ("page/broken", HttpStatusCode.BadGateway), ("page/problem", HttpStatusCode.BadRequest), ("action/echo", HttpStatusCode.NotFound), ($"part/{ModulePlaces.Home}/part", HttpStatusCode.Forbidden) })
            Assert.Equal(status, await StatusAsync(nobody, $"/m/{id}/frame/{address}"));

        // In a window of its own it would look like the application.
        using (var alone = new HttpRequestMessage(HttpMethod.Get, $"/m/{id}/frame/page/open") { Headers = { { "Sec-Fetch-Dest", "document" } } })
        using (var answer = await worker.SendAsync(alone, Now))
            Assert.Equal((HttpStatusCode.Redirect, $"/m/{id}/open"), (answer.StatusCode, answer.Headers.Location?.OriginalString));

        var parts = await worker.GetStringAsync(new Uri($"/m/parts/{ModulePlaces.Home}", UriKind.Relative), Now);
        Assert.Contains($"src=\"/m/{id}/frame/part/{ModulePlaces.Home}/part\"", parts, StringComparison.Ordinal);
        Assert.DoesNotContain("from the module", parts, StringComparison.Ordinal);

        using (var file = await worker.GetAsync(new Uri($"/m/{id}/files/1.0.0/probe.js", UriKind.Relative), Now))
        {
            Assert.EndsWith("sandbox", Assert.Single(file.Headers.GetValues("Content-Security-Policy")), StringComparison.Ordinal);
            Assert.Equal("*", Assert.Single(file.Headers.GetValues("Access-Control-Allow-Origin")));
        }

        // A module inside the application has no such address.
        await server.StartAsync(ProbePackage.Files("guest.inside"), ModuleServer.Key.Private);
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(worker, "/m/guest.inside/frame/page/open"));
    }

    [Fact]
    public async Task A_stranger_is_known_by_the_key_and_nobody_can_take_the_place_of_another()
    {
        const string id = "stranger.one";
        var (key, other) = (PublisherKey.Create().Private, PublisherKey.Create().Private);
        Assert.Equal(ModuleObstacles.NotSigned, (await Assert.ThrowsAsync<ModuleRefusalException>(() => server.Manager.AddAsync(ModulePackage.Create(HostileModule.Files(id)).ToArray(), null, Now))).Code);
        await server.StartAsync(HostileModule.Files(id), key);
        Assert.True(server.Runtime.Current.Running[id].IsIsolated);
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        Assert.StartsWith("key:", Installed(await ListAsync(admin), id).GetProperty("SignedBy").GetString(), StringComparison.Ordinal);

        var next = ModulePackage.Create(HostileModule.Files(id, "1.1.0"), other);
        await server.Manager.AddAsync(next.ToArray(), null, Now);
        Assert.Equal(ModuleObstacles.OtherPublisher, (await Assert.ThrowsAsync<ModuleRefusalException>(() => server.Manager.UpdateAsync(id, next.Manifest.Version, ModuleApproval.Of(next.Manifest, true).ToText(), null, false, Now))).Code);

        // Whoever changes the content, or puts another key into the signature, has signed nothing.
        var files = HostileModule.Files("stranger.two");
        var signed = ModulePackage.Create(files, key);
        Assert.False(signed.IsSignedBy(PublisherKey.Create().Public));
    }

    [Fact]
    public async Task A_publisher_who_is_no_longer_trusted_does_not_stay_inside()
    {
        const string id = "fallen.one";
        var key = PublisherKey.Create();
        var options = server.App.Services.GetRequiredService<IOptions<ModuleOptions>>().Value;
        options.TrustedPublishers["Fallen"] = key.Public;
        await server.StartAsync(ProbePackage.Files(id), key.Private);
        Assert.False(server.Runtime.Current.Running[id].IsIsolated);
        await server.Manager.DeactivateAsync(id, Now);
        options.TrustedPublishers.Remove("Fallen");
        options.IsolatedPublishers["Fallen"] = key.Public;
        Assert.Equal(ModuleObstacles.NoLongerTrusted, (await Assert.ThrowsAsync<ModuleRefusalException>(() => server.Manager.ActivateAsync(id, Now))).Code);
    }

    [Fact]
    public async Task The_page_shows_what_a_module_did_and_stops_it_at_once()
    {
        const string id = "guest.busy";
        await server.StartAsync(HostileModule.Files(id), GuestServer.Guest.Private);
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/ask", """{"address":"https://api.example.com/"}"""))
            Assert.Contains("is not in access.network", await answer.Content.ReadAsStringAsync(Now), StringComparison.Ordinal);
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/broken"))
            Assert.Equal(HttpStatusCode.BadGateway, answer.StatusCode);
        var lines = JsonDocument.Parse(await SaidAsync(admin, "Activity", new { Id = id })).RootElement.GetProperty("Lines").EnumerateArray().Select(one => $"{one.GetProperty("Kind").GetString()} {one.GetProperty("Detail").GetString()} {one.GetProperty("IsBad").GetBoolean()}").ToList();
        Assert.Contains(lines, line => line.StartsWith("محاولة ممنوعة", StringComparison.Ordinal) && line.EndsWith("True", StringComparison.Ordinal));
        Assert.Contains(lines, line => line.StartsWith("فشل", StringComparison.Ordinal) && line.Contains("broken", StringComparison.Ordinal));

        await DoneAsync(admin, "StopNow", new { Id = id });
        var stopped = Installed(await ListAsync(admin), id);
        Assert.Equal((false, true), (stopped.GetProperty("IsActive").GetBoolean(), stopped.GetProperty("Stopped").GetString()!.Contains("إيقافًا طارئًا", StringComparison.Ordinal)));
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(admin, $"/m/{id}"));
        await DoneAsync(admin, "TurnOn", new { Id = id });
        Assert.False(Installed(await ListAsync(admin), id).TryGetProperty("Stopped", out _));
    }

    private static JsonElement Installed(JsonElement list, string id) => list.GetProperty("Installed").EnumerateArray().Single(one => one.GetProperty("Id").GetString() == id);
}

/// <summary>The only way from a module to other servers, with a real server behind it.</summary>
public sealed class ModuleNetworkTests
{
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("8.8.8.8", true), InlineData("2606:4700::1111", true)]
    [InlineData("127.0.0.1", false), InlineData("10.1.2.3", false), InlineData("172.16.0.1", false), InlineData("192.168.1.1", false), InlineData("169.254.169.254", false), InlineData("100.64.0.1", false)]
    [InlineData("0.0.0.0", false), InlineData("224.0.0.1", false), InlineData("255.255.255.255", false), InlineData("::1", false), InlineData("::", false), InlineData("fe80::1", false), InlineData("fd00::1", false)]
    [InlineData("::ffff:127.0.0.1", false), InlineData("::ffff:8.8.8.8", true), InlineData("64:ff9b::7f00:1", false), InlineData("2002:7f00:1::", false)]
    public void Only_public_addresses_are_open(string address, bool isOpen) => Assert.Equal(isOpen, ModuleNetwork.IsPublic(IPAddress.Parse(address)));

    [Fact]
    public async Task A_module_reaches_the_servers_that_somebody_agreed_to_and_no_other()
    {
        await using var host = await HostileModule.StartAsync(HostileModule.Package("test.asks", network: new[] { new { host = "api.example.com", reason = new { ar = "الطقس", en = "Weather" } } }));
        var network = host.Services.GetRequiredService<ModuleNetwork>();
        network.Instead = null;
        network.TrustsAll = true;
        await using var other = new SecureServer();
        network.Find = name => name == "api.example.com" ? other.Address : null;

        Assert.Equal("200 GET /weather?of=riyadh", await AskAsync("https://api.example.com/weather?of=riyadh"));
        Assert.Equal("200 DELETE /x", await AskAsync("https://api.example.com/x", "DELETE"));
        // It gets the answer that leads somewhere else, and is not taken there.
        Assert.StartsWith("302", await AskAsync("https://api.example.com/moved"), StringComparison.Ordinal);
        foreach (var address in new[] { "https://other.example.com/", "https://API.example.com.evil.example/", "http://api.example.com/", "https://api.example.com:8443/", "https://user:word@api.example.com/", "https://127.0.0.1/", "file:///etc/passwd", "/weather", $"https://{other.Address}/" })
            Assert.StartsWith("refused", await AskAsync(address), StringComparison.Ordinal);
        Assert.StartsWith("refused", await AskAsync("https://api.example.com/", "CONNECT"), StringComparison.Ordinal);
        foreach (var name in new[] { "Host", "Transfer-Encoding", "Proxy-Authorization" })
            Assert.StartsWith("refused", await AskAsync("https://api.example.com/", headers: new() { [name] = "x" }), StringComparison.Ordinal);
        Assert.StartsWith("refused", await AskAsync("https://api.example.com/", headers: new() { ["X-Good"] = "x\r\nHost: other" }), StringComparison.Ordinal);
        Assert.Contains("larger than", await AskAsync("https://api.example.com/large"), StringComparison.Ordinal);

        // A name that somebody agreed to, and that leads into the own network.
        network.Find = null;
        network.TrustsAll = false;
        var asked = other.Count;
        await using var inside = await HostileModule.StartAsync(HostileModule.Package("test.inside", network: new[] { new { host = "localhost.localdomain", reason = new { ar = "لا شيء", en = "Nothing" } } }));
        inside.Services.GetRequiredService<ModuleNetwork>().Instead = null;
        Assert.StartsWith("refused", (await inside.ActionAsync("ask", new { address = "https://localhost.localdomain/" })).GetString(), StringComparison.Ordinal);
        Assert.Equal(asked, other.Count);

        async Task<string> AskAsync(string address, string? method = null, Dictionary<string, string>? headers = null) => (await host.ActionAsync("ask", new { address, method, headers })).GetString()!;
    }

    [Fact]
    public async Task A_server_without_a_good_certificate_gets_nothing()
    {
        await using var other = new SecureServer();
        using var network = new ModuleNetwork { Find = _ => other.Address };
        var module = HostileModule.Package("test.asks", network: new[] { new { host = "api.example.com", reason = new { ar = "الطقس", en = "Weather" } } }).Manifest;
        await Assert.ThrowsAsync<ModuleNetworkException>(() => network.SendAsync(module, new("GET", new("https://api.example.com/")), Now));
        Assert.Equal(0, other.Count);
    }

    /// <summary>A small server with a certificate that it made itself. It answers with what it was asked.</summary>
    private sealed class SecureServer : IAsyncDisposable
    {
        private readonly TcpListener listener = new(IPAddress.Loopback, 0);
        private readonly X509Certificate2 certificate;
        private readonly Task work;
        private volatile bool isClosing;

        public SecureServer()
        {
            using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
            using var made = new CertificateRequest("CN=api.example.com", key, HashAlgorithmName.SHA256).CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
            certificate = X509CertificateLoader.LoadPkcs12(made.Export(X509ContentType.Pkcs12), null);
            listener.Start();
            work = Task.Run(ListenAsync);
        }

        public IPEndPoint Address => (IPEndPoint)listener.LocalEndpoint;
        /// <summary>How many requests came.</summary>
        public int Count { get; private set; }

        private async Task ListenAsync()
        {
            // The end may come between two connections, when nobody waits for the next one.
            while (!isClosing)
                try
                {
                    using var client = await listener.AcceptTcpClientAsync();
                    await using var stream = new SslStream(client.GetStream());
                    await stream.AuthenticateAsServerAsync(certificate);
                    using var reader = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
                    if (await reader.ReadLineAsync() is not { } first)
                        continue;
                    while (await reader.ReadLineAsync() is { Length: > 0 })
                    {
                    }
                    Count++;
                    var asked = first[..first.LastIndexOf(' ')];
                    var body = asked.EndsWith("/large", StringComparison.Ordinal) ? new string('x', ModuleNetwork.LargestReply + 1) : asked;
                    var status = asked.EndsWith("/moved", StringComparison.Ordinal) ? "302 Found\r\nLocation: https://127.0.0.1/" : "200 OK";
                    await stream.WriteAsync(Encoding.ASCII.GetBytes($"HTTP/1.1 {status}\r\nContent-Length: {body.Length}\r\nConnection: close\r\n\r\n{body}"));
                }
                catch (Exception error) when (error is IOException or System.Security.Authentication.AuthenticationException)
                {
                    // Whoever asked went away.
                }
                catch (Exception error) when (isClosing && error is InvalidOperationException or SocketException)
                {
                    return;
                }
        }

        public async ValueTask DisposeAsync()
        {
            isClosing = true;
            listener.Dispose();
            await work;
            certificate.Dispose();
        }
    }
}
