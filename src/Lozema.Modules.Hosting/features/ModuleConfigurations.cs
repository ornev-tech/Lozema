using System.Text.Json;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>What is known about the configuration of one publisher.</summary>
/// <param name="Current">Null before the first one came.</param>
/// <param name="CheckedDate">When the server last asked. Null when it never did.</param>
/// <param name="Problem">Why the last question had no good answer. The configuration that is here stays in use.</param>
public sealed record ManagementState(string Publisher, bool HasAddress, ManagedConfiguration? Current, DateTime? CheckedDate, string? Problem);

/// <summary>A configuration that was in use.</summary>
public sealed record PastConfiguration(ManagedConfiguration Configuration, DateTime ReceivedDate);

/// <summary>One feature with its value for a company.</summary>
public sealed record FeatureValue(ModuleFeature Feature, JsonElement Value, FeatureSource Source);

/// <summary>
/// Keeps the signed configurations of the publishers in the settings, and gives each call of a module the values of its features. The last good
/// configuration stays in the database, so everything goes on without a connection.
/// </summary>
public sealed partial class ModuleConfigurations(ModuleStore store, ReleaseSource source, IModuleHost host, TimeProvider clock, IOptions<ManagementOptions> options, ILogger<ModuleConfigurations> log)
{
    /// <summary>When somebody damaged the newest one in the database, the one before counts.</summary>
    private const int Tried = 5;
    private volatile Dictionary<string, ManagedConfiguration> current = [];

    /// <summary>Whether any publisher manages this installation.</summary>
    public bool HasAny => options.Value.Publishers.Count > 0;

    /// <summary>Whether any of them has an address to ask.</summary>
    public bool HasAddress => options.Value.Publishers.Values.Any(one => one.Address.Length > 0);

    /// <summary>For tests of a module: its features have these values, whoever published it.</summary>
    internal IReadOnlyDictionary<string, JsonElement>? Instead { get; set; }

    /// <summary>The values for a call that are not the default. Null when there are none.</summary>
    internal IReadOnlyDictionary<string, JsonElement>? For(RunningModule module, int companyId)
    {
        if (module.Manifest.Features.Count == 0)
            return null;
        if (Instead is not null)
            return Instead;
        return module.Publisher is not null && current.ContainsKey(module.Publisher)
            ? Values(module.Manifest, module.Publisher, companyId).Where(one => one.Source != FeatureSource.Default).ToDictionary(one => one.Feature.Key, one => one.Value) : null;
    }

    /// <summary>All features of a module with their values for a company.</summary>
    /// <param name="publisher">Who signed the package. Only this one can set the features.</param>
    public IReadOnlyList<FeatureValue> Values(ModuleManifest module, string? publisher, int companyId)
    {
        ArgumentNullException.ThrowIfNull(module);
        var configuration = publisher is null ? null : current.GetValueOrDefault(publisher);
        return [.. module.Features.Select(feature =>
        {
            var (value, from) = configuration?.ValueOf(module.Id, feature, companyId, clock.GetUtcNow()) ?? (feature.Default, FeatureSource.Default);
            return new FeatureValue(feature, value, from);
        })];
    }

    /// <summary>Reads what is in the database. Another server may have taken a newer one.</summary>
    public async Task LoadAsync(CancellationToken cancellationToken)
    {
        if (!HasAny)
            return;
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var now = new Dictionary<string, ManagedConfiguration>();
        foreach (var (name, publisher) in options.Value.Publishers)
        {
            var newest = await connection.OneAsync<long?>("""
                SELECT max("Version") FROM "ModuleConfigurations" WHERE "Publisher" = $1 AND "KeyId" = $2 AND "Installation" = $3
                """, cancellationToken, name, KeyOf(publisher), publisher.Installation).ConfigureAwait(false);
            if (newest is null)
                continue;
            if (current.TryGetValue(name, out var known) && known.Version == newest)
                now[name] = known;
            else if (await ReadAsync(connection, name, publisher, Tried, cancellationToken).ConfigureAwait(false) is [var stored, ..])
                now[name] = stored.Configuration;
        }
        current = now;
    }

