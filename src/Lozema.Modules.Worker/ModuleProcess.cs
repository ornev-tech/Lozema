using System.Collections.Concurrent;
using System.Text.Json;

namespace Lozema.Modules.Worker;

/// <summary>The one module of this process. It has no way out but the pipe to the application.</summary>
internal sealed class ModuleProcess : IDisposable
{
    private readonly Wire wire;
    private readonly ModulePackage package;
    private readonly ModuleApplication application;
    private readonly string baseAddress;
    private readonly ConcurrentDictionary<int, CancellationTokenSource> calls = new();
    private readonly ConcurrentDictionary<(int Call, int Ask), TaskCompletionSource<WireMessage>> asked = new();
    private int lastAsk;

    private ModuleProcess(Wire wire, ModulePackage package, string baseAddress)
    {
        (this.wire, this.package, this.baseAddress) = (wire, package, baseAddress);
        application = new ModuleAssemblies(package).Start();
    }

    public static int Run()
    {
        using var input = Console.OpenStandardInput();
        using var output = Console.OpenStandardOutput();
        using var wire = new Wire(input, output, Wire.LongestToModule, Wire.LongestFromModule);
        // What a module writes to the console would destroy the messages.
        Console.SetOut(TextWriter.Null);
        Console.SetIn(TextReader.Null);
        try
        {
            // Before a single byte of the package is read.
            CallFence.Close();
            if (wire.Read() is not { Kind: WireKind.Begin } begin || wire.ReadFrame() is not { } content)
                return 1;
            using var process = new ModuleProcess(wire, ModulePackage.Read(content), begin.Text ?? "");
            wire.WriteAsync(new(WireKind.Ready, Data: Wire.ToJson(process.application.Registration)), CancellationToken.None).GetAwaiter().GetResult();
            process.Listen();
            return 0;
        }
#pragma warning disable CA1031 // Whatever a module does wrong in its first step, the application must learn the reason.
        catch (Exception error)
#pragma warning restore CA1031
        {
            wire.WriteAsync(new(WireKind.Failed, Text: Said(error)), CancellationToken.None).GetAwaiter().GetResult();
            return 1;
        }
    }

    public void Dispose()
    {
        foreach (var call in calls.Values)
            call.Dispose();
    }

    /// <summary>Until the application closes the pipe.</summary>
    private void Listen()
    {
        while (wire.Read() is { } message)
            switch (message.Kind)
            {
                case WireKind.Call:
                    var stop = new CancellationTokenSource();
                    calls[message.Call] = stop;
                    _ = Task.Run(() => AnswerAsync(message, stop));
                    break;
                case WireKind.Cancel when calls.TryGetValue(message.Call, out var running):
                    try
                    {
                        running.Cancel();
                    }
                    catch (ObjectDisposedException)
                    {
                        // It has just ended.
                    }
                    break;
                case WireKind.Answer or WireKind.Failed when asked.TryRemove((message.Call, message.Ask), out var waiting):
                    waiting.TrySetResult(message);
                    break;
            }
    }

    private async Task AnswerAsync(WireMessage message, CancellationTokenSource stop)
    {
        WireMessage answer;
        try
        {
            var call = message.Data!.Value.Deserialize<ModuleCall>(ModuleJson.Options)!;
            var reply = await application.RunAsync(call, new RemoteContext(this, message.Call, call), stop.Token).ConfigureAwait(false);
            answer = new(WireKind.Reply, message.Call, Data: Wire.ToJson(reply));
        }
        catch (ModuleProblem problem)
        {
            answer = new(WireKind.Problem, message.Call, Name: problem.Field, Text: problem.Message);
        }
#pragma warning disable CA1031 // The application writes it to its log, and the module goes on.
        catch (Exception error)
#pragma warning restore CA1031
        {
            answer = new(WireKind.Failed, message.Call, Text: Said(error));
        }
        calls.TryRemove(message.Call, out _);
        stop.Dispose();
        try
        {
            await wire.WriteAsync(answer, CancellationToken.None).ConfigureAwait(false);
        }
        catch (InvalidDataException error)
        {
            await wire.WriteAsync(new(WireKind.Failed, message.Call, Text: error.Message), CancellationToken.None).ConfigureAwait(false);
        }
    }

    private static string Said(Exception error) => (error is System.Reflection.TargetInvocationException { InnerException: { } inner } ? inner : error) switch
    {
        ModulePackageException problems => string.Join(" ", problems.Problems),
        var other => other.Message,
    };

