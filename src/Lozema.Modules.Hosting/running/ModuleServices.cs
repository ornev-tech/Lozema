using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Lozema.Modules.Hosting;

/// <summary>Makes what a module can use during a call.</summary>
public sealed partial class ModuleServices(ModuleStore store, ModuleRoles roles, ModuleNetwork network, ModuleActivity activity, IOptions<ModuleOptions> options, ILoggerFactory logs)
{
    // For the context of each call.
    private readonly ModuleStore store = store;
    private readonly ModuleRoles roles = roles;
    private readonly ModuleNetwork network = network;
    private readonly ModuleActivity activity = activity;
    private readonly ILoggerFactory logs = logs;

    /// <param name="isIsolated">Whether it goes to a process of its own, which works with the tables as a database user of its own.</param>
    public IModuleContext ContextFor(ModuleManifest module, ModuleTexts texts, ModuleCall call, bool isIsolated)
    {
        ArgumentNullException.ThrowIfNull(module);
        ArgumentNullException.ThrowIfNull(call);
        return new Context(module, texts, call, this, isIsolated);
    }

    internal string BaseAddressOf(string moduleId) => $"{options.Value.PathBase}/m/{moduleId}";

    private sealed partial class Context(ModuleManifest module, ModuleTexts texts, ModuleCall call, ModuleServices from, bool isIsolated) : IModuleContext, IModuleDatabase, IModuleEvents, IModuleSettings, IModuleNetwork
    {
        private const int LargestValue = 100_000;

        public string ModuleId => module.Id;
        public SemanticVersion Version => module.Version;
        public string BaseAddress => from.BaseAddressOf(module.Id);
        public int CompanyId => call.CompanyId;
        public ModuleCaller Caller => call.Caller;
        public IModuleDatabase Database => this;
        public IModuleEvents Events => this;
        public IModuleSettings Settings => this;
        public IModuleNetwork Network => this;
        public ModuleFeatures Features { get; } = new(module, call.Features);

        public string Text(string key) => texts.Get(Caller.Language, key);

        // The digits 0 to 9 in both languages, as everywhere in the application.
        public string Text(string key, params object?[] values) => string.Format(CultureInfo.InvariantCulture, Text(key), values);

        public void Log(ModuleLogLevel level, string message)
        {
            var log = from.logs.CreateLogger("Lozema.Module." + ModuleId);
            var line = message is { Length: > 2000 } ? message[..2000] : message;
            switch (level)
            {
                case ModuleLogLevel.Error: LogError(log, line); break;
                case ModuleLogLevel.Warning: LogWarning(log, line); break;
                default: LogInformation(log, line); break;
            }
        }

        public async Task<IReadOnlyList<ModuleResult>> RunAsync(IReadOnlyList<ModuleCommand> commands, CancellationToken cancellationToken = default)
        {
            var watch = Stopwatch.StartNew();
            try
            {
                return await new ModuleDatabase(from.store, isIsolated ? from.roles : null, ModuleId, CompanyId, Version).RunAsync(commands, cancellationToken).ConfigureAwait(false);
            }
            catch (ModuleDatabaseException error) when (error.Code == Npgsql.PostgresErrorCodes.InsufficientPrivilege)
            {
                Count(ModuleActivityKind.Refused, "database: " + error.Message);
                throw;
            }
            finally
            {
                Count(ModuleActivityKind.Database, "", watch.Elapsed);
            }
        }

        public async Task<ModuleWebReply> SendAsync(ModuleWebRequest request, CancellationToken cancellationToken = default)
        {
            ArgumentNullException.ThrowIfNull(request);
            var watch = Stopwatch.StartNew();
            try
            {
                var reply = await from.network.SendAsync(module, request, cancellationToken).ConfigureAwait(false);
                Count(ModuleActivityKind.Network, request.Address.IdnHost, watch.Elapsed);
                return reply;
            }
            catch (ModuleNetworkException error)
            {
                Count(ModuleActivityKind.Refused, "network: " + error.Message, watch.Elapsed);
                throw;
            }
        }

        private void Count(ModuleActivityKind kind, string detail, TimeSpan time = default) => from.activity.Add(ModuleId, CompanyId, kind, detail, time);

        public async Task PublishAsync(string name, object data, CancellationToken cancellationToken = default)
        {
            ArgumentNullException.ThrowIfNull(data);
            if (!ModuleManifest.IsName(name))
                throw new ArgumentException("The name of an event has small letters, digits and hyphens.", nameof(name));
            Count(ModuleActivityKind.Event, name);
            await using var connection = await from.store.OpenAsync(cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("""INSERT INTO "ModuleEvents" ("ModuleId", "CompanyId", "Name", "Data") VALUES ($1, $2, $3, $4::jsonb)""", cancellationToken,
                ModuleId, CompanyId, $"{ModuleId}/{name}", Small(JsonSerializer.Serialize(data, data.GetType(), ModuleJson.Options))).ConfigureAwait(false);
        }

        public async Task<JsonNode?> ReadAsync(string key, CancellationToken cancellationToken = default)
        {
            Count(ModuleActivityKind.Setting, "read");
            await using var connection = await from.store.OpenAsync(cancellationToken).ConfigureAwait(false);
            return await connection.OneAsync<string>("""SELECT "Value"::text FROM "ModuleSettings" WHERE "ModuleId" = $1 AND "CompanyId" = $2 AND "Key" = $3""",
                cancellationToken, ModuleId, CompanyId, key).ConfigureAwait(false) is { } text ? JsonNode.Parse(text) : null;
        }

        public async Task WriteAsync(string key, JsonNode? value, CancellationToken cancellationToken = default)
        {
            if (key is not { Length: > 0 and <= 100 })
                throw new ArgumentException("A key has 1 to 100 letters.", nameof(key));
            Count(ModuleActivityKind.Setting, "write");
            await using var connection = await from.store.OpenAsync(cancellationToken).ConfigureAwait(false);
            if (value is null)
                await connection.RunAsync("""DELETE FROM "ModuleSettings" WHERE "ModuleId" = $1 AND "CompanyId" = $2 AND "Key" = $3""", cancellationToken, ModuleId, CompanyId, key).ConfigureAwait(false);
            else
                await connection.RunAsync("""
                    INSERT INTO "ModuleSettings" ("ModuleId", "CompanyId", "Key", "Value") VALUES ($1, $2, $3, $4::jsonb)
                    ON CONFLICT ("ModuleId", "CompanyId", "Key") DO UPDATE SET "Value" = excluded."Value"
                    """, cancellationToken, ModuleId, CompanyId, key, Small(value.ToJsonString(ModuleJson.Options))).ConfigureAwait(false);
        }

        private static string Small(string json) => json.Length <= LargestValue ? json : throw new ArgumentException($"A module may store at most {LargestValue / 1000} KB in one value.");

        [LoggerMessage(1, LogLevel.Information, "{Message}")]
        private static partial void LogInformation(ILogger log, string message);
        [LoggerMessage(2, LogLevel.Warning, "{Message}")]
        private static partial void LogWarning(ILogger log, string message);
        [LoggerMessage(3, LogLevel.Error, "{Message}")]
        private static partial void LogError(ILogger log, string message);
    }
}
