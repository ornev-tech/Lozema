using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>
/// Changes the version of a module. The module stands still meanwhile. The copy of its tables, the change of the tables and the new version number are
/// one transaction, so at every moment the database holds either the old version complete or the new one complete, also when the server loses its power.
/// </summary>
public sealed partial class ModuleManager
{
    private const int LockSeconds = 30;
    private const int LookSeconds = 5;

    /// <summary>Puts a newer version, whose package is stored already, in the place of the installed one.</summary>
    /// <param name="approval">What somebody just agreed to, as <see cref="ModuleApproval.ToText"/> writes it. Null is enough when it needs nothing that the installed version has not.</param>
    /// <param name="isAutomatic">When no person asked for it.</param>
    public Task UpdateAsync(string id, SemanticVersion version, string? approval, int? userId, bool isAutomatic, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        EnsureOn();
        var module = Found(installed, id);
        ArgumentNullException.ThrowIfNull(version);
        if (version <= module.Version)
            throw new ModuleRefusalException(ModuleObstacles.NotNewer, version.ToString(), module.Version.ToString());
        var next = await FindAsync(connection, id, version, cancellationToken).ConfigureAwait(false);
        await EnsureSamePublisherAsync(connection, id, version, module.Version, cancellationToken).ConfigureAwait(false);
        await EnsureFitsAsync(connection, next.Manifest, cancellationToken).ConfigureAwait(false);
        module = await ApprovedAsync(connection, module, next.Manifest, approval, cancellationToken).ConfigureAwait(false);
        await ChangeVersionAsync(connection, module, next, UpdateKind.Update, userId, isAutomatic, cancellationToken).ConfigureAwait(false);
    }, cancellationToken);

    /// <summary>
    /// Goes back to an older version whose package is still stored. Refuses when anything that people entered would be lost, see
    /// <see cref="ModuleObstacles.WouldLoseData"/>.
    /// </summary>
    /// <param name="approval">As for an update: the older version may need something that the newer one gave up.</param>
    public Task RollBackAsync(string id, SemanticVersion version, string? approval, int? userId, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        EnsureOn();
        var module = Found(installed, id);
        ArgumentNullException.ThrowIfNull(version);
        if (version >= module.Version)
            throw new ModuleRefusalException(ModuleObstacles.NotFound);
        var older = await FindAsync(connection, id, version, cancellationToken).ConfigureAwait(false);
        await EnsureFitsAsync(connection, older.Manifest, cancellationToken).ConfigureAwait(false);
        module = await ApprovedAsync(connection, module, older.Manifest, approval, cancellationToken).ConfigureAwait(false);
        await ChangeVersionAsync(connection, module, older, UpdateKind.Rollback, userId, false, cancellationToken).ConfigureAwait(false);
    }, cancellationToken);

    /// <summary>
    /// Stores that somebody agreed to what the installed version needs. Only for a module that stands still because nobody did, such as one that was installed
    /// before this server asked.
    /// </summary>
    public Task ApproveAsync(string id, string approval, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        var module = Found(installed, id);
        await ApprovedAsync(connection, module, (await FindAsync(connection, id, module.Version, cancellationToken).ConfigureAwait(false)).Manifest, approval, cancellationToken).ConfigureAwait(false);
    }, cancellationToken);

    /// <summary>Looks whether somebody agreed to all that a version needs, and stores what is new. The list of older agreements stays, so going back is possible.</summary>
    private async Task<InstalledModule> ApprovedAsync(NpgsqlConnection connection, InstalledModule module, ModuleManifest next, string? approval, CancellationToken cancellationToken)
    {
        var needed = ModuleApproval.Of(next, module.IsIsolated);
        var before = module.Approval ?? new(false, [], []);
        if (before.Missing(needed) is not { Count: > 0 } missing)
            return module;
        if (approval != needed.ToText())
            throw new ModuleRefusalException(ModuleObstacles.NotApproved, string.Join(", ", missing));
        var all = new ModuleApproval(needed.IsInside, [.. before.Network.Union(needed.Network).Order(StringComparer.Ordinal)], [.. before.Events.Union(needed.Events).Order(StringComparer.Ordinal)]);
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        await connection.RunAsync("""UPDATE "Modules" SET "Approval" = $2 WHERE "ModuleId" = $1""", cancellationToken, module.Id, all.ToText()).ConfigureAwait(false);
        host.Record(connection, ModuleActions.Approve, next, module.Version, next.Version);
        await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        return module with { Approval = all };
    }

    /// <summary>Which releases of a module are offered, and whether the server installs them by itself.</summary>
    public Task FollowAsync(string id, ReleaseChannel channel, bool isAutomatic, CancellationToken cancellationToken) => ChangeAsync(async (connection, installed) =>
    {
        Found(installed, id);
        await connection.RunAsync("""UPDATE "Modules" SET "Channel" = $2, "IsAutomatic" = $3 WHERE "ModuleId" = $1""", cancellationToken, id, channel.ToString(), isAutomatic).ConfigureAwait(false);
    }, cancellationToken);

    /// <summary>Ends what a server left half done when it stopped. Does nothing while another one is at work.</summary>
    internal async Task RecoverAsync(CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
        if (!await connection.OneAsync<bool>("""SELECT EXISTS (SELECT 1 FROM "Modules" WHERE "UpdateId" IS NOT NULL)""", cancellationToken).ConfigureAwait(false))
            return;
        await using var turn = await store.TryLockAsync(cancellationToken).ConfigureAwait(false);
        if (turn is null)
            return;
        await RecoverAsync(connection, cancellationToken).ConfigureAwait(false);
        await runtime.RefreshAsync(cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Whoever holds the lock and finds a change that has not ended knows that nobody works on it any more.</summary>
    private async Task RecoverAsync(NpgsqlConnection connection, CancellationToken cancellationToken)
    {
        foreach (var module in (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).Where(module => module.UpdateId is not null))
            try
            {
                await PutBackAsync(connection, module.Id, new(ModuleObstacles.Interrupted), cancellationToken).ConfigureAwait(false);
            }
            catch (ModuleRefusalException error) when (error.Code == ModuleObstacles.Stuck)
            {
                // It is in the log and in the history. The other modules can still be changed, and this one can be removed.
            }
    }

    private async Task ChangeVersionAsync(NpgsqlConnection connection, InstalledModule module, ModulePackage next, UpdateKind kind, int? userId, bool isAutomatic, CancellationToken cancellationToken)
    {
        if (module.UpdateId is not null)
            throw new ModuleRefusalException(ModuleObstacles.Stuck, "");
        var id = module.Id;
        var now = await FindAsync(connection, id, module.Version, cancellationToken).ConfigureAwait(false);
        // It must start before anybody notices anything.
        var (running, obstacle) = await runtime.StartAsync(next, module, cancellationToken).ConfigureAwait(false);
        if (running is null)
            throw obstacle!;
        await using var runner = running.Runner;
        var updateId = await connection.OneAsync<int>("""
            INSERT INTO "Updates" ("Target", "Kind", "FromVersion", "ToVersion", "Status", "Step", "IsAutomatic", "StartedDate", "UserId") VALUES ($1, $2, $3, $4, $5, $6, $7, now(), $8) RETURNING "UpdateId"
            """, cancellationToken, id, kind.ToString(), module.Version.ToString(), next.Manifest.Version.ToString(), nameof(UpdateStatus.Running), nameof(UpdateStep.Stop), isAutomatic, userId).ConfigureAwait(false);
        LogVersionChange(kind, id, module.Version, next.Manifest.Version);
        try
        {
            await connection.RunAsync("""UPDATE "Modules" SET "UpdateId" = $2 WHERE "ModuleId" = $1""", cancellationToken, id, updateId).ConfigureAwait(false);
            await runtime.RefreshAsync(cancellationToken).ConfigureAwait(false);
            await ChangeTablesAsync(connection, module, now, next, updateId, kind, userId, cancellationToken).ConfigureAwait(false);

            await StepAsync(connection, updateId, UpdateStep.Confirm).ConfigureAwait(false);
            if (kind == UpdateKind.Update)
                await runtime.RunAsync(running, Step(ModuleSteps.Updated) with { Request = ModuleRequest.Empty with { Query = new Dictionary<string, string> { ["previous"] = module.Version.ToString() } } }, cancellationToken).ConfigureAwait(false);
            await runtime.RunAsync(running, Step(ModuleSteps.Check), cancellationToken).ConfigureAwait(false);
            await FinishAsync(connection, next.Manifest, module, updateId, kind, cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is ModuleRefusalException or ModuleFailedException or ModuleProblem or NpgsqlException or TimeoutException or OperationCanceledException)
        {
            var problem = error switch
            {
                ModuleRefusalException refusal => refusal,
                PostgresException { SqlState: PostgresErrorCodes.LockNotAvailable } => new(ModuleObstacles.Busy),
                ModuleFailedException or ModuleProblem => new(ModuleObstacles.DoesNotStart, error.Message),
                PostgresException complaint => new(ModuleObstacles.Migration, complaint.MessageText),
                _ => new(ModuleObstacles.Interrupted),
            };
            // The connection may be what failed.
            await using var fresh = await store.OpenAsync(CancellationToken.None).ConfigureAwait(false);
            await PutBackAsync(fresh, id, problem, CancellationToken.None).ConfigureAwait(false);
            throw problem;
        }
        LogChanged(kind == UpdateKind.Update ? ModuleActions.Update : ModuleActions.Rollback, id, next.Manifest.Version);
    }

    /// <summary>The copy, the trials and the change in one transaction.</summary>
    private async Task ChangeTablesAsync(NpgsqlConnection connection, InstalledModule module, ModulePackage now, ModulePackage next, int updateId, UpdateKind kind, int? userId, CancellationToken cancellationToken)
    {
        var id = now.Manifest.Id;
        await using var tables = await roles.OpenTablesAsync(id, module.IsIsolated, cancellationToken).ConfigureAwait(false);
        var migrations = tables.Connection;
        await using var transaction = await migrations.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        // A large table may take longer than a page may.
        await migrations.RunAsync($"SET LOCAL lock_timeout TO '{LockSeconds}s'; SET LOCAL statement_timeout TO 0", cancellationToken).ConfigureAwait(false);
        await migrations.RunAsync("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", cancellationToken, ModuleSchema.LockOf(id)).ConfigureAwait(false);

        await StepAsync(connection, updateId, UpdateStep.Copy).ConfigureAwait(false);
        var applied = (await ModuleSchema.AppliedAsync(migrations, id, cancellationToken).ConfigureAwait(false)).Select(one => one.Checksum).ToList();
        if (!applied.SequenceEqual(now.Migrations.Select(one => one.Checksum)))
            throw new ModuleRefusalException(ModuleObstacles.OtherTables);
        await ModuleCopy.MakeAsync(migrations, id, updateId, cancellationToken).ConfigureAwait(false);
        // A copy that cannot be brought back is none, and that must be known before anything changes.
        await transaction.SaveAsync("trial", cancellationToken).ConfigureAwait(false);
        try
        {
            await ModuleCopy.BringBackAsync(tables, now, updateId, updateId, cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is PostgresException or ModuleRefusalException { Code: ModuleObstacles.Migration })
        {
            throw new ModuleRefusalException(ModuleObstacles.NoCopy, (error as PostgresException)?.MessageText ?? ((ModuleRefusalException)error).Values[0]);
        }
        await transaction.RollbackAsync("trial", cancellationToken).ConfigureAwait(false);

        await StepAsync(connection, updateId, UpdateStep.Trial).ConfigureAwait(false);
        if (kind == UpdateKind.Update)
        {
            await EnsureWayBackAsync(tables, transaction, next, applied.Count, cancellationToken).ConfigureAwait(false);
            await StepAsync(connection, updateId, UpdateStep.Change).ConfigureAwait(false);
            await ModuleSchema.MigrateAsync(tables, next, cancellationToken).ConfigureAwait(false);
        }
        else
            await GoBackAsync(connection, tables, transaction, now, next, updateId, cancellationToken).ConfigureAwait(false);
        await migrations.RunAsync("""UPDATE "Modules" SET "Version" = $2, "UpdatedDate" = now(), "UpdatedUserId" = $3 WHERE "ModuleId" = $1""", cancellationToken, id, next.Manifest.Version.ToString(), userId).ConfigureAwait(false);
        await migrations.RunAsync("""UPDATE "Updates" SET "HasCopy" = true WHERE "UpdateId" = $1""", cancellationToken, updateId).ConfigureAwait(false);
        await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Runs the new migrations and takes them back, on the real rows. The tables must then be built as before.</summary>
    private static async Task EnsureWayBackAsync(ModuleTables tables, NpgsqlTransaction transaction, ModulePackage next, int applied, CancellationToken cancellationToken)
    {
        var migrations = tables.Connection;
        if (next.Migrations.Count == applied)
            return;
        var id = next.Manifest.Id;
        var before = await ModuleCopy.ShapeAsync(migrations, id, cancellationToken).ConfigureAwait(false);
        await transaction.SaveAsync("trial", cancellationToken).ConfigureAwait(false);
        await ModuleSchema.MigrateAsync(tables, next, cancellationToken).ConfigureAwait(false);
        try
        {
            await ModuleSchema.GoBackAsync(migrations, next, applied, cancellationToken).ConfigureAwait(false);
        }
        catch (ModuleRefusalException error) when (error.Code == ModuleObstacles.Migration)
        {
            throw new ModuleRefusalException(ModuleObstacles.NoWayBack, error.Values[0]);
        }
        var after = await ModuleCopy.ShapeAsync(migrations, id, cancellationToken).ConfigureAwait(false);
        if (before.Except(after).Concat(after.Except(before)).FirstOrDefault() is { } differs)
            throw new ModuleRefusalException(ModuleObstacles.NoWayBack, differs);
        await transaction.RollbackAsync("trial", cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Takes migrations back when nothing is lost by it, or brings back the copy when nobody wrote anything since it was made.</summary>
    private static async Task GoBackAsync(NpgsqlConnection connection, ModuleTables tables, NpgsqlTransaction transaction, ModulePackage now, ModulePackage older, int updateId, CancellationToken cancellationToken)
    {
        var migrations = tables.Connection;
        var id = now.Manifest.Id;
        IReadOnlyList<string> losses = [];
        // The older version must have begun with the same changes of tables.
        var isEarlier = older.Migrations.Count <= now.Migrations.Count && older.Migrations.Select(one => one.Checksum).SequenceEqual(now.Migrations.Take(older.Migrations.Count).Select(one => one.Checksum));
        if (isEarlier)
        {
            losses = older.Migrations.Count == now.Migrations.Count ? [] : await ModuleCopy.LossesAsync(migrations, transaction, now, older.Migrations.Count, cancellationToken).ConfigureAwait(false);
            if (losses.Count == 0)
            {
                await StepAsync(connection, updateId, UpdateStep.Change).ConfigureAwait(false);
                await ModuleSchema.GoBackAsync(migrations, now, older.Migrations.Count, cancellationToken).ConfigureAwait(false);
                await ModuleSchema.MigrateAsync(tables, older, cancellationToken).ConfigureAwait(false);
                return;
            }
        }
        var last = (await UpdateRecord.ReadAsync(connection, id, 50, cancellationToken).ConfigureAwait(false)).Find(one => one.Status == UpdateStatus.Done);
        await ModuleSchema.UnprotectAsync(migrations, ModuleSchema.NameOf(id), cancellationToken).ConfigureAwait(false);
        if (last is { HasCopy: true, Fingerprint: { } before } && last.From == older.Manifest.Version && last.To == now.Manifest.Version
            && before == await ModuleCopy.FingerprintAsync(migrations, id, cancellationToken).ConfigureAwait(false))
        {
            await StepAsync(connection, updateId, UpdateStep.Change).ConfigureAwait(false);
            await ModuleCopy.BringBackAsync(tables, older, last.Id, updateId, cancellationToken).ConfigureAwait(false);
            return;
        }
        throw isEarlier ? new(ModuleObstacles.WouldLoseData, string.Join(", ", losses)) : new ModuleRefusalException(ModuleObstacles.OtherTables);
    }

    private async Task FinishAsync(NpgsqlConnection connection, ModuleManifest next, InstalledModule before, int updateId, UpdateKind kind, CancellationToken cancellationToken)
    {
        var fingerprint = await FingerprintAsync(before, cancellationToken).ConfigureAwait(false);
        await using (var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false))
        {
            await connection.RunAsync("""UPDATE "Updates" SET "Status" = $2, "Step" = $3, "EndedDate" = now(), "Fingerprint" = $4 WHERE "UpdateId" = $1""", cancellationToken, updateId, nameof(UpdateStatus.Done), nameof(UpdateStep.End), fingerprint).ConfigureAwait(false);
            await connection.RunAsync("""UPDATE "Modules" SET "UpdateId" = NULL WHERE "ModuleId" = $1""", cancellationToken, before.Id).ConfigureAwait(false);
            host.Record(connection, kind == UpdateKind.Update ? ModuleActions.Update : ModuleActions.Rollback, next, before.Version, next.Version);
            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        await ForgetOldCopiesAsync(connection, before).ConfigureAwait(false);
    }

    /// <summary>
    /// What the tables hold now, by which a later way back sees whether anybody wrote since. Null when somebody reads them for long, such as a backup: the
    /// change is complete already, so it does not wait for that, and going back is then possible only as long as nothing is lost by it.
    /// </summary>
    private async Task<string?> FingerprintAsync(InstalledModule module, CancellationToken cancellationToken)
    {
        await using var tables = await roles.OpenTablesAsync(module.Id, module.IsIsolated, cancellationToken).ConfigureAwait(false);
        await using var look = await tables.Connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            await tables.Connection.RunAsync($"SET LOCAL lock_timeout TO '{LookSeconds}s'; SET LOCAL statement_timeout TO 0", cancellationToken).ConfigureAwait(false);
            await ModuleSchema.UnprotectAsync(tables.Connection, ModuleSchema.NameOf(module.Id), cancellationToken).ConfigureAwait(false);
            // Only looked: the protection of the tables comes back when the transaction ends without a commit.
            return await ModuleCopy.FingerprintAsync(tables.Connection, module.Id, cancellationToken).ConfigureAwait(false);
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.LockNotAvailable)
        {
            LogNoFingerprint(module.Id, LookSeconds);
            return null;
        }
    }

    /// <summary>After a failure: finds out what the database holds, and brings the version before back when it is not that.</summary>
    private async Task PutBackAsync(NpgsqlConnection connection, string id, ModuleRefusalException problem, CancellationToken cancellationToken)
    {
        var module = (await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false)).Single(one => one.Id == id);
        if (module.UpdateId is not { } updateId || (await UpdateRecord.ReadAsync(connection, id, 50, cancellationToken).ConfigureAwait(false)).Find(one => one.Id == updateId) is not { From: { } before } update)
            return;
        // The first reason says more than that a later try found it unfinished.
        var reason = update.Problem ?? problem.ToText();
        var status = UpdateStatus.Unchanged;
        if (module.Version != before)
            try
            {
                var package = await FindAsync(connection, id, before, cancellationToken).ConfigureAwait(false);
                await using var tables = await roles.OpenTablesAsync(id, module.IsIsolated, cancellationToken).ConfigureAwait(false);
                var migrations = tables.Connection;
                await using var transaction = await migrations.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
                await migrations.RunAsync($"SET LOCAL lock_timeout TO '{LockSeconds}s'; SET LOCAL statement_timeout TO 0", cancellationToken).ConfigureAwait(false);
                await migrations.RunAsync("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", cancellationToken, ModuleSchema.LockOf(id)).ConfigureAwait(false);
                await ModuleCopy.BringBackAsync(tables, package, updateId, updateId, cancellationToken).ConfigureAwait(false);
                await migrations.RunAsync("""UPDATE "Modules" SET "Version" = $2 WHERE "ModuleId" = $1""", cancellationToken, id, before.ToString()).ConfigureAwait(false);
                await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
                status = UpdateStatus.Recovered;
                host.Record(connection, ModuleActions.Recover, package.Manifest, module.Version, before);
            }
            catch (Exception error) when (error is NpgsqlException or ModuleRefusalException or ModulePackageException or TimeoutException)
            {
                LogStuck(error, id);
                await connection.RunAsync("""UPDATE "Updates" SET "Status" = $2, "Problem" = $3 WHERE "UpdateId" = $1""", cancellationToken, updateId, nameof(UpdateStatus.Stuck), reason).ConfigureAwait(false);
                await runtime.RefreshAsync(cancellationToken).ConfigureAwait(false);
                throw new ModuleRefusalException(ModuleObstacles.Stuck, error.Message);
            }
        await connection.RunAsync("""UPDATE "Updates" SET "Status" = $2, "Problem" = $3, "EndedDate" = now() WHERE "UpdateId" = $1""", cancellationToken, updateId, status.ToString(), reason).ConfigureAwait(false);
        await connection.RunAsync("""UPDATE "Modules" SET "UpdateId" = NULL WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
        LogPutBack(id, before, status, ModuleRefusalException.FromText(reason).Message);
    }

    private async Task ForgetOldCopiesAsync(NpgsqlConnection connection, InstalledModule module)
    {
        var id = module.Id;
        try
        {
            foreach (var old in (await UpdateRecord.ReadAsync(connection, id, 1000, CancellationToken.None).ConfigureAwait(false)).Where(one => one.HasCopy).Skip(Math.Max(1, updates.Value.KeptCopies)))
            {
                await using var tables = await roles.OpenTablesAsync(id, module.IsIsolated, CancellationToken.None).ConfigureAwait(false);
                await tables.Connection.RunAsync($"SET lock_timeout TO '{LookSeconds}s'", CancellationToken.None).ConfigureAwait(false);
                await ModuleCopy.RemoveAsync(tables.Connection, id, old.Id, CancellationToken.None).ConfigureAwait(false);
                await connection.RunAsync("""UPDATE "Updates" SET "HasCopy" = false WHERE "UpdateId" = $1""", CancellationToken.None, old.Id).ConfigureAwait(false);
            }
        }
        catch (NpgsqlException error)
        {
            // The next change tries again. This one has succeeded.
            LogCopyStays(error, id);
        }
    }

    private static async Task EnsureSamePublisherAsync(NpgsqlConnection connection, string id, SemanticVersion next, SemanticVersion now, CancellationToken cancellationToken)
    {
        var stored = (await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false)).Where(one => one.Id == id).ToDictionary(one => one.Version);
        if (stored[next].Publisher != stored[now].Publisher)
            throw new ModuleRefusalException(ModuleObstacles.OtherPublisher, stored[next].Publisher ?? "-", stored[now].Publisher ?? "-");
    }

    /// <summary>Not part of the change, so the page can show it while the change runs.</summary>
    private static Task<int> StepAsync(NpgsqlConnection connection, int updateId, UpdateStep step) =>
        connection.RunAsync("""UPDATE "Updates" SET "Step" = $2 WHERE "UpdateId" = $1""", CancellationToken.None, updateId, step.ToString());

    [LoggerMessage(3, LogLevel.Information, "{Kind} of module {Module} from {Before} to {After} begins")]
    private partial void LogVersionChange(UpdateKind kind, string module, SemanticVersion before, SemanticVersion after);
    [LoggerMessage(4, LogLevel.Error, "Module {Module} could not be put back. It stands still, and the server tries again.")]
    private partial void LogStuck(Exception error, string module);
    [LoggerMessage(5, LogLevel.Warning, "Module {Module} is at {Version} again ({Status}), because the change failed: {Reason}")]
    private partial void LogPutBack(string module, SemanticVersion version, UpdateStatus status, string reason);
    [LoggerMessage(20, LogLevel.Warning, "Somebody reads the tables of module {Module} for more than {Seconds} seconds, so the copy made for this change cannot be brought back later")]
    private partial void LogNoFingerprint(string module, int seconds);
    [LoggerMessage(6, LogLevel.Warning, "An old copy of the tables of module {Module} could not be removed")]
    private partial void LogCopyStays(Exception error, string module);
}
