using System.Collections.Concurrent;
using System.Diagnostics;

namespace Lozema.Modules.Hosting;

/// <summary>
/// All processes of modules on this server: one for each module and company that somebody uses now. It makes room when there are too many, looks what each
/// one uses, and remembers which modules had to be ended.
/// </summary>
public sealed partial class ModuleProcesses : IAsyncDisposable
{
    /// <summary>So many forced ends within <see cref="Forgotten"/> stop the module itself.</summary>
    internal const int MostEnds = 5;
    internal static readonly TimeSpan Forgotten = TimeSpan.FromMinutes(10);
    private const int MostThreads = 200;
    /// <summary>It works although nobody asks it: so many looks in a row.</summary>
    private const int MostBusyLooks = 5;
    private static readonly TimeSpan Look = TimeSpan.FromSeconds(2);

    private readonly WorkerFiles files = new();
    private readonly List<WorkerProcess> all = [];
    private readonly Lock turn = new();
    private readonly SemaphoreSlim starting = new(1, 1);
    private readonly ConcurrentDictionary<string, List<(DateTime Time, string Reason)>> ends = new();
    private readonly IsolationOptions limits;
    private readonly ModuleActivity activity;
    private readonly ILogger<ModuleProcesses> log;
    private readonly CancellationTokenSource closing = new();
    private readonly Task looking;

    public ModuleProcesses(IOptions<ModuleOptions> options, ModuleActivity activity, ILogger<ModuleProcesses> log)
    {
        ArgumentNullException.ThrowIfNull(options);
        (limits, this.activity, this.log) = (options.Value.Isolation, activity, log);
        looking = LookAsync();
    }

    /// <summary>What runs now, for a page and for tests.</summary>
    public IReadOnlyList<(string ModuleId, int? CompanyId, int ProcessId)> Running
    {
        get
        {
            lock (turn)
                return [.. all.Select(one => (one.Module.Id, one.CompanyId, one.Id))];
        }
    }

    /// <summary>
    /// The process of a module for a company. One that has worked for no company yet is taken, and otherwise a new one is started. Give it back with <see cref="Release"/>.
    /// </summary>
    /// <param name="owner">The installation of the module that it belongs to: after an update the old processes are never used again.</param>
    internal async Task<WorkerProcess> TakeAsync(List<WorkerProcess> owner, ModulePackage package, string baseAddress, int? companyId, CancellationToken cancellationToken)
    {
        if (Find() is { } known)
            return known;
        // One start at a time. It takes a fraction of a second, and several would be slower for everybody.
        await starting.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            if (Find() is { } ready)
                return ready;
            await MakeRoomAsync(cancellationToken).ConfigureAwait(false);
            var watch = Stopwatch.StartNew();
            var made = await WorkerProcess.StartAsync(files.Worker(), package, baseAddress, limits.MemoryMegabytes, Ended, cancellationToken).ConfigureAwait(false);
            LogStarted(package.Manifest.Id, companyId, watch.ElapsedMilliseconds);
            lock (turn)
            {
                (made.CompanyId, made.Users) = (companyId, 1);
                owner.Add(made);
                all.Add(made);
                if (made.IsEnded)
                    Remove(made);
            }
            return made;
        }
        finally
        {
            starting.Release();
        }

