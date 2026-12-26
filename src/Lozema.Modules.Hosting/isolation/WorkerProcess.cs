using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Lozema.Modules.Worker;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>
/// One process of a module, for one company. Everything that comes from it can be a lie, so each message is checked, and one that does not fit ends the process.
/// </summary>
internal sealed class WorkerProcess : IDisposable
{
    private const int MostAsks = 1000;
    private const int AsksAtOnce = 4;
    private const int MostLogLines = 200;
    private const int LongestText = 2000;
    private static readonly TimeSpan ForStopping = TimeSpan.FromSeconds(2);

    /// <summary>A call that has not ended.</summary>
    private sealed class Waiting(IModuleContext context) : IDisposable
    {
        public IModuleContext Context { get; } = context;
        public TaskCompletionSource<WireMessage> Answer { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        /// <summary>Ends what the application does for the call.</summary>
        public CancellationTokenSource Stop { get; } = new();
        public int Asks, LogLines;
        public void Dispose() => Stop.Dispose();
    }

    private sealed record Setting(string Key, JsonNode? Value);

    private readonly Process process;
    private readonly Wire wire;
    private readonly ConcurrentDictionary<int, Waiting> calls = new();
    private readonly SemaphoreSlim asks = new(AsksAtOnce);
    private readonly StringBuilder errors = new();
    private readonly TaskCompletionSource<WireMessage> ready = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private readonly Action<WorkerProcess, string> ended;
    private int lastCall;
    private int isEnded;

    private WorkerProcess(ModuleManifest module, Process process, Action<WorkerProcess, string> ended)
    {
        (Module, this.process, this.ended) = (module, process, ended);
        wire = new(process.StandardOutput.BaseStream, process.StandardInput.BaseStream, Wire.LongestFromModule, Wire.LongestToModule);
    }

    public ModuleManifest Module { get; }
    /// <summary>The company that it works for. Null until its first call.</summary>
    public int? CompanyId { get; set; }
    public ModuleRegistration Registration { get; private set; } = null!;
    /// <summary>How many callers hold it now. Changed only under the lock of <see cref="ModuleProcesses"/>.</summary>
    public int Users { get; set; }
    public DateTime LastUse { get; set; } = DateTime.UtcNow;
    public bool IsEnded => Volatile.Read(ref isEnded) != 0;
    public int Id => process.Id;
    /// <summary>For <see cref="ModuleProcesses"/>: what it used at the last look.</summary>
    public TimeSpan UsedProcessor { get; set; }
    public int BusyLooks { get; set; }

    /// <summary>Starts a process and gives it the package. Throws <see cref="ModuleRefusalException"/> when it does not run.</summary>
    /// <param name="ended">Hears once that it is over, and why. The reason is empty when the application itself wanted it.</param>
    public static async Task<WorkerProcess> StartAsync(string worker, ModulePackage package, string baseAddress, int memoryMegabytes, Action<WorkerProcess, string> ended, CancellationToken cancellationToken)
    {
        var start = new ProcessStartInfo(WorkerFiles.Dotnet) { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, WorkingDirectory = "/" };
        foreach (var part in new[] { "exec", worker, "fence", WorkerFiles.Dotnet, memoryMegabytes.ToString(CultureInfo.InvariantCulture) })
            start.ArgumentList.Add(part);
        // The variables of the application can hold passwords.
        start.Environment.Clear();
        start.Environment["DOTNET_ROOT"] = Path.GetDirectoryName(WorkerFiles.Dotnet);
        start.Environment["DOTNET_EnableDiagnostics"] = "0";
        // It would need a file in memory that can be written and run.
        start.Environment["DOTNET_EnableWriteXorExecute"] = "0";
        start.Environment["DOTNET_GCHeapHardLimit"] = "0x" + ((long)memoryMegabytes << 20).ToString("X", CultureInfo.InvariantCulture);
        Process process;
        try
        {
            process = Process.Start(start)!;
        }
        catch (System.ComponentModel.Win32Exception error)
        {
            throw new ModuleRefusalException(ModuleObstacles.NoIsolation, error.Message);
        }
        var one = new WorkerProcess(package.Manifest, process, ended);
        try
        {
            await one.BeginAsync(package, baseAddress, cancellationToken).ConfigureAwait(false);
            return one;
        }
        catch
        {
            one.End("");
            throw;
        }
    }