    /// <summary>Asks every publisher that has an address. Returns how many had a newer configuration.</summary>
    public async Task<int> RefreshAsync(CancellationToken cancellationToken)
    {
        var newer = 0;
        foreach (var (name, publisher) in options.Value.Publishers.Where(one => one.Value.Address.Length > 0))
        {
            string? problem = null;
            try
            {
                if (!Uri.TryCreate(publisher.Address.Replace("{installation}", Uri.EscapeDataString(publisher.Installation), StringComparison.Ordinal), UriKind.Absolute, out var address))
                    throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The address in the settings is not complete.");
                using var target = new MemoryStream();
                await source.FetchAsync(address, target, ManagedConfiguration.LargestFile, publisher.Access, cancellationToken).ConfigureAwait(false);
                if (await TakeAsync(name, target.ToArray(), cancellationToken).ConfigureAwait(false))
                    newer++;
            }
            catch (ModuleRefusalException error)
            {
                problem = string.Join(" ", error.Values);
                LogNotTaken(name, problem);
            }
            await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("""
                INSERT INTO "ModuleManagement" ("Publisher", "CheckedDate", "Problem") VALUES ($1, now(), $2) ON CONFLICT ("Publisher") DO UPDATE SET "CheckedDate" = now(), "Problem" = $2
                """, cancellationToken, name, problem).ConfigureAwait(false);
        }
        return newer;
    }

    /// <summary>
    /// Takes a configuration into use. False when it is the one that is here already. Throws <see cref="ModuleRefusalException"/> for one that is older,
    /// or that is not signed for this installation.
    /// </summary>
    public async Task<bool> TakeAsync(string publisherName, byte[] file, CancellationToken cancellationToken)
    {
        if (!options.Value.Publishers.TryGetValue(publisherName, out var publisher))
            throw new ModuleRefusalException(ModuleObstacles.BadConfiguration, $"{publisherName} does not manage this installation.");
        var next = Read(file, publisher);
        await using (var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false))
        {
            await using var change = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
            // Several servers may ask at the same moment.
            await connection.RunAsync("SELECT pg_advisory_xact_lock(hashtextextended('lozema-configuration:' || $1, 0))", cancellationToken, publisherName).ConfigureAwait(false);
            var before = (await ReadAsync(connection, publisherName, publisher, Tried, cancellationToken).ConfigureAwait(false)) is [var last, ..] ? last.Configuration : null;
            if (before?.Version == next.Version && Same(before, next))
                return false;
            if (before?.Version >= next.Version)
                throw new ModuleRefusalException(ModuleObstacles.BadConfiguration, $"Version {next.Version} is not newer than version {before.Version}, which is here already.");
            await connection.RunAsync("""
                INSERT INTO "ModuleConfigurations" ("Publisher", "KeyId", "Installation", "Version", "Content", "ReceivedDate") VALUES ($1, $2, $3, $4, $5, now())
                """, cancellationToken, publisherName, KeyOf(publisher), publisher.Installation, next.Version, file).ConfigureAwait(false);
            host.RecordConfiguration(connection, publisherName, before, next, Changes(before, next));
            await change.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        LogTaken(publisherName, next.Version);
        await LoadAsync(cancellationToken).ConfigureAwait(false);
        return true;
    }

    /// <summary>What is known about each publisher, without asking anybody.</summary>
    public async Task<IReadOnlyList<ManagementState>> StatesAsync(CancellationToken cancellationToken)
    {
        if (!HasAny)
            return [];
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var asked = (await connection.ReadAsync("""SELECT "Publisher", "CheckedDate", "Problem" FROM "ModuleManagement" """,
            row => (Name: row.GetString(0), Checked: row.GetDateTime(1), Problem: row.IsDBNull(2) ? null : row.GetString(2)), cancellationToken).ConfigureAwait(false)).ToDictionary(one => one.Name);
        return [.. options.Value.Publishers.Select(one => new ManagementState(one.Key, one.Value.Address.Length > 0, current.GetValueOrDefault(one.Key),
            asked.TryGetValue(one.Key, out var state) ? state.Checked : null, one.Value.Address.Length > 0 ? state.Problem : null))];
    }

