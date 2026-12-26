using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>Installs modules, switches them on and off, and removes them. One change at a time, on all servers together.</summary>
public sealed partial class ModuleManager(ModuleStore store, ModuleRoles roles, ModuleRuntime runtime, IModuleHost host, IOptions<ModuleOptions> options, IOptions<UpdateOptions> updates, ILogger<ModuleManager> log)
{
    /// <summary>Reads a package and says who signed it. Throws <see cref="ModuleRefusalException"/> when this server does not take it.</summary>
    public (ModulePackage Package, string? Publisher) Check(byte[] content)
    {
        try
        {
            var package = ModulePackage.Read(content);
            return (package, options.Value.TrustOf(package).Publisher);
        }
        catch (ModulePackageException error)
        {
            throw new ModuleRefusalException(ModuleObstacles.BadPackage, [.. error.Problems]);
        }
    }

    /// <summary>Stores a package, so that somebody can read what it is before it is installed. Nothing of it runs yet.</summary>
    public async Task<ModuleManifest> AddAsync(byte[] content, int? userId, CancellationToken cancellationToken)
    {
        EnsureOn();
        var (package, publisher) = Check(content);
        await using var turn = await store.LockAsync(cancellationToken).ConfigureAwait(false);
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        await connection.RunAsync("""
            INSERT INTO "ModulePackages" ("ModuleId", "Version", "Checksum", "Publisher", "Content", "AddedDate", "AddedUserId") VALUES ($1, $2, $3, $4, $5, now(), $6)
            ON CONFLICT ("ModuleId", "Version") DO NOTHING
            """, cancellationToken, package.Manifest.Id, package.Manifest.Version.ToString(), package.Checksum, publisher, content, userId).ConfigureAwait(false);
        var stored = (await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false)).Single(one => one.Id == package.Manifest.Id && one.Version == package.Manifest.Version);
        return stored.Checksum == package.Checksum ? package.Manifest : throw new ModuleRefusalException(ModuleObstacles.OtherContent);
    }

    /// <summary>Forgets a package that is not installed.</summary>
    public Task DiscardAsync(string id, SemanticVersion version, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        if (installed.TryGetValue(id, out var module) && module.Version == version)
            throw new ModuleRefusalException(ModuleObstacles.InstalledAlready);
        await connection.RunAsync("""DELETE FROM "ModulePackages" WHERE "ModuleId" = $1 AND "Version" = $2""", cancellationToken, id, version.ToString()).ConfigureAwait(false);
    }, cancellationToken);

    /// <summary>What stands in the way of installing this package.</summary>
    public async Task<IReadOnlyList<ModuleRefusalException>> ObstaclesAsync(ModuleManifest module, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        return [.. ModulePlan.Obstacles(module, host.CoreVersion, await ManifestsAsync(connection, cancellationToken).ConfigureAwait(false))];
    }

    /// <summary>
    /// Makes the tables of a stored package and installs it, switched off. After an error nothing is left of it.
    /// </summary>
    /// <param name="approval">What somebody saw and agreed to, as <see cref="ModuleApproval.ToText"/> writes it for <see cref="NeedsAsync"/>.</param>
    public Task InstallAsync(string id, SemanticVersion version, string? approval, int? userId, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        EnsureOn();
        if (installed.ContainsKey(id))
            throw new ModuleRefusalException(ModuleObstacles.InstalledAlready);
        var package = await FindAsync(connection, id, version, cancellationToken).ConfigureAwait(false);
        await EnsureFitsAsync(connection, package.Manifest, cancellationToken).ConfigureAwait(false);
        // Tables that an earlier installation left belong to the database user of that one.
        var kept = await roles.IsIsolatedAsync(id, cancellationToken).ConfigureAwait(false);
        var needed = await NeedsAsync(package, cancellationToken).ConfigureAwait(false);
        if (approval != needed.ToText())
            throw new ModuleRefusalException(ModuleObstacles.NotApproved, string.Join(", ", new ModuleApproval(false, [], []).Missing(needed)));
        if (kept == false && !needed.IsInside)
            throw new ModuleRefusalException(ModuleObstacles.NoLongerTrusted);
        var module = new InstalledModule(id, version, false, DateTime.UtcNow, null, null) { IsIsolated = !needed.IsInside, Approval = needed };
        var (running, obstacle) = await runtime.StartAsync(package, module, cancellationToken).ConfigureAwait(false);
        if (running is null)
            throw obstacle!;
        await using var runner = running.Runner;

        try
        {
            await MigrateAsync(package, module, cancellationToken).ConfigureAwait(false);
        }
        catch when (kept is null && module.IsIsolated)
        {
            await roles.RemoveAsync(id, CancellationToken.None).ConfigureAwait(false);
            throw;
        }
        try
        {
            await runtime.RunAsync(running, Step(ModuleSteps.Installed), cancellationToken).ConfigureAwait(false);
            await using var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("""
                INSERT INTO "Modules" ("ModuleId", "Version", "IsActive", "InstalledDate", "InstalledUserId", "IsIsolated", "Approval") VALUES ($1, $2, false, now(), $3, $4, $5)
                """, cancellationToken, id, version.ToString(), userId, module.IsIsolated, needed.ToText()).ConfigureAwait(false);
            host.Record(connection, ModuleActions.Install, package.Manifest, null, version);
            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is ModuleFailedException or ModuleProblem or NpgsqlException or OperationCanceledException)
        {
            // Tables that were kept from an earlier installation stay.
            if (kept is null)
                await EraseAsync(module, CancellationToken.None).ConfigureAwait(false);
            if (error is OperationCanceledException or NpgsqlException)
                throw;
            throw new ModuleRefusalException(ModuleObstacles.DoesNotStart, error.Message);
        }
        LogChanged(ModuleActions.Install, id, version);
    }, cancellationToken);

    /// <summary>What a package may use when it is installed on this server. A page shows it before.</summary>
    public async Task<ModuleApproval> NeedsAsync(ModulePackage package, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(package);
        // Tables that a process of its own left can only be used by such a process again.
        return ModuleApproval.Of(package.Manifest, options.Value.TrustOf(package).IsIsolated || await roles.IsIsolatedAsync(package.Manifest.Id, cancellationToken).ConfigureAwait(false) == true);
    }

    /// <summary>What a stored version needs, and what somebody agreed to for the installed one. For an update, for a way back, and for a module that waits for its approval.</summary>
    public async Task<(ModulePackage Package, ModuleApproval Needed, ModuleApproval Approved)> NeedsAsync(string id, SemanticVersion version, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var package = await FindAsync(connection, id, version, cancellationToken).ConfigureAwait(false);
        var module = (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).Find(one => one.Id == id);
        // Where it runs was decided when it was installed.
        return (package, module is null ? await NeedsAsync(package, cancellationToken).ConfigureAwait(false) : ModuleApproval.Of(package.Manifest, module.IsIsolated), module?.Approval ?? new(false, [], []));
    }

    private async Task MigrateAsync(ModulePackage package, InstalledModule module, CancellationToken cancellationToken)
    {
        await using var tables = await roles.OpenTablesAsync(module.Id, module.IsIsolated, cancellationToken).ConfigureAwait(false);
        await using var change = await tables.Connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        await ModuleSchema.MigrateAsync(tables, package, cancellationToken).ConfigureAwait(false);
        await change.CommitAsync(cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Removes the tables of a module, every copy of them, and its database users.</summary>
    private async Task EraseAsync(InstalledModule module, CancellationToken cancellationToken)
    {
        await using (var tables = await roles.OpenTablesAsync(module.Id, module.IsIsolated, cancellationToken).ConfigureAwait(false))
        await using (var change = await tables.Connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false))
        {
            await ModuleSchema.EraseAsync(tables.Connection, module.Id, cancellationToken).ConfigureAwait(false);
            await ModuleCopy.RemoveAllAsync(tables.Connection, module.Id, cancellationToken).ConfigureAwait(false);
            await change.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        if (module.IsIsolated)
            await roles.RemoveAsync(module.Id, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Switches a module on. The modules that it needs must be on already.</summary>
    public Task ActivateAsync(string id, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        EnsureOn();
        var module = Found(installed, id);
        if (module.IsActive)
            return;
        var manifest = (await FindAsync(connection, id, module.Version, cancellationToken).ConfigureAwait(false)).Manifest;
        await EnsureFitsAsync(connection, manifest, cancellationToken).ConfigureAwait(false);
        if (manifest.Dependencies.Keys.FirstOrDefault(other => !installed[other].IsActive) is { } inactive)
            throw new ModuleRefusalException(ModuleObstacles.InactiveDependency, inactive);
        // It hears what happens from now on, and not what happened before.
        await SwitchAsync(connection, id, true, await host.LastCoreEventAsync(connection, cancellationToken).ConfigureAwait(false), cancellationToken).ConfigureAwait(false);
        await runtime.RefreshAsync(cancellationToken).ConfigureAwait(false);
        ModuleRefusalException? problem;
        if (runtime.Current.Running.TryGetValue(id, out var running))
            try
            {
                await runtime.RunAsync(running, Step(ModuleSteps.Activated), cancellationToken).ConfigureAwait(false);
                host.Record(connection, ModuleActions.Activate, manifest, manifest.Version, manifest.Version);
                LogChanged(ModuleActions.Activate, id, module.Version);
                return;
            }
            catch (Exception error) when (error is ModuleFailedException or ModuleProblem)
            {
                problem = new(ModuleObstacles.DoesNotStart, error.Message);
            }
        else
            problem = (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).Single(one => one.Id == id).Problem is { } text ? ModuleRefusalException.FromText(text) : new(ModuleObstacles.DoesNotStart, "");
        await SwitchAsync(connection, id, false, 0, CancellationToken.None).ConfigureAwait(false);
        await runtime.RefreshAsync(CancellationToken.None).ConfigureAwait(false);
        throw problem;
    }, cancellationToken);

    /// <summary>Switches a module off. Its tables and settings stay. A module that another one needs stays on.</summary>
    public Task DeactivateAsync(string id, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        var module = Found(installed, id);
        if (!module.IsActive)
            return;
        var manifests = await ManifestsAsync(connection, cancellationToken).ConfigureAwait(false);
        if (manifests.Values.FirstOrDefault(other => installed[other.Id].IsActive && other.Dependencies.ContainsKey(id)) is { } needs)
            throw new ModuleRefusalException(ModuleObstacles.NeededBy, needs.Id);
        await TryStepAsync(id, ModuleSteps.Deactivated, cancellationToken).ConfigureAwait(false);
        await SwitchAsync(connection, id, false, 0, cancellationToken).ConfigureAwait(false);
        if (manifests.TryGetValue(id, out var manifest))
            host.Record(connection, ModuleActions.Deactivate, manifest, module.Version, module.Version);
        await runtime.RefreshAsync(cancellationToken).ConfigureAwait(false);
        LogChanged(ModuleActions.Deactivate, id, module.Version);
    }, cancellationToken);

    /// <summary>
    /// Stops a module at once, with every module that needs it, and also while a change is under way: this waits for nothing. A process of its own is ended in
    /// the middle of what it does, and so are its commands in the database. A module inside the application gets no more calls, but what it does now goes on.
    /// Other servers follow within <see cref="ModuleOptions.LookSeconds"/>. Somebody has to switch each of them on again.
    /// </summary>
    /// <param name="reason">Null when a person wants it, and otherwise why the server does it.</param>
    public async Task StopNowAsync(string id, string? reason, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        var installed = (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).ToDictionary(module => module.Id);
        Found(installed, id);
        var manifests = await ManifestsAsync(connection, cancellationToken).ConfigureAwait(false);
        List<string> stopped = [id];
        for (var i = 0; i < stopped.Count; i++)
            stopped.AddRange(manifests.Values.Where(other => other.Dependencies.ContainsKey(stopped[i]) && !stopped.Contains(other.Id)).Select(other => other.Id).ToList());
        var why = reason is null ? new ModuleRefusalException(ModuleObstacles.Stopped) : new ModuleRefusalException(ModuleObstacles.StoppedByServer, reason);
        await using (var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false))
        {
            foreach (var one in stopped.Where(one => one == id || installed[one].IsActive))
            {
                await connection.RunAsync("""UPDATE "Modules" SET "IsActive" = false, "Stopped" = $2 WHERE "ModuleId" = $1""", cancellationToken, one, why.ToText()).ConfigureAwait(false);
                if (manifests.TryGetValue(one, out var manifest))
                    host.Record(connection, ModuleActions.Stop, manifest, manifest.Version, manifest.Version);
            }
            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        await runtime.StopNowAsync(stopped).ConfigureAwait(false);
        foreach (var one in stopped.Where(one => installed[one].IsIsolated))
            await roles.EndAllAsync(one, CancellationToken.None).ConfigureAwait(false);
        await runtime.RefreshAsync(CancellationToken.None).ConfigureAwait(false);
        LogStoppedNow(id, why.Message);
    }

    /// <summary>Removes a module that is switched off, with the rights that people had for it. Its tables stay for a later installation, unless they are erased too.</summary>
    /// <param name="eraseData">Also removes its tables and settings. Nothing brings them back but a backup.</param>
    public Task RemoveAsync(string id, bool eraseData, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        var module = Found(installed, id);
        if (module.IsActive)
            throw new ModuleRefusalException(ModuleObstacles.StillActive);
        var manifests = await ManifestsAsync(connection, cancellationToken).ConfigureAwait(false);
        if (manifests.Values.FirstOrDefault(other => other.Dependencies.ContainsKey(id)) is { } needs)
            throw new ModuleRefusalException(ModuleObstacles.NeededBy, needs.Id);
        if (await PackageOrNullAsync(connection, id, module.Version, cancellationToken).ConfigureAwait(false) is { } package && module.Stopped is null
            && (await runtime.StartAsync(package, module, cancellationToken).ConfigureAwait(false)).Running is { } running)
            await using (running.Runner)
                await TryStepAsync(running, ModuleSteps.Removing, cancellationToken).ConfigureAwait(false);
        if (eraseData)
            await EraseAsync(module, cancellationToken).ConfigureAwait(false);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        if (eraseData)
        {
            await connection.RunAsync("""DELETE FROM "ModuleSettings" WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
            await connection.RunAsync("""UPDATE "Updates" SET "HasCopy" = false WHERE "Target" = $1""", cancellationToken, id).ConfigureAwait(false);
        }
        await connection.RunAsync("""DELETE FROM "Modules" WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
        await connection.RunAsync("""DELETE FROM "ModulePackages" WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
        if (manifests.TryGetValue(id, out var manifest))
        {
            host.ForgetRights(connection, manifest);
            host.Record(connection, eraseData ? ModuleActions.Erase : ModuleActions.Remove, manifest, module.Version, null);
        }
        await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        LogChanged(eraseData ? ModuleActions.Erase : ModuleActions.Remove, id, module.Version);
    }, cancellationToken);

    /// <summary>The manifests of the installed modules. One whose package cannot be read is left out.</summary>
    public static async Task<Dictionary<string, ModuleManifest>> ManifestsAsync(NpgsqlConnection connection, CancellationToken cancellationToken)
    {
        var all = new Dictionary<string, ModuleManifest>();
        foreach (var module in await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false))
            if (await PackageOrNullAsync(connection, module.Id, module.Version, cancellationToken).ConfigureAwait(false) is { } package)
                all[module.Id] = package.Manifest;
        return all;
    }

    private async Task ChangeAsync(Func<NpgsqlConnection, Dictionary<string, InstalledModule>, Task> change, CancellationToken cancellationToken)
    {
        try
        {
            await using var turn = await store.LockAsync(cancellationToken).ConfigureAwait(false);
            await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
            await RecoverAsync(connection, cancellationToken).ConfigureAwait(false);
            await change(connection, (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).ToDictionary(module => module.Id)).ConfigureAwait(false);
        }
        finally
        {
            // Also after a failure, which may have stopped a module and put it back.
            await runtime.RefreshAsync(CancellationToken.None).ConfigureAwait(false);
        }
    }

    private async Task EnsureFitsAsync(NpgsqlConnection connection, ModuleManifest manifest, CancellationToken cancellationToken)
    {
        if (ModulePlan.Obstacles(manifest, host.CoreVersion, await ManifestsAsync(connection, cancellationToken).ConfigureAwait(false)).FirstOrDefault() is { } obstacle)
            throw obstacle;
    }

    private void EnsureOn()
    {
        if (!options.Value.Enabled)
            throw new ModuleRefusalException(ModuleObstacles.SwitchedOff);
    }

    private static InstalledModule Found(Dictionary<string, InstalledModule> installed, string id) =>
        installed.TryGetValue(id, out var module) ? module : throw new ModuleRefusalException(ModuleObstacles.NotFound);

    private static async Task<ModulePackage> FindAsync(NpgsqlConnection connection, string id, SemanticVersion version, CancellationToken cancellationToken) =>
        await ModuleStore.PackageAsync(connection, id, version, cancellationToken).ConfigureAwait(false) ?? throw new ModuleRefusalException(ModuleObstacles.NotFound);

    private static async Task<ModulePackage?> PackageOrNullAsync(NpgsqlConnection connection, string id, SemanticVersion version, CancellationToken cancellationToken)
    {
        try
        {
            return await ModuleStore.PackageAsync(connection, id, version, cancellationToken).ConfigureAwait(false);
        }
        catch (ModulePackageException)
        {
            return null;
        }
    }

    private static Task<int> SwitchAsync(NpgsqlConnection connection, string id, bool isActive, long coreEvent, CancellationToken cancellationToken) => connection.RunAsync("""
        UPDATE "Modules" SET "IsActive" = $2, "Problem" = NULL, "Stopped" = NULL, "CoreEvent" = $3, "ModuleEvent" = (SELECT coalesce(max("ModuleEventId"), 0) FROM "ModuleEvents"), "EventTries" = 0 WHERE "ModuleId" = $1
        """, cancellationToken, id, isActive, coreEvent);

    private static ModuleCall Step(string name) => new(ModuleCallKind.Step, name, ModuleCaller.Application, 1, ModuleRequest.Empty);

    private async Task TryStepAsync(string id, string step, CancellationToken cancellationToken)
    {
        if (runtime.Current.Running.TryGetValue(id, out var running))
            await TryStepAsync(running, step, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>A module cannot prevent that it is switched off or removed. The runtime has written its error to the log.</summary>
    private async Task TryStepAsync(RunningModule running, string step, CancellationToken cancellationToken)
    {
        try
        {
            await runtime.RunAsync(running, Step(step), cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is ModuleFailedException or ModuleProblem)
        {
            LogStepFailed(running.Manifest.Id, step);
        }
    }

    [LoggerMessage(1, LogLevel.Information, "{Action}: module {Module} {Version}")]
    private partial void LogChanged(string action, string module, SemanticVersion version);
    [LoggerMessage(7, LogLevel.Warning, "Module {Module} was stopped at once: {Reason}")]
    private partial void LogStoppedNow(string module, string reason);
    [LoggerMessage(2, LogLevel.Warning, "Module {Module} failed in the step \"{Step}\", which goes on without it")]
    private partial void LogStepFailed(string module, string step);
}