    private async Task BeginAsync(ModulePackage package, string baseAddress, CancellationToken cancellationToken)
    {
        // When the memory of the server is short, Linux ends this one first.
        try
        {
            await File.WriteAllTextAsync($"/proc/{process.Id}/oom_score_adj", "900", cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            // It has ended already, which shows below, or this server does not allow it.
        }
        _ = Task.Factory.StartNew(ReadErrors, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default);
        _ = Task.Factory.StartNew(Listen, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default);
        WireMessage answer;
        try
        {
            await wire.WriteAsync(new(WireKind.Begin, Text: baseAddress), cancellationToken).ConfigureAwait(false);
            await wire.WriteFrameAsync(package.ToArray(), cancellationToken).ConfigureAwait(false);
            answer = await ready.Task.WaitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (Exception error) when (error is IOException or ObjectDisposedException)
        {
            answer = await ready.Task.WaitAsync(TimeSpan.FromSeconds(5), cancellationToken).ConfigureAwait(false);
        }
        if (answer.Kind != WireKind.Ready)
            throw Said() is { } text && text.Contains("cannot isolate a module: ", StringComparison.Ordinal)
                ? new ModuleRefusalException(ModuleObstacles.NoIsolation, text[(text.IndexOf("cannot isolate a module: ", StringComparison.Ordinal) + 25)..].Split('\n')[0].Trim())
                : new ModuleRefusalException(ModuleObstacles.DoesNotStart, Short(answer.Text) is { Length: > 0 } reason ? reason : "Its process ended at once.");
        Registration = answer.Data?.Deserialize<ModuleRegistration>(ModuleJson.Options) ?? throw new ModuleRefusalException(ModuleObstacles.DoesNotStart, "It does not say what it offers.");
        if (Registration.Problems(Module).Take(10).ToList() is { Count: > 0 } problems)
            throw new ModuleRefusalException(ModuleObstacles.DoesNotStart, string.Join(" ", problems));
    }

    /// <summary>Runs a call. When nobody waits any more and the module goes on, the process is ended.</summary>
    public async Task<ModuleReply> RunAsync(ModuleCall call, IModuleContext context, CancellationToken cancellationToken)
    {
        var number = Interlocked.Increment(ref lastCall);
        var waiting = calls[number] = new(context);
        try
        {
            if (IsEnded)
                throw new ModuleFailedException("Its process has ended.");
            await wire.WriteAsync(new(WireKind.Call, number, Data: Wire.ToJson(call)), cancellationToken).ConfigureAwait(false);
            var answer = await waiting.Answer.Task.WaitAsync(cancellationToken).ConfigureAwait(false);
            return answer.Kind switch
            {
                WireKind.Reply => ReplyOf(answer, call.Kind),
                WireKind.Problem => throw new ModuleProblem(Short(answer.Text), answer.Name is null ? null : Short(answer.Name)),
                _ => throw new ModuleFailedException(Short(answer.Text)),
            };
        }
        catch (JsonException error)
        {
            throw new ModuleFailedException("The answer does not have the expected form.", error);
        }
        catch (Exception error) when (error is IOException or ObjectDisposedException)
        {
            throw new ModuleFailedException("Its process has ended.", error);
        }
        finally
        {
            if (waiting.Answer.Task.IsCompleted)
                Forget(number);
            else
                _ = StopAsync(number, waiting);
        }
    }

    private static ModuleReply ReplyOf(WireMessage answer, ModuleCallKind kind)
    {
        var reply = answer.Data?.Deserialize<ModuleReply>(ModuleJson.Options) ?? throw new ModuleFailedException("The answer is empty.");
        // An action may answer null, which JSON does not tell from no answer.
        return kind == ModuleCallKind.Action && reply.Data is null ? reply with { Data = JsonElement.Parse("null") } : reply;
    }

    private async Task StopAsync(int number, Waiting waiting)
    {
        await waiting.Stop.CancelAsync().ConfigureAwait(false);
        // Not waited for: the module may have stopped reading.
        _ = TellAsync(new(WireKind.Cancel, number));
        try
        {
            await waiting.Answer.Task.WaitAsync(ForStopping).ConfigureAwait(false);
        }
        catch (TimeoutException)
        {
            End("It went on after a call had to stop.");
        }
        Forget(number);
    }

    private void Forget(int number)
    {
        if (calls.TryRemove(number, out var waiting))
            waiting.Dispose();
    }

    private async Task TellAsync(WireMessage message)
    {
        try
        {
            await wire.WriteAsync(message, CancellationToken.None).ConfigureAwait(false);
        }
        catch (Exception error) when (error is IOException or ObjectDisposedException)
        {
            // It has ended.
        }
    }

    private void Listen()
    {
        try
        {
            while (wire.Read() is { } message)
                Take(message);
            End(Said() is { Length: > 0 } text ? $"It ended by itself: {text}" : "It ended by itself.");
        }
        catch (InvalidDataException error)
        {
            End($"It sent something wrong: {error.Message}");
        }
        catch (Exception error) when (error is IOException or ObjectDisposedException)
        {
            End("It ended by itself.");
        }
    }

    private void Take(WireMessage message)
    {
        if (Registration is null && !ready.Task.IsCompleted)
        {
            if (message.Kind is not (WireKind.Ready or WireKind.Failed))
                throw new InvalidDataException($"{message.Kind} before the beginning.");
            ready.TrySetResult(message);
            return;
        }
        if (!calls.TryGetValue(message.Call, out var call))
        {
            // Something that the module still does after its answer. Nobody needs it any more.
            if (message.Kind is WireKind.Log && message.Call > 0 && message.Call <= Volatile.Read(ref lastCall))
                return;
            if (message.Kind is WireKind.Ask && message.Call > 0 && message.Call <= Volatile.Read(ref lastCall))
            {
                asks.Wait();
                _ = TellAsync(new(WireKind.Failed, message.Call, message.Ask, Text: "The call has ended.")).ContinueWith(_ => asks.Release(), TaskScheduler.Default);
                return;
            }
            throw new InvalidDataException($"{message.Kind} for a call that nobody made.");
        }
        switch (message.Kind)
        {
            case WireKind.Reply or WireKind.Problem or WireKind.Failed:
                // Stays in the list until whoever waits has it, so a second answer is noticed here.
                if (!call.Answer.TrySetResult(message))
                    throw new InvalidDataException("A second answer to one call.");
                break;
            case WireKind.Log:
                if (Interlocked.Increment(ref call.LogLines) <= MostLogLines)
                    call.Context.Log(Enum.TryParse<ModuleLogLevel>(message.Name, out var level) ? level : ModuleLogLevel.Information, Short(message.Text));
                break;
            case WireKind.Ask:
                if (Interlocked.Increment(ref call.Asks) > MostAsks)
                    throw new InvalidDataException($"More than {MostAsks} questions in one call.");
                // Reads nothing more until one of the questions before has its answer, so a module cannot fill the memory with them.
                asks.Wait();
                _ = Task.Run(() => AnswerAsync(message, call));
                break;
            default:
                throw new InvalidDataException($"{message.Kind} is not for a module to say.");
        }
    }

    private async Task AnswerAsync(WireMessage asked, Waiting call)
    {
        WireMessage answer;
        try
        {
            answer = new(WireKind.Answer, asked.Call, asked.Ask, Data: await DoAsync(asked, call.Context, call.Stop.Token).ConfigureAwait(false));
        }
        catch (ModuleDatabaseException error)
        {
            answer = new(WireKind.Failed, asked.Call, asked.Ask, WireFailures.Database, Wire.ToJson(new DatabaseFailure(error.Code, error.Constraint)), error.Message);
        }
        catch (ModuleNetworkException error)
        {
            answer = new(WireKind.Failed, asked.Call, asked.Ask, WireFailures.Network, Text: error.Message);
        }
        catch (ModuleMisuseException error)
        {
            End(error.Message);
            asks.Release();
            return;
        }
#pragma warning disable CA1031 // The module gets an answer in any case.
        catch (Exception error)
#pragma warning restore CA1031
        {
            // Only what this package says itself. Other messages could name the server of the database.
            answer = new(WireKind.Failed, asked.Call, asked.Ask, Text: error is ArgumentException or InvalidOperationException and not ObjectDisposedException ? error.Message : "The application could not do it now.");
        }
        try
        {
            await TellAsync(answer).ConfigureAwait(false);
        }
        catch (InvalidDataException error)
        {
            await TellAsync(new(WireKind.Failed, asked.Call, asked.Ask, Text: error.Message)).ConfigureAwait(false);
        }
        finally
        {
            asks.Release();
        }
    }

    /// <summary>The same way that a module inside the application goes, so there is one place that checks.</summary>
    private static async Task<JsonElement?> DoAsync(WireMessage asked, IModuleContext context, CancellationToken cancellationToken)
    {
        T Read<T>() where T : class
        {
            try
            {
                return asked.Data?.Deserialize<T>(ModuleJson.Options) ?? throw new ArgumentException("The question is empty.");
            }
            catch (JsonException error)
            {
                throw new ArgumentException("The question does not have the expected form.", error);
            }
        }

        switch (asked.Name)
        {
            case WireAsks.Database:
                var commands = Read<IReadOnlyList<ModuleCommand>>();
                if (commands.Any(command => command is not { Sql: not null, Values: not null }))
                    throw new ArgumentException("A command is empty.");
                return Wire.ToJson(await context.Database.RunAsync(commands, cancellationToken).ConfigureAwait(false));
            case WireAsks.Publish:
                var happened = Read<Setting>();
                await context.Events.PublishAsync(happened.Key ?? "", happened.Value ?? new JsonObject(), cancellationToken).ConfigureAwait(false);
                return null;
            case WireAsks.ReadSetting:
                return Wire.ToJson(await context.Settings.ReadAsync(Read<Setting>().Key ?? "", cancellationToken).ConfigureAwait(false));
            case WireAsks.WriteSetting:
                var setting = Read<Setting>();
                await context.Settings.WriteAsync(setting.Key ?? "", setting.Value, cancellationToken).ConfigureAwait(false);
                return null;
            case WireAsks.Network:
                var request = Read<ModuleWebRequest>();
                if (request is not { Address: not null, Headers: not null })
                    throw new ArgumentException("The request has no address.");
                return Wire.ToJson(await context.Network.SendAsync(request, cancellationToken).ConfigureAwait(false));
            default:
                throw new ArgumentException("Nobody knows this question.");
        }
    }

    /// <summary>Ends the process at once, whatever it does.</summary>
    /// <param name="reason">Empty when it did nothing wrong.</param>
    public void End(string reason)
    {
        if (Interlocked.Exchange(ref isEnded, 1) != 0)
            return;
        try
        {
            process.Kill(entireProcessTree: false);
        }
        catch (InvalidOperationException)
        {
            // It has ended.
        }
        // Counted before anybody hears of it. Otherwise the next look at modules in trouble could miss this end.
        ended(this, Short(reason));
        ready.TrySetResult(new(WireKind.Failed, Text: ""));
        foreach (var call in calls.Values)
        {
            call.Answer.TrySetResult(new(WireKind.Failed, Text: reason.Length > 0 ? reason : "Its process was stopped."));
            try
            {
                call.Stop.Cancel();
            }
            catch (ObjectDisposedException)
            {
                // The call has just ended.
            }
        }
        // Takes the entry from the list of processes. The pipes close by themselves then.
        _ = Task.Run(async () =>
        {
            await process.WaitForExitAsync().ConfigureAwait(false);
            process.Dispose();
        });
    }

    public void Dispose() => End("");

    private void ReadErrors()
    {
        try
        {
            var part = new char[1024];
            for (int read; (read = process.StandardError.Read(part)) > 0;)
                lock (errors)
                    if (errors.Length < LongestText)
                        errors.Append(part, 0, Math.Min(read, LongestText - errors.Length));
        }
        catch (Exception error) when (error is IOException or ObjectDisposedException or InvalidOperationException)
        {
            // It has ended.
        }
    }

    /// <summary>What it wrote before it ended.</summary>
    private string Said()
    {
        try
        {
            process.WaitForExit(500);
        }
        catch (InvalidOperationException)
        {
            // Gone already.
        }
        lock (errors)
            return errors.ToString().Trim();
    }

    private static string Short(string? text) => text is { Length: > LongestText } ? text[..LongestText] : text ?? "";
}