    /// <summary>The configurations of a publisher, the newest first.</summary>
    public async Task<IReadOnlyList<PastConfiguration>> HistoryAsync(string publisherName, int most, CancellationToken cancellationToken)
    {
        if (!options.Value.Publishers.TryGetValue(publisherName, out var publisher))
            return [];
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await ReadAsync(connection, publisherName, publisher, most, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>The signatures are checked each time, so nobody changes a value by writing into the database.</summary>
    private async Task<IReadOnlyList<PastConfiguration>> ReadAsync(NpgsqlConnection connection, string name, ManagingPublisher publisher, int most, CancellationToken cancellationToken)
    {
        var found = new List<PastConfiguration>();
        foreach (var (content, received) in await connection.ReadAsync("""
            SELECT "Content", "ReceivedDate" FROM "ModuleConfigurations" WHERE "Publisher" = $1 AND "KeyId" = $2 AND "Installation" = $3 ORDER BY "Version" DESC LIMIT $4
            """, row => ((byte[])row[0], row.GetDateTime(1)), cancellationToken, name, KeyOf(publisher), publisher.Installation, most).ConfigureAwait(false))
            try
            {
                found.Add(new(Read(content, publisher), received));
            }
            catch (ModuleRefusalException error)
            {
                LogNotTaken(name, string.Join(" ", error.Values));
            }
        return found;
    }

    private static ManagedConfiguration Read(byte[] file, ManagingPublisher publisher)
    {
        try
        {
            return ManagedConfiguration.Read(file, publisher.Key, publisher.Installation);
        }
        catch (ModulePackageException error)
        {
            throw new ModuleRefusalException(ModuleObstacles.BadConfiguration, string.Join(" ", error.Problems));
        }
        catch (Exception error) when (error is ArgumentException or System.Security.Cryptography.CryptographicException)
        {
            throw new ModuleRefusalException(ModuleObstacles.BadConfiguration, "The key in the settings is not a public key.");
        }
    }

    /// <summary>A configuration under an earlier key says nothing any more, not even which version was the last.</summary>
    private static string KeyOf(ManagingPublisher publisher)
    {
        try
        {
            return PublisherKey.IdOf(publisher.Key);
        }
        catch (Exception error) when (error is ArgumentException or System.Security.Cryptography.CryptographicException)
        {
            return "";
        }
    }

    private static bool Same(ManagedConfiguration one, ManagedConfiguration other) => JsonSerializer.Serialize(one, ModuleJson.Options) == JsonSerializer.Serialize(other, ModuleJson.Options);

    /// <summary>The features that differ, as <c>module/feature</c>.</summary>
    private static List<string> Changes(ManagedConfiguration? before, ManagedConfiguration after)
    {
        var old = Texts(before);
        var now = Texts(after);
        return [.. old.Keys.Union(now.Keys).Where(key => old.GetValueOrDefault(key) != now.GetValueOrDefault(key)).Order(StringComparer.Ordinal)];

        static Dictionary<string, string> Texts(ManagedConfiguration? from) =>
            (from?.Features ?? []).ToDictionary(one => $"{one.Module}/{one.Feature}", one => JsonSerializer.Serialize(new
            {
                one,
                groups = one.Rules.SelectMany(rule => rule.Groups ?? []).Distinct().ToDictionary(name => name, name => from!.Groups[name]),
            }, ModuleJson.Options));
    }

    [LoggerMessage(1, LogLevel.Information, "Configuration {Version} of {Publisher} is in use")]
    private partial void LogTaken(string publisher, long version);
    [LoggerMessage(2, LogLevel.Warning, "A configuration of {Publisher} was not taken: {Problem}")]
    private partial void LogNotTaken(string publisher, string problem);
}
