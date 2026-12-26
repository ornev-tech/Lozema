using System.Diagnostics;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>A module that runs now.</summary>
public sealed record RunningModule(ModulePackage Package, IModuleRunner Runner)
{
    public ModuleManifest Manifest => Package.Manifest;
    /// <summary>It runs in a process of its own, because nobody trusts it. Its markup must not stand in a page of the application, only in a closed frame.</summary>
    public bool IsIsolated => Runner is IsolatedRunner;
    /// <summary>The name in the settings of whoever signed it. Null when nobody known did.</summary>
    public string? Publisher { get; init; }
    /// <summary>Somebody stopped it at once: it gets no more calls.</summary>
    internal bool IsStopped { get; set; }
}

/// <summary>What runs, and what is only installed. It never changes; a change gives a new one.</summary>
/// <param name="Installed">The manifests of all installed modules whose package could be read.</param>
public sealed record ModuleSnapshot(IReadOnlyDictionary<string, RunningModule> Running, IReadOnlyList<ModuleManifest> Installed)
{
    public static ModuleSnapshot Empty { get; } = new(new Dictionary<string, RunningModule>(), []);
}

/// <summary>
/// Keeps the modules running that the database says are switched on. A module that does not start, or that no longer fits, is left out and
/// says why. The application itself always goes on.
/// </summary>
public sealed partial class ModuleRuntime(ModuleStore store, IModuleHost host, ModuleServices services, ModuleProcesses processes, ModuleActivity activity, ModuleConfigurations configurations, IOptions<ModuleOptions> options, ILogger<ModuleRuntime> log) : IAsyncDisposable
{
    private static readonly TimeSpan ForLastCalls = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan ForStart = TimeSpan.FromSeconds(30);
    private readonly SemaphoreSlim gate = new(1, 1);

    public ModuleSnapshot Current { get; private set; } = ModuleSnapshot.Empty;

    /// <summary>After another set of modules is installed or runs.</summary>
    public event Action<ModuleSnapshot>? Changed;