        WorkerProcess? Find()
        {
            lock (turn)
            {
                var one = owner.Find(one => !one.IsEnded && one.CompanyId == companyId) ?? owner.Find(one => !one.IsEnded && one.CompanyId is null);
                if (one is null)
                    return null;
                one.CompanyId ??= companyId;
                one.Users++;
                return one;
            }
        }
    }

    internal void Release(WorkerProcess process)
    {
        lock (turn)
        {
            process.Users--;
            process.LastUse = DateTime.UtcNow;
        }
    }

    /// <summary>The modules that had to be ended too often, each with the last reason. Each is named once.</summary>
    internal IReadOnlyList<(string ModuleId, string Reason)> TakeTroubled()
    {
        var found = new List<(string, string)>();
        foreach (var (id, times) in ends)
            lock (times)
            {
                times.RemoveAll(one => one.Time < DateTime.UtcNow - Forgotten);
                if (times.Count < MostEnds)
                    continue;
                found.Add((id, times[^1].Reason));
                times.Clear();
            }
        return found;
    }

    private async Task MakeRoomAsync(CancellationToken cancellationToken)
    {
        while (true)
        {
            WorkerProcess? longest;
            lock (turn)
            {
                if (all.Count < Math.Max(1, limits.MostProcesses))
                    return;
                longest = all.Where(one => one.Users == 0).MinBy(one => one.LastUse);
            }
            if (longest is null)
                // Every one of them works for somebody. The call that waits here has its own limit of time.
                await Task.Delay(50, cancellationToken).ConfigureAwait(false);
            else
                longest.End("");
        }
    }

    private void Ended(WorkerProcess process, string reason)
    {
        lock (turn)
            Remove(process);
        if (reason.Length == 0)
            return;
        LogEnded(process.Module.Id, process.CompanyId, reason);
        activity.Add(process.Module.Id, process.CompanyId, ModuleActivityKind.Ended, reason);
        var times = ends.GetOrAdd(process.Module.Id, _ => []);
        lock (times)
            times.Add((DateTime.UtcNow, reason));
    }

    private void Remove(WorkerProcess process) => all.Remove(process);

    private async Task LookAsync()
    {
        using var timer = new PeriodicTimer(Look);
        try
        {
            while (await timer.WaitForNextTickAsync(closing.Token).ConfigureAwait(false))
            {
                List<WorkerProcess> now;
                lock (turn)
                    now = [.. all];
                foreach (var one in now)
                    LookAt(one);
            }
        }
        catch (OperationCanceledException)
        {
            // The server stops.
        }
    }

    private void LookAt(WorkerProcess one)
    {
        bool isUsed;
        lock (turn)
            isUsed = one.Users > 0;
        if (!isUsed && one.LastUse < DateTime.UtcNow - TimeSpan.FromMinutes(limits.IdleMinutes))
        {
            one.End("");
            return;
        }
        try
        {
            using var process = Process.GetProcessById(one.Id);
            // Linux itself refuses memory above the limit. This also counts what the process maps without asking for it.
            var memory = process.WorkingSet64 >> 20;
            if (memory > limits.MemoryMegabytes + 2 * Worker.Launcher.OwnMegabytes)
                one.End($"It held {memory} MB of memory.");
            else if (process.Threads.Count > MostThreads)
                one.End($"It had more than {MostThreads} threads.");
            var used = process.TotalProcessorTime;
            one.BusyLooks = !isUsed && used - one.UsedProcessor > Look / 2 ? one.BusyLooks + 1 : 0;
            one.UsedProcessor = used;
            if (one.BusyLooks >= MostBusyLooks)
                one.End("It kept the processor busy although nobody asked it for anything.");
        }
        catch (Exception error) when (error is ArgumentException or InvalidOperationException or System.ComponentModel.Win32Exception or IOException)
        {
            // It has just ended.
        }
    }

    public async ValueTask DisposeAsync()
    {
        await closing.CancelAsync().ConfigureAwait(false);
        await looking.ConfigureAwait(false);
        List<WorkerProcess> left;
        lock (turn)
            left = [.. all];
        foreach (var one in left)
            one.End("");
        files.Dispose();
        starting.Dispose();
        closing.Dispose();
    }

    [LoggerMessage(1, LogLevel.Information, "A process of module {Module} for company {Company} runs after {Milliseconds} ms")]
    private partial void LogStarted(string module, int? company, long milliseconds);
    [LoggerMessage(2, LogLevel.Warning, "The process of module {Module} for company {Company} was ended: {Reason}")]
    private partial void LogEnded(string module, int? company, string reason);
}

/// <summary>
/// Runs a module that nobody has to trust, in processes of its own. What it can do is decided by Linux and PostgreSQL, not by this application asking it.
/// </summary>
public sealed class IsolatedRunner : IModuleRunner
{
    private readonly ModuleProcesses processes;
    private readonly ModuleServices services;
    private readonly ModulePackage package;
    private readonly string baseAddress;
    private readonly List<WorkerProcess> own = [];
    private readonly string offered;

    private IsolatedRunner(ModuleProcesses processes, ModuleServices services, ModulePackage package, string baseAddress, ModuleRegistration registration, List<WorkerProcess> own) =>
        (this.processes, this.services, this.package, this.baseAddress, Registration, this.own, offered) = (processes, services, package, baseAddress, registration, own, TextOf(registration));

    public ModuleRegistration Registration { get; }

    /// <summary>Starts a first process, to see that the module runs and what it offers. It then waits for its company.</summary>
    internal static async Task<IsolatedRunner> StartAsync(ModuleProcesses processes, ModuleServices services, ModulePackage package, string baseAddress, CancellationToken cancellationToken)
    {
        var own = new List<WorkerProcess>();
        var first = await processes.TakeAsync(own, package, baseAddress, null, cancellationToken).ConfigureAwait(false);
        processes.Release(first);
        return new(processes, services, package, baseAddress, first.Registration, own);
    }

    public async Task<ModuleReply> RunAsync(ModuleCall call, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(call);
        var process = await processes.TakeAsync(own, package, baseAddress, call.CompanyId, cancellationToken).ConfigureAwait(false);
        try
        {
            // The rights of its pages were read from the first process, so another one must not say anything else.
            if (TextOf(process.Registration) != offered)
            {
                process.End("It offers something else than before.");
                throw new ModuleFailedException("It offers something else than before.");
            }
            return await process.RunAsync(call, services.ContextFor(package.Manifest, package.Texts, call, true), cancellationToken).ConfigureAwait(false);
        }
        finally
        {
            processes.Release(process);
        }
    }

    private static string TextOf(ModuleRegistration registration) => System.Text.Json.JsonSerializer.Serialize(registration, ModuleJson.Options);

    public ValueTask DisposeAsync()
    {
        foreach (var process in own.ToArray())
            process.End("");
        return ValueTask.CompletedTask;
    }
}