    /// <summary>What a module uses during a call. Everything but its texts comes from the application, which looks whether the module may have it.</summary>
    private sealed class RemoteContext(ModuleProcess process, int number, ModuleCall call) : IModuleContext, IModuleDatabase, IModuleEvents, IModuleSettings, IModuleNetwork
    {
        private sealed record Setting(string Key, System.Text.Json.Nodes.JsonNode? Value);

        public string ModuleId => process.package.Manifest.Id;
        public SemanticVersion Version => process.package.Manifest.Version;
        public string BaseAddress => process.baseAddress;
        public int CompanyId => call.CompanyId;
        public ModuleCaller Caller => call.Caller;
        public IModuleDatabase Database => this;
        public IModuleEvents Events => this;
        public IModuleSettings Settings => this;
        public IModuleNetwork Network => this;
        public ModuleFeatures Features { get; } = new(process.package.Manifest, call.Features);

        public string Text(string key) => process.package.Texts.Get(Caller.Language, key);
        public string Text(string key, params object?[] values) => string.Format(System.Globalization.CultureInfo.InvariantCulture, Text(key), values);

        public void Log(ModuleLogLevel level, string message) =>
            process.wire.WriteAsync(new(WireKind.Log, number, Name: level.ToString(), Text: message is { Length: > 2000 } ? message[..2000] : message), CancellationToken.None).GetAwaiter().GetResult();

        public async Task<IReadOnlyList<ModuleResult>> RunAsync(IReadOnlyList<ModuleCommand> commands, CancellationToken cancellationToken = default) =>
            (await AskAsync(WireAsks.Database, Wire.ToJson(commands), cancellationToken).ConfigureAwait(false))!.Value.Deserialize<IReadOnlyList<ModuleResult>>(ModuleJson.Options)!;

        public Task PublishAsync(string name, object data, CancellationToken cancellationToken = default)
        {
            ArgumentNullException.ThrowIfNull(data);
            return AskAsync(WireAsks.Publish, Wire.ToJson(new Setting(name, JsonSerializer.SerializeToNode(data, data.GetType(), ModuleJson.Options))), cancellationToken);
        }

        public async Task<System.Text.Json.Nodes.JsonNode?> ReadAsync(string key, CancellationToken cancellationToken = default) =>
            await AskAsync(WireAsks.ReadSetting, Wire.ToJson(new Setting(key, null)), cancellationToken).ConfigureAwait(false) is { ValueKind: not JsonValueKind.Null } value
                ? value.Deserialize<System.Text.Json.Nodes.JsonNode>(ModuleJson.Options) : null;

        public Task WriteAsync(string key, System.Text.Json.Nodes.JsonNode? value, CancellationToken cancellationToken = default) => AskAsync(WireAsks.WriteSetting, Wire.ToJson(new Setting(key, value)), cancellationToken);

        public async Task<ModuleWebReply> SendAsync(ModuleWebRequest request, CancellationToken cancellationToken = default) =>
            (await AskAsync(WireAsks.Network, Wire.ToJson(request), cancellationToken).ConfigureAwait(false))!.Value.Deserialize<ModuleWebReply>(ModuleJson.Options)!;

        private async Task<JsonElement?> AskAsync(string name, JsonElement data, CancellationToken cancellationToken)
        {
            var place = (number, Interlocked.Increment(ref process.lastAsk));
            var waiting = process.asked[place] = new(TaskCreationOptions.RunContinuationsAsynchronously);
            try
            {
                await process.wire.WriteAsync(new(WireKind.Ask, place.number, place.Item2, name, data), cancellationToken).ConfigureAwait(false);
                var answer = await waiting.Task.WaitAsync(cancellationToken).ConfigureAwait(false);
                return answer.Kind == WireKind.Answer ? answer.Data : throw (answer.Name switch
                {
                    WireFailures.Database when answer.Data?.Deserialize<DatabaseFailure>(ModuleJson.Options) is { } failure => new ModuleDatabaseException(answer.Text ?? "", failure.Code, failure.Constraint),
                    WireFailures.Network => new ModuleNetworkException(answer.Text ?? ""),
                    _ => new InvalidOperationException(answer.Text),
                });
            }
            finally
            {
                process.asked.TryRemove(place, out _);
            }
        }
    }
}