    /// <summary>Reads from the database what should run, and starts and stops what differs.</summary>
    public async Task RefreshAsync(CancellationToken cancellationToken)
    {
        if (!options.Value.Enabled)
            return;
        await gate.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            await using var connection = await store.OpenAsync(cancellationToken).ConfigureAwait(false);
            await RefreshAsync(connection, cancellationToken).ConfigureAwait(false);
        }
        finally
        {
            gate.Release();
        }
    }

    private async Task RefreshAsync(NpgsqlConnection connection, CancellationToken cancellationToken)
    {
        var before = Current;
        var installed = await ModuleStore.InstalledAsync(connection, cancellationToken).ConfigureAwait(false);
        var stored = (await ModuleStore.PackagesAsync(connection, cancellationToken).ConfigureAwait(false)).ToDictionary(one => (one.Id, one.Version));
        var packages = new Dictionary<string, ModulePackage>();
        var problems = new Dictionary<string, ModuleRefusalException>();
        foreach (var module in installed.Where(module => module.Stopped is not null))
            problems[module.Id] = ModuleRefusalException.FromText(module.Stopped!);
        foreach (var module in installed.Where(module => module.UpdateId is not null))
            problems[module.Id] = new(ModuleObstacles.Updating);
        foreach (var module in installed)
            try
            {
                packages[module.Id] = before.Running.TryGetValue(module.Id, out var running) && running.Manifest.Version == module.Version
                    && stored.TryGetValue((module.Id, module.Version), out var one) && one.Checksum == running.Package.Checksum
                    ? running.Package
                    : await ModuleStore.PackageAsync(connection, module.Id, module.Version, cancellationToken).ConfigureAwait(false) ?? throw new ModulePackageException("The package is missing.");
            }
            catch (ModulePackageException error)
            {
                problems[module.Id] = new(ModuleObstacles.BadPackage, [.. error.Problems]);
            }

        var now = new Dictionary<string, RunningModule>();
        var manifests = packages.Values.Select(package => package.Manifest).ToDictionary(manifest => manifest.Id);
        var byId = installed.ToDictionary(module => module.Id);
        var active = installed.Where(module => module.IsActive && module.UpdateId is null).Select(module => module.Id).ToHashSet();
        foreach (var manifest in ModulePlan.InOrder(manifests.Values).Where(manifest => active.Contains(manifest.Id)))
        {
            var package = packages[manifest.Id];
            if (ModulePlan.Obstacles(manifest, host.CoreVersion, manifests).FirstOrDefault() is { } obstacle)
                problems[manifest.Id] = obstacle;
            else if (manifest.Dependencies.Keys.FirstOrDefault(id => !now.ContainsKey(id)) is { } missing)
                problems[manifest.Id] = new(ModuleObstacles.InactiveDependency, missing);
            else if (before.Running.TryGetValue(manifest.Id, out var running) && ReferenceEquals(running.Package, package) && !running.IsStopped)
                now[manifest.Id] = running;
            else
            {
                var (started, problem) = await StartAsync(package, byId[manifest.Id], cancellationToken).ConfigureAwait(false);
                if (started is not null)
                    now[manifest.Id] = started;
                else
                    problems[manifest.Id] = problem!;
            }
        }

        foreach (var module in installed.Where(module => module.Problem != problems.GetValueOrDefault(module.Id)?.ToText()))
            await connection.RunAsync("""UPDATE "Modules" SET "Problem" = $2 WHERE "ModuleId" = $1""", cancellationToken, module.Id, problems.GetValueOrDefault(module.Id)?.ToText()).ConfigureAwait(false);
        var isSame = now.Count == before.Running.Count && now.All(one => before.Running.TryGetValue(one.Key, out var other) && ReferenceEquals(one.Value, other))
            && manifests.Count == before.Installed.Count && before.Installed.All(one => manifests.TryGetValue(one.Id, out var other) && other.Version == one.Version);
        if (isSame)
            return;
        Current = new(now, [.. manifests.Values.OrderBy(one => one.Id, StringComparer.Ordinal)]);
        Changed?.Invoke(Current);
        foreach (var (id, gone) in before.Running.Where(one => !now.TryGetValue(one.Key, out var other) || !ReferenceEquals(one.Value, other)))
        {
            LogStopped(id, gone.Manifest.Version);
            // A call that began before may still run.
            _ = Task.Run(async () =>
            {
                await Task.Delay(ForLastCalls, CancellationToken.None).ConfigureAwait(false);
                await gone.Runner.DisposeAsync().ConfigureAwait(false);
            }, CancellationToken.None);
        }
    }

    /// <summary>Loads a module to see that it starts. Null and the reason when it does not.</summary>
    /// <param name="module">How it is installed, or will be.</param>
    internal async Task<(RunningModule? Running, ModuleRefusalException? Problem)> StartAsync(ModulePackage package, InstalledModule module, CancellationToken cancellationToken)
    {
        var id = package.Manifest.Id;
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(ForStart);
        try
        {
            // Every time, because the settings of the server may have changed since the package came.
            var trust = options.Value.TrustOf(package);
            if (trust.IsIsolated && !module.IsIsolated)
                throw new ModuleRefusalException(ModuleObstacles.NoLongerTrusted);
            if ((module.Approval ?? new(false, [], [])).Missing(ModuleApproval.Of(package.Manifest, module.IsIsolated)) is { Count: > 0 } missing)
                throw new ModuleRefusalException(ModuleObstacles.NotApproved, string.Join(", ", missing));
            IModuleRunner runner = module.IsIsolated
                ? await IsolatedRunner.StartAsync(processes, services, package, services.BaseAddressOf(id), limit.Token).ConfigureAwait(false)
                : new TrustedRunner(package, services);
            LogStarted(id, package.Manifest.Version, module.IsIsolated ? "in a process of its own" : "inside the application");
            return (new(package, runner) { Publisher = trust.Publisher }, null);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
#pragma warning disable CA1031 // Whatever a module does wrong, the application goes on without it.
        catch (Exception error)
#pragma warning restore CA1031
        {
            LogNotStarted(error, id, package.Manifest.Version);
            return (null, error as ModuleRefusalException ?? new(ModuleObstacles.DoesNotStart, error switch
            {
                OperationCanceledException => $"It took more than {ForStart.TotalSeconds} seconds.",
                System.Reflection.TargetInvocationException { InnerException: { } inner } => inner.Message,
                _ => error.Message,
            }));
        }
    }

    /// <summary>Ends these modules on this server without waiting for anything. <see cref="RefreshAsync(CancellationToken)"/> then takes them from the list.</summary>
    internal async Task StopNowAsync(IReadOnlyCollection<string> ids)
    {
        foreach (var (id, module) in Current.Running)
            if (ids.Contains(id))
            {
                module.IsStopped = true;
                if (module.Runner is IsolatedRunner)
                    await module.Runner.DisposeAsync().ConfigureAwait(false);
            }
    }

    /// <summary>
    /// Runs a call of somebody, after looking whether the module offers it and whether the person has the right. Null when there is nothing with this name.
    /// Throws <see cref="ModuleAccessException"/> without the right, <see cref="ModuleProblem"/> for something that the person can put right, and
    /// <see cref="ModuleFailedException"/> for everything else.
    /// </summary>
    public async Task<ModuleReply?> RunAsync(string moduleId, ModuleCall call, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(call);
        if (!Current.Running.TryGetValue(moduleId, out var module) || module.IsStopped || module.Runner.Registration.Find(call.Kind, call.Name) is not { } entry)
            return null;
        if (entry.Right is not null && !call.Caller.Has(entry.Right))
            throw new ModuleAccessException();
        return await RunAsync(module, call, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Runs a call of the application itself.</summary>
    internal async Task<ModuleReply> RunAsync(RunningModule module, ModuleCall call, CancellationToken cancellationToken)
    {
        if (module.IsStopped)
            throw new ModuleFailedException("It was stopped.");
        call = call with { Features = configurations.For(module, call.CompanyId) };
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(TimeSpan.FromSeconds(options.Value.CallSeconds));
        var watch = Stopwatch.StartNew();
        var kind = ModuleActivityKind.Failure;
        try
        {
            // Not only asked to stop: the person gets an answer even when the module does not listen.
            var reply = await Task.Run(() => module.Runner.RunAsync(call, limit.Token), limit.Token).WaitAsync(limit.Token).ConfigureAwait(false);
            kind = ModuleActivityKind.Call;
            return reply;
        }
        catch (ModuleProblem)
        {
            // A mistake of the person, so the module worked.
            kind = ModuleActivityKind.Call;
            throw;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (OperationCanceledException error)
        {
            LogTooSlow(module.Manifest.Id, call.Kind, call.Name, options.Value.CallSeconds);
            throw new ModuleFailedException($"It took more than {options.Value.CallSeconds} seconds.", error);
        }
#pragma warning disable CA1031 // The message of a module may hold anything, so it goes to the log only.
        catch (Exception error)
#pragma warning restore CA1031
        {
            LogFailed(error, module.Manifest.Id, call.Kind, call.Name);
            throw new ModuleFailedException(error.Message, error);
        }
        finally
        {
            activity.Add(module.Manifest.Id, call.CompanyId, kind, $"{call.Kind} {call.Name}", watch.Elapsed);
        }
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var module in Current.Running.Values)
            await module.Runner.DisposeAsync().ConfigureAwait(false);
        Current = ModuleSnapshot.Empty;
        gate.Dispose();
    }

    [LoggerMessage(1, LogLevel.Information, "Module {Module} {Version} runs {Place}")]
    private partial void LogStarted(string module, SemanticVersion version, string place);
    [LoggerMessage(2, LogLevel.Information, "Module {Module} {Version} was stopped")]
    private partial void LogStopped(string module, SemanticVersion version);
    [LoggerMessage(3, LogLevel.Error, "Module {Module} {Version} does not start")]
    private partial void LogNotStarted(Exception error, string module, SemanticVersion version);
    [LoggerMessage(4, LogLevel.Error, "Module {Module} failed in {Kind} \"{Name}\"")]
    private partial void LogFailed(Exception error, string module, ModuleCallKind kind, string name);
    [LoggerMessage(5, LogLevel.Error, "Module {Module} took more than {Seconds} seconds for {Kind} \"{Name}\"")]
    private partial void LogTooSlow(string module, ModuleCallKind kind, string name, int seconds);
}

/// <summary>The person has not the right that the page or action needs.</summary>
public sealed class ModuleAccessException : Exception
{
    public ModuleAccessException() { }
    public ModuleAccessException(string message) : base(message) { }
    public ModuleAccessException(string message, Exception? cause) : base(message, cause) { }
}

/// <summary>A module failed. The message is for the log and not for the person.</summary>
public sealed class ModuleFailedException : Exception
{
    public ModuleFailedException() { }
    public ModuleFailedException(string message) : base(message) { }
    public ModuleFailedException(string message, Exception? cause) : base(message, cause) { }
}
