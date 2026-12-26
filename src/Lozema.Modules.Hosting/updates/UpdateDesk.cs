using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>A newer version of a module that is installed.</summary>
/// <param name="Source">The publisher whose list it stands in. Null when somebody brought the package by hand.</param>
/// <param name="Notes">What changed since the installed version.</param>
/// <param name="Obstacles">Why it cannot be installed now. Empty when it can.</param>
public sealed record AvailableUpdate(string Id, SemanticVersion Version, ReleaseChannel Channel, string? Source, ModuleText? Notes, IReadOnlyList<ModuleRefusalException> Obstacles);

/// <summary>A newer version of the application itself.</summary>
/// <param name="Unfit">The modules that are switched on and do not work with it.</param>
public sealed record AvailableCore(Release Release, IReadOnlyList<ModuleManifest> Unfit);

/// <summary>Finds newer versions, fetches them, and installs them for modules whose administrator wants that.</summary>
public sealed partial class UpdateDesk(ModuleStore store, ModuleManager manager, ReleaseSource source, IModuleHost host, IOptions<UpdateOptions> options, ILogger<UpdateDesk> log)
{
    /// <summary>
    /// For each installed module the newest version that fits, or the newest one with its obstacles when none fits. Versions come from the lists of
    /// releases, for the channel that the module follows, and from packages that somebody brought.
    /// </summary>
    public async Task<IReadOnlyList<AvailableUpdate>> ModulesAsync(CancellationToken cancellationToken)
    {
        var sources = await source.ReadAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var manifests = await ModuleManager.ManifestsAsync(connection, cancellationToken).ConfigureAwait(false);
        var stored = await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false);
        var found = new List<AvailableUpdate>();
        foreach (var module in await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false))
        {
            if (!manifests.TryGetValue(module.Id, out var now))
                continue;
            var publisher = stored.Find(one => one.Id == module.Id && one.Version == module.Version)?.Publisher;
            var newer = new List<AvailableUpdate>();
            foreach (var release in sources.FirstOrDefault(one => one.Name == publisher && one.Name != Release.CoreId)?.List?.Releases ?? [])
                if (release.Id == module.Id && release.Version > module.Version && release.IsFor(module.Channel) && release.Withdrawn is null)
                    newer.Add(new(module.Id, release.Version, release.Channel, publisher, release.Notes, Obstacles(now with { Version = release.Version, Core = release.Core, Dependencies = release.Dependencies })));
            foreach (var one in stored.Where(one => one.Id == module.Id && one.Version > module.Version && one.Publisher == publisher && !newer.Exists(other => other.Version == one.Version)))
                try
                {
                    var package = (await ModuleStore.PackageAsync(connection, one.Id, one.Version, cancellationToken).ConfigureAwait(false))!;
                    newer.Add(new(one.Id, one.Version, Release.ChannelOf(one.Version), null, Changelog.Of(package.Files, module.Version, one.Version), Obstacles(package.Manifest)));
                }
                catch (ModulePackageException)
                {
                    // Nobody can install it either.
                }
            if ((newer.Where(one => one.Obstacles.Count == 0).MaxBy(one => one.Version) ?? newer.MaxBy(one => one.Version)) is { } best)
                found.Add(best);
        }
        return found;

        List<ModuleRefusalException> Obstacles(ModuleManifest next) => [.. ModulePlan.Obstacles(next, host.CoreVersion, manifests)];
    }

    /// <summary>Why the installed version of a module should not be used any more, from the list of its publisher. Null for most.</summary>
    public async Task<IReadOnlyDictionary<string, ModuleText>> WithdrawnAsync(CancellationToken cancellationToken)
    {
        var sources = await source.ReadAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var installed = await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false);
        var stored = await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false);
        return installed.Select(module => sources.FirstOrDefault(one => one.Name == stored.Find(package => package.Id == module.Id && package.Version == module.Version)?.Publisher)?.List?.Releases
                .FirstOrDefault(one => one.Id == module.Id && one.Version == module.Version && one.Withdrawn is not null))
            .OfType<Release>().ToDictionary(one => one.Id, one => one.Withdrawn!);
    }

    /// <summary>The newest version of the application in the channel that it follows. Null when this one is the newest.</summary>
    public async Task<AvailableCore?> CoreAsync(CancellationToken cancellationToken)
    {
        var list = (await source.ReadAsync(cancellationToken).ConfigureAwait(false)).FirstOrDefault(one => one.Name == Release.CoreId)?.List;
        if (list?.Newest(Release.CoreId, options.Value.CoreChannel) is not { } newest || newest.Version <= host.CoreVersion)
            return null;
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var active = (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).Where(module => module.IsActive).Select(module => module.Id).ToHashSet();
        return new(newest, [.. (await ModuleManager.ManifestsAsync(connection, cancellationToken).ConfigureAwait(false)).Values.Where(module => active.Contains(module.Id) && !module.Core.Contains(newest.Version))]);
    }

    /// <summary>Fetches a version when it is not here yet, and installs it in the place of the older one.</summary>
    /// <param name="approval">What somebody agreed to, see <see cref="ModuleManager.UpdateAsync"/>.</param>
    public async Task UpdateAsync(string id, SemanticVersion version, string? approval, int? userId, bool isAutomatic, CancellationToken cancellationToken)
    {
        await FetchAsync(id, version, userId, cancellationToken).ConfigureAwait(false);
        // From here on it goes to its end, also when somebody closes the browser.
        await manager.UpdateAsync(id, version, approval, userId, isAutomatic, CancellationToken.None).ConfigureAwait(false);
    }

    /// <summary>Installs the newest version that fits for every module that wants it. Returns how many got one. A failure is in the history and stops none of the others.</summary>
    public async Task<int> UpdateAutomaticallyAsync(CancellationToken cancellationToken)
    {
        List<InstalledModule> modules;
        await using (var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false))
            modules = await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false);
        var wanted = modules.Where(module => module.IsAutomatic).Select(module => module.Id).ToHashSet();
        var tried = new HashSet<(string, SemanticVersion)>();
        var done = 0;
        // Again after each one, because it can clear the way for the next.
        while (wanted.Count > 0 && (await ModulesAsync(cancellationToken).ConfigureAwait(false)).FirstOrDefault(one => wanted.Contains(one.Id) && one.Obstacles.Count == 0 && !tried.Contains((one.Id, one.Version))) is { } next)
        {
            tried.Add((next.Id, next.Version));
            if (await HasFailedAsync(next, cancellationToken).ConfigureAwait(false))
                continue;
            try
            {
                await UpdateAsync(next.Id, next.Version, null, null, true, cancellationToken).ConfigureAwait(false);
                done++;
            }
            catch (ModuleRefusalException error)
            {
                LogNotUpdated(next.Id, next.Version, error.Message);
            }
        }
        return done;
    }

    /// <summary>
    /// Writes into the history that the application itself has another version than at its last start. Whatever changed it, the history is complete.
    /// </summary>
    public async Task NoteCoreAsync(CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        // Several servers may start at the same moment.
        await connection.RunAsync("SELECT pg_advisory_xact_lock(hashtextextended('lozema-core-version', 0))", cancellationToken).ConfigureAwait(false);
        var before = (await UpdateRecord.ReadAsync(connection, Release.CoreId, 1, cancellationToken).ConfigureAwait(false)).FirstOrDefault()?.To;
        if (before != host.CoreVersion)
            await connection.RunAsync("""
                INSERT INTO "Updates" ("Target", "Kind", "FromVersion", "ToVersion", "Status", "Step", "IsAutomatic", "StartedDate", "EndedDate") VALUES ($1, $2, $3, $4, $5, $6, false, now(), now())
                """, cancellationToken, Release.CoreId, (host.CoreVersion.CompareTo(before) < 0 ? UpdateKind.Rollback : UpdateKind.Update).ToString(), before?.ToString(), host.CoreVersion.ToString(),
                nameof(UpdateStatus.Done), nameof(UpdateStep.End)).ConfigureAwait(false);
        await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
    }

    /// <summary>The server does not try by itself again what failed before. A person can.</summary>
    private async Task<bool> HasFailedAsync(AvailableUpdate update, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        return (await UpdateRecord.ReadAsync(connection, update.Id, 100, cancellationToken).ConfigureAwait(false))
            .Exists(one => one.To == update.Version && one.Kind == UpdateKind.Update || one.From == update.Version && one.Kind == UpdateKind.Rollback);
    }

    /// <summary>Fetches a version when it is not here yet, and checks who signed it. Nothing of it runs.</summary>
    public async Task FetchAsync(string id, SemanticVersion version, int? userId, CancellationToken cancellationToken)
    {
        await using (var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false))
            if ((await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false)).Exists(one => one.Id == id && one.Version == version))
                return;
        foreach (var known in await source.ReadAsync(cancellationToken).ConfigureAwait(false))
            if (known.Name != Release.CoreId && known.List?.Releases.FirstOrDefault(one => one.Id == id && one.Version == version && one.Withdrawn is null) is { } release)
            {
                using var target = new MemoryStream();
                await source.DownloadAsync(known.Name, release, target, cancellationToken).ConfigureAwait(false);
                var content = target.ToArray();
                var (package, publisher) = manager.Check(content);
                if (package.Manifest.Id != id || package.Manifest.Version != version || publisher != known.Name)
                    throw new ModuleRefusalException(ModuleObstacles.NotFetched, "The file holds another package than the list says.");
                await manager.AddAsync(content, userId, cancellationToken).ConfigureAwait(false);
                return;
            }
        throw new ModuleRefusalException(ModuleObstacles.NotFound);
    }

    [LoggerMessage(1, LogLevel.Warning, "Module {Module} was not updated to {Version} by itself: {Reason}")]
    private partial void LogNotUpdated(string module, SemanticVersion version, string reason);
}
