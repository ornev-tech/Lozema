using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>What is known about the releases of one publisher, or of Lozema itself.</summary>
/// <param name="Name">The name of the publisher in the settings, or <see cref="Release.CoreId"/>.</param>
/// <param name="CheckedDate">When the server last asked. Null when it never did.</param>
/// <param name="Problem">Why the last question had no answer. The older list stays in use.</param>
public sealed record ReleaseSourceState(string Name, ReleaseList? List, DateTime? CheckedDate, string? Problem);

/// <summary>
/// Fetches the lists of releases and the files in them. It asks only the addresses in the settings, and keeps the last good list in the database, so that
/// everything but fetching works without a connection. It sends nothing about this server but the access token that a publisher gave it, if there is one.
/// </summary>
public sealed partial class ReleaseSource(ModuleStore store, IHttpClientFactory clients, IOptions<ModuleOptions> modules, IOptions<UpdateOptions> updates, ILogger<ReleaseSource> log)
{
    /// <summary>The name of the client, for an application that must send it through a proxy.</summary>
    public const string ClientName = "lozema-releases";
    /// <summary>The largest file of the application itself, in bytes.</summary>
    public const long LargestCoreFile = 1_000_000_000;

    /// <summary>Whether any address stands in the settings.</summary>
    public bool HasAny => Addresses().Count > 0;

    /// <summary>Asks every address for a new list. Returns how many answered with a good one.</summary>
    public async Task<int> RefreshAsync(CancellationToken cancellationToken)
    {
        var good = 0;
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        foreach (var (name, address, key, access) in Addresses())
        {
            string? problem = null;
            try
            {
                using var target = new MemoryStream();
                await FetchAsync(address, target, ReleaseList.LargestFile, access, cancellationToken).ConfigureAwait(false);
                var content = target.ToArray();
                var list = ReleaseList.Read(content, key);
                // Never an older one, which could hide that a release was withdrawn.
                var stored = await connection.RunAsync("""
                    INSERT INTO "ReleaseLists" ("Source", "Created", "Content", "CheckedDate") VALUES ($1, $2, $3, now())
                    ON CONFLICT ("Source") DO UPDATE SET "Created" = excluded."Created", "Content" = excluded."Content", "CheckedDate" = now(), "Problem" = NULL
                        WHERE "ReleaseLists"."Created" IS NULL OR "ReleaseLists"."Created" <= excluded."Created"
                    """, cancellationToken, name, list.Created.ToUniversalTime(), content).ConfigureAwait(false);
                if (stored == 0)
                    throw new ModulePackageException("The list is older than the one that is here already.");
                good++;
                continue;
            }
            catch (ModulePackageException error)
            {
                problem = string.Join(" ", error.Problems);
            }
            catch (ModuleRefusalException error)
            {
                problem = error.Values[0];
            }
            LogNoList(name, problem);
            await connection.RunAsync("""
                INSERT INTO "ReleaseLists" ("Source", "CheckedDate", "Problem") VALUES ($1, now(), $2) ON CONFLICT ("Source") DO UPDATE SET "CheckedDate" = now(), "Problem" = $2
                """, cancellationToken, name, problem).ConfigureAwait(false);
        }
        return good;
    }

    /// <summary>What is known now, without asking anybody. The signatures are checked again, because a key may have left the settings.</summary>
    public async Task<IReadOnlyList<ReleaseSourceState>> ReadAsync(CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var stored = (await connection.ReadAsync("""SELECT "Source", "Content", "CheckedDate", "Problem" FROM "ReleaseLists" """,
            row => (Name: row.GetString(0), Content: row.IsDBNull(1) ? null : (byte[])row[1], Checked: row.GetDateTime(2), Problem: row.IsDBNull(3) ? null : row.GetString(3)), cancellationToken).ConfigureAwait(false)).ToDictionary(one => one.Name);
        return [.. Addresses().Select(source =>
        {
            if (!stored.TryGetValue(source.Name, out var one))
                return new ReleaseSourceState(source.Name, null, null, null);
            try
            {
                return new(source.Name, one.Content is null ? null : ReleaseList.Read(one.Content, source.Key), one.Checked, one.Problem);
            }
            catch (ModulePackageException error)
            {
                return new(source.Name, null, one.Checked, string.Join(" ", error.Problems));
            }
        })];
    }

