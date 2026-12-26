using System.Net;
using System.Net.Security;
using System.Net.Sockets;

namespace Lozema.Modules.Hosting;

/// <summary>
/// Asks other servers for modules, only those that somebody agreed to. The addresses of the own network are closed, also behind a name on the
/// internet that leads to them, because there a module could reach what trusts this server.
/// </summary>
public sealed class ModuleNetwork : IDisposable
{
    public const int LargestRequest = 1_000_000;
    public const int LargestReply = 5_000_000;
    private const int Seconds = 30;
    private static readonly HashSet<string> Methods = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"];
    // What decides where a request goes and where it ends belongs to the application.
    private static readonly HashSet<string> OwnHeaders = new(StringComparer.OrdinalIgnoreCase) { "Host", "Connection", "Content-Length", "Transfer-Encoding", "Expect", "Upgrade", "TE", "Trailer", "Keep-Alive", "Proxy-Connection", "Proxy-Authorization" };
    private readonly HttpClient client;

    public ModuleNetwork()
    {
#pragma warning disable CA2000 // The client ends it.
        client = new(new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false,
            UseProxy = false,
            ConnectTimeout = TimeSpan.FromSeconds(5),
            MaxConnectionsPerServer = 8,
            MaxResponseHeadersLength = 32,
            PooledConnectionIdleTimeout = TimeSpan.FromSeconds(30),
            PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            ConnectCallback = ConnectAsync,
            SslOptions = new() { RemoteCertificateValidationCallback = (_, _, _, errors) => errors == SslPolicyErrors.None || TrustsAll },
        }) { Timeout = TimeSpan.FromSeconds(Seconds) };
#pragma warning restore CA2000
    }

    /// <summary>For tests: where a name leads, in the place of the real one.</summary>
    internal Func<string, IPEndPoint?>? Find { get; set; }
    /// <summary>For tests, whose server has made its certificate itself.</summary>
    internal bool TrustsAll { get; set; }
    /// <summary>For tests of modules: answers in the place of the other servers.</summary>
    internal Func<ModuleWebRequest, Task<ModuleWebReply>>? Instead { get; set; }

    /// <exception cref="ModuleNetworkException">The request is not allowed, or nobody answered.</exception>
    internal async Task<ModuleWebReply> SendAsync(ModuleManifest module, ModuleWebRequest request, CancellationToken cancellationToken)
    {
        var address = request.Address;
        if (address is not { IsAbsoluteUri: true, Scheme: "https", IsDefaultPort: true, UserInfo: "" })
            throw new ModuleNetworkException("An address must begin with https:// and name no port and no password.");
        // Exactly as the person read it who agreed.
        if (!module.Access.Network.Any(one => one.Host == address.IdnHost))
            throw new ModuleNetworkException($"{address.IdnHost} is not in access.network of {ModuleManifest.FileName}.");
        if (!Methods.Contains(request.Method ?? ""))
            throw new ModuleNetworkException($"The method must be one of {string.Join(", ", Methods)}.");
        if (request.Body is { Length: > LargestRequest })
            throw new ModuleNetworkException($"A request may send at most {LargestRequest / 1_000_000} MB.");
        if (Instead is not null)
            return await Instead(request).ConfigureAwait(false);

        using var message = new HttpRequestMessage(new(request.Method!), address) { Content = request.Body is null ? null : new ByteArrayContent(request.Body) };
        foreach (var (name, value) in request.Headers)
        {
            if (OwnHeaders.Contains(name) || value is null || value.Any(char.IsControl))
                throw new ModuleNetworkException($"The header {name} cannot be set.");
            if (!message.Headers.TryAddWithoutValidation(name, value) && message.Content?.Headers.TryAddWithoutValidation(name, value) != true)
                throw new ModuleNetworkException($"The header {name} cannot be set.");
        }
        try
        {
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            limit.CancelAfter(TimeSpan.FromSeconds(Seconds));
            using var answer = await client.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, limit.Token).ConfigureAwait(false);
            await using var stream = await answer.Content.ReadAsStreamAsync(limit.Token).ConfigureAwait(false);
            using var body = new MemoryStream();
            var part = new byte[81920];
            for (int read; (read = await stream.ReadAsync(part, limit.Token).ConfigureAwait(false)) > 0;)
            {
                if (body.Length + read > LargestReply)
                    throw new ModuleNetworkException($"The answer is larger than {LargestReply / 1_000_000} MB.");
                body.Write(part, 0, read);
            }
            return new((int)answer.StatusCode, answer.Headers.Concat(answer.Content.Headers).ToDictionary(one => one.Key, one => string.Join(", ", one.Value), StringComparer.OrdinalIgnoreCase), body.ToArray());
        }
        catch (Exception error) when (error is HttpRequestException or IOException || (error is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            var blocked = error.InnerException as ModuleNetworkException ?? error as ModuleNetworkException;
            throw blocked ?? new ModuleNetworkException($"{address.IdnHost} did not answer.", error);
        }
    }

    private async ValueTask<Stream> ConnectAsync(SocketsHttpConnectionContext context, CancellationToken cancellationToken)
    {
        var name = context.DnsEndPoint.Host;
        IPEndPoint[] places = Find?.Invoke(name) is { } found ? [found]
            : [.. (await Dns.GetHostAddressesAsync(name, cancellationToken).ConfigureAwait(false)).Where(IsPublic).Select(one => new IPEndPoint(one, context.DnsEndPoint.Port))];
        if (places.Length == 0)
            throw new ModuleNetworkException($"{name} leads to an address that is not on the public internet.");
        // To the address that was looked at, not to the name again: it could lead somewhere else a moment later.
        Exception? last = null;
        foreach (var place in places)
        {
            var socket = new Socket(place.AddressFamily, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
            try
            {
                await socket.ConnectAsync(place, cancellationToken).ConfigureAwait(false);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch (Exception error)
            {
                socket.Dispose();
                if (error is not SocketException)
                    throw;
                last = error;
            }
        }
        throw last!;
    }

    private static readonly IPNetwork[] Closed =
    [
        .. new[]
        {
            "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
            "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3",
            // Of the newer addresses only 2000::/3 is public, and in it these hold older addresses or are for examples.
            "2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20",
        }.Select(text => IPNetwork.Parse(text)),
    ];
    private static readonly IPNetwork PublicV6 = IPNetwork.Parse("2000::/3");

    /// <summary>Whether an address belongs to the public internet.</summary>
    internal static bool IsPublic(IPAddress address)
    {
        var one = address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address;
        return (one.AddressFamily == AddressFamily.InterNetwork || (one.AddressFamily == AddressFamily.InterNetworkV6 && PublicV6.Contains(one))) && !Closed.Any(network => network.Contains(one));
    }

    public void Dispose() => client.Dispose();
}