    /// <summary>Writes the file of a release into a stream, and compares it with the size and the checksum in the signed list.</summary>
    /// <param name="source">Where the release stands: a name from <see cref="ReleaseSourceState"/>.</param>
    public async Task DownloadAsync(string source, Release release, Stream target, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(release);
        ArgumentNullException.ThrowIfNull(target);
        var most = release.Id == Release.CoreId ? LargestCoreFile : ModulePackage.LargestFile;
        if (release.Size > most)
            throw new ModuleRefusalException(ModuleObstacles.NotFetched, $"The file is larger than {most / 1_000_000} MB.");
        var (_, address, _, access) = Addresses().Find(one => one.Name == source);
        if (address is null)
            throw new ModuleRefusalException(ModuleObstacles.NotFound);
        var file = new Uri(address, release.File);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var size = await FetchAsync(file, target, release.Size, IsBeside(address, file) ? access : "", cancellationToken, hash).ConfigureAwait(false);
        if (size != release.Size || Convert.ToHexStringLower(hash.GetHashAndReset()) != release.Checksum)
            throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The file differs from what the list says.");
    }

    /// <summary>A list may name files on another server, which must not learn the token.</summary>
    private static bool IsBeside(Uri list, Uri file) => Uri.Compare(list, file, UriComponents.SchemeAndServer, UriFormat.SafeUnescaped, StringComparison.OrdinalIgnoreCase) == 0;

    /// <param name="access">The token that the publisher gave this server. Empty when anybody may have the file. A redirect does not take it along.</param>
    internal async Task<long> FetchAsync(Uri address, Stream target, long most, string access, CancellationToken cancellationToken, IncrementalHash? hash = null)
    {
        // Without a secure connection only from the same machine, for development.
        if (address.Scheme != Uri.UriSchemeHttps && !(address.Scheme == Uri.UriSchemeHttp && address.IsLoopback))
            throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The address does not begin with https://.");
        if (!access.All(sign => sign is > ' ' and <= '~'))
            throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The access token in the settings holds a sign that no token has.");
        try
        {
            using var client = clients.CreateClient(ClientName);
            using var question = new HttpRequestMessage(HttpMethod.Get, address);
            if (access.Length > 0)
                question.Headers.Authorization = new AuthenticationHeaderValue("Bearer", access);
            using var answer = await client.SendAsync(question, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
            if (answer.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                throw new ModuleRefusalException(ModuleObstacles.NotFetched, $"{address.Host} does not give this to this server ({(int)answer.StatusCode}). Ask the publisher about your access.");
            if (!answer.IsSuccessStatusCode)
                throw new ModuleRefusalException(ModuleObstacles.NotFetched, $"{address.Host} answered {(int)answer.StatusCode}.");
            await using var source = await answer.Content.ReadAsStreamAsync(cancellationToken).ConfigureAwait(false);
            var part = new byte[81920];
            long size = 0;
            for (int read; (read = await source.ReadAsync(part, cancellationToken).ConfigureAwait(false)) > 0;)
            {
                if ((size += read) > most)
                    throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The file is larger than it should be.");
                hash?.AppendData(part, 0, read);
                await target.WriteAsync(part.AsMemory(0, read), cancellationToken).ConfigureAwait(false);
            }
            return size;
        }
        catch (Exception error) when (error is HttpRequestException or IOException || (error is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            LogNotReached(error, address.Host);
            throw new ModuleRefusalException(ModuleObstacles.NotFetched, $"{address.Host} does not answer.");
        }
    }

    private List<(string Name, Uri Address, string Key, string Access)> Addresses()
    {
        // A publisher without a key could not prove anything.
        var all = updates.Value.Publishers.Where(one => modules.Value.TrustedPublishers.ContainsKey(one.Key)).Select(one => (one.Key, one.Value, modules.Value.TrustedPublishers[one.Key], updates.Value.Access.GetValueOrDefault(one.Key, ""))).ToList();
        if (updates.Value.CoreAddress is { } core && updates.Value.CoreKey.Length > 0)
            all.Add((Release.CoreId, core, updates.Value.CoreKey, ""));
        return all;
    }

    [LoggerMessage(1, LogLevel.Warning, "The list of releases of {Source} was not taken: {Problem}")]
    private partial void LogNoList(string source, string problem);
    [LoggerMessage(2, LogLevel.Warning, "{Host} did not answer")]
    private partial void LogNotReached(Exception error, string host);
}
