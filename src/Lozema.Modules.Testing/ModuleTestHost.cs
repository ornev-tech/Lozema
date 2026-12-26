using System.Data.Common;
using System.Reflection;
using System.Text.Json;
using Lozema.Modules.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;

namespace Lozema.Modules.Testing;

/// <summary>Somebody who uses the module in a test.</summary>
/// <param name="Rights">Keys of rights in the manifest. What they imply comes with them, as in the application.</param>
public sealed record TestPerson(params string[] Rights)
{
    /// <summary>The number of the person.</summary>
    public int UserId { get; init; } = 1;
    /// <summary>The name of the person.</summary>
    public string Name { get; init; } = "test-person";
    /// <summary><c>ar</c> or <c>en</c>.</summary>
    public string Language { get; init; } = "ar";
    /// <summary>The company for which the person works now.</summary>
    public int CompanyId { get; init; } = 1;
}

/// <summary>
/// Installs a module as the application does: it makes the package, checks it, makes the tables in a new PostgreSQL database and switches the module on.
/// Calls go the same way as those of a browser, with the same checks of rights. The environment variable <c>LOZEMA_TEST_DATABASE</c> names the server,
/// whose user must be allowed to make databases.
/// </summary>
public sealed class ModuleTestHost : IAsyncDisposable
{
    private static readonly string[] Endings = [".dll", ".pdb"];
    private readonly ModuleTestDatabase database;
    private readonly ServiceProvider services;
    private readonly ModuleStore store;
    private readonly ModuleRuntime runtime;
    private readonly ModuleManager manager;
    private ModulePackage package;

    private ModuleTestHost(ModuleTestDatabase database, ModulePackage package, bool isolated)
    {
        (this.database, this.package) = (database, package);
        services = new ServiceCollection().AddLogging().AddLozemaModules<Host>(new ConfigurationBuilder().Build(), options =>
        {
            (options.ConnectionString, options.MigrationConnectionString, options.AllowUnsigned, options.Isolation.All) = (database.ConnectionString, database.OwnerConnectionString, true, isolated);
        }).BuildServiceProvider();
        (store, runtime, manager) = (services.GetRequiredService<ModuleStore>(), services.GetRequiredService<ModuleRuntime>(), services.GetRequiredService<ModuleManager>());
        services.GetRequiredService<ModuleNetwork>().Instead = request => Answer is { } answer ? answer(request)
            : throw new ModuleNetworkException($"No test answers for {request.Address}. Set {nameof(ModuleTestHost)}.{nameof(Answer)}.");
    }

    /// <summary>The parts of the application that this one uses.</summary>
    internal IServiceProvider Services => services;

    /// <summary>
    /// Answers in the place of the other servers that the module asks, so a test needs none of them. Only requests to servers in <c>access.network</c> of the
    /// manifest come here; the others fail as in the application.
    /// </summary>
    public Func<ModuleWebRequest, Task<ModuleWebReply>>? Answer { get; set; }

    /// <summary>
    /// Gives features other values than their defaults, from now on. A module must work with every value that fits, so test each switch both ways.
    /// </summary>
    /// <param name="values">By key, such as <c>new() { ["new-board"] = true }</c>.</param>
    public void SetFeatures(Dictionary<string, object> values)
    {
        var given = (values ?? []).ToDictionary(one => one.Key, one => Json(one.Value));
        foreach (var (key, value) in given)
            if (Manifest.Features.FirstOrDefault(one => one.Key == key)?.Fits(value) != true)
                throw new ArgumentException($"{ModuleManifest.FileName} has no feature \"{key}\" that could have the value {value}.", nameof(values));
        services.GetRequiredService<ModuleConfigurations>().Instead = given;
    }

    /// <summary>The user of the test database who owns the tables, for a backup.</summary>
    internal string OwnerConnectionString => database.OwnerConnectionString;

    /// <summary>What the module says about itself.</summary>
    public ModuleManifest Manifest => package.Manifest;

    /// <summary>Installs the module and switches it on. Throws when the application would refuse it.</summary>
    /// <param name="folder">Where <c>module.json</c> stands. Without it, the folder is found from where the tests were built.</param>
    /// <param name="needed">The modules that this one needs, in the order in which they are installed.</param>
    /// <param name="isolated">
    /// Runs it in a process of its own, as a server does for a publisher that it does not trust. Test a module both ways when others may install it. It needs
    /// Linux with Landlock, and a test server whose user may make users.
    /// </param>
    public static async Task<ModuleTestHost> StartAsync(string? folder = null, IReadOnlyList<ModulePackage>? needed = null, bool isolated = false, CancellationToken cancellationToken = default)
    {
        folder ??= ModuleFolder.Find(AppContext.BaseDirectory) ?? throw new InvalidOperationException($"There is no {ModuleManifest.FileName} above {AppContext.BaseDirectory}.");
        return await StartAsync(PackageOf(folder), needed, isolated, cancellationToken).ConfigureAwait(false);
    }

    internal static async Task<ModuleTestHost> StartAsync(ModulePackage package, IReadOnlyList<ModulePackage>? needed, bool isolated, CancellationToken cancellationToken)
    {
        var server = Environment.GetEnvironmentVariable(ModuleTestDatabase.Variable) is { Length: > 0 } text ? text : throw new InvalidOperationException(
            $"Set {ModuleTestDatabase.Variable} to a PostgreSQL server for tests, for example Host=localhost;Database=postgres;Username=lozema_test;Password=... The user must be allowed to create databases.");
        var host = new ModuleTestHost(await ModuleTestDatabase.CreateAsync(server, cancellationToken).ConfigureAwait(false), package, isolated);
        try
        {
            foreach (var one in (needed ?? []).Append(package))
            {
                await host.manager.AddAsync(one.ToArray(), null, cancellationToken).ConfigureAwait(false);
                await host.manager.InstallAsync(one.Manifest.Id, one.Manifest.Version, ModuleApproval.Of(one.Manifest, isolated).ToText(), null, cancellationToken).ConfigureAwait(false);
                await host.manager.ActivateAsync(one.Manifest.Id, cancellationToken).ConfigureAwait(false);
            }
            return host;
        }
        catch
        {
            await host.DisposeAsync().ConfigureAwait(false);
            throw;
        }
    }

    /// <summary>The module of a folder as a package, with its assembly from the folder of the running tests.</summary>
    public static ModulePackage PackageOf(string folder)
    {
        var name = Path.GetFileNameWithoutExtension(ModuleManifest.Read(File.ReadAllBytes(Path.Combine(folder, ModuleManifest.FileName))).Assembly);
        return ModulePackage.Create(ModuleFolder.Read(folder, Endings.Select(ending => Path.Combine(AppContext.BaseDirectory, name + ending))));
    }

    /// <summary>Opens a page. Throws <see cref="ModuleAccessException"/> without the right, and <see cref="InvalidOperationException"/> when there is no such page.</summary>
    /// <param name="query">What stands behind the question mark, such as <c>new { id = 5 }</c>.</param>
    public Task<ModuleReply> PageAsync(string name = "", TestPerson? person = null, object? query = null) => CallAsync(ModuleCallKind.Page, name, person, Query(query));

    /// <summary>Draws a part at one of the <see cref="ModulePlaces"/>.</summary>
    public Task<ModuleReply> PartAsync(string place, string name, TestPerson? person = null, object? query = null) => CallAsync(ModuleCallKind.Part, $"{place}/{name}", person, Query(query));

    /// <summary>Runs an action. A mistake of the person comes as <see cref="ModuleProblem"/>.</summary>
    /// <param name="body">What the browser sends as JSON.</param>
    public async Task<JsonElement> ActionAsync(string name, object? body = null, TestPerson? person = null) =>
        (await CallAsync(ModuleCallKind.Action, name, person, ModuleRequest.Empty with { Body = Json(body ?? new { }) }).ConfigureAwait(false)).Data!.Value;

    /// <summary>Tells the module that something happened, as the application does after it was saved.</summary>
    /// <param name="eventName">The full name, such as <c>core/sales.order/update</c>.</param>
    public async Task RaiseAsync(string eventName, object data, int companyId = 1)
    {
        if (!runtime.Current.Running[Manifest.Id].Runner.Registration.Hears(eventName))
            throw new InvalidOperationException($"The module does not listen to {eventName}.");
        var happened = new ModuleEvent("test-" + Guid.NewGuid().ToString("N"), eventName, DateTimeOffset.UtcNow, Json(data));
        var call = new ModuleCall(ModuleCallKind.Event, eventName, ModuleCaller.Application, companyId, ModuleRequest.Empty with { Body = Json(happened) });
        var module = runtime.Current.Running[Manifest.Id];
        await module.Runner.RunAsync(call with { Features = services.GetRequiredService<ModuleConfigurations>().For(module, companyId) }, CancellationToken.None).ConfigureAwait(false);
    }

    /// <summary>The events that modules told so far, the oldest first.</summary>
    public async Task<IReadOnlyList<(int CompanyId, string Name, JsonElement Data)>> PublishedAsync()
    {
        await using var connection = await store.OpenAsync(CancellationToken.None).ConfigureAwait(false);
        await using var command = new NpgsqlCommand("""SELECT "CompanyId", "Name", "Data"::text FROM "ModuleEvents" ORDER BY "ModuleEventId" """, connection);
        await using var reader = await command.ExecuteReaderAsync().ConfigureAwait(false);
        var found = new List<(int, string, JsonElement)>();
        while (await reader.ReadAsync().ConfigureAwait(false))
            found.Add((reader.GetInt32(0), reader.GetString(1), JsonSerializer.Deserialize<JsonElement>(reader.GetString(2))));
        return found;
    }

    private bool IsIsolated => services.GetRequiredService<IOptions<ModuleOptions>>().Value.Isolation.All;

    /// <summary>The tables of the module, as the module sees them for a company.</summary>
    public IModuleDatabase Database(int companyId = 1) => new ModuleDatabase(store, IsIsolated ? services.GetRequiredService<ModuleRoles>() : null, Manifest.Id, companyId);

    /// <summary>
    /// Takes back all migrations and runs them again. Throws when a <c>down</c> file leaves something behind, because then the way back to an older version is not safe.
    /// The rows of the module are lost.
    /// </summary>
    public async Task CheckMigrationsAsync()
    {
        await using var tables = await services.GetRequiredService<ModuleRoles>().OpenTablesAsync(Manifest.Id, IsIsolated, CancellationToken.None).ConfigureAwait(false);
        var connection = tables.Connection;
        await using var change = await connection.BeginTransactionAsync().ConfigureAwait(false);
        await ModuleSchema.GoBackAsync(connection, package, 0, CancellationToken.None).ConfigureAwait(false);
        await using (var left = new NpgsqlCommand("""
            SELECT string_agg(name, ', ') FROM (
                SELECT relname AS name FROM pg_class WHERE relnamespace = to_regnamespace($1)
                UNION ALL SELECT proname FROM pg_proc WHERE pronamespace = to_regnamespace($1) AND proname <> $2
                UNION ALL SELECT typname FROM pg_type WHERE typnamespace = to_regnamespace($1)) things
            """, connection) { Parameters = { new() { Value = ModuleSchema.NameOf(Manifest.Id) }, new() { Value = ModuleSchema.CompanyFunction } } })
            if (await left.ExecuteScalarAsync().ConfigureAwait(false) is string names)
                throw new InvalidOperationException($"After all \"down\" files these are left: {names}.");
        await ModuleSchema.MigrateAsync(tables, package, CancellationToken.None).ConfigureAwait(false);
        await change.CommitAsync().ConfigureAwait(false);
    }

    /// <summary>
    /// Puts a newer version in the place of the module, as an administrator does. Throws <see cref="ModuleRefusalException"/> when the application would refuse it,
    /// and then the older version is still there with all its rows.
    /// </summary>
    public async Task UpdateAsync(ModulePackage newer)
    {
        ArgumentNullException.ThrowIfNull(newer);
        await manager.AddAsync(newer.ToArray(), null, CancellationToken.None).ConfigureAwait(false);
        await manager.UpdateAsync(newer.Manifest.Id, newer.Manifest.Version, ModuleApproval.Of(newer.Manifest, IsIsolated).ToText(), null, false, CancellationToken.None).ConfigureAwait(false);
        package = newer;
    }

    /// <summary>Goes back to an older version that was here before. Throws <see cref="ModuleRefusalException"/> when something would be lost.</summary>
    public async Task RollBackAsync(ModulePackage older)
    {
        ArgumentNullException.ThrowIfNull(older);
        await manager.RollBackAsync(older.Manifest.Id, older.Manifest.Version, ModuleApproval.Of(older.Manifest, IsIsolated).ToText(), null, CancellationToken.None).ConfigureAwait(false);
        package = older;
    }

    /// <summary>Switches the module off and on again.</summary>
    public async Task RestartAsync()
    {
        await manager.DeactivateAsync(Manifest.Id, CancellationToken.None).ConfigureAwait(false);
        await manager.ActivateAsync(Manifest.Id, CancellationToken.None).ConfigureAwait(false);
    }

    /// <summary>Removes the database.</summary>
    public async ValueTask DisposeAsync()
    {
        await services.DisposeAsync().ConfigureAwait(false);
        await database.DisposeAsync().ConfigureAwait(false);
    }

    private async Task<ModuleReply> CallAsync(ModuleCallKind kind, string name, TestPerson? person, ModuleRequest request)
    {
        person ??= new([.. Manifest.Rights.Select(right => right.Key)]);
        var unknown = person.Rights.Except(Manifest.Rights.Select(right => right.Key)).ToList();
        if (unknown.Count > 0)
            throw new ArgumentException($"The module has no right {string.Join(", ", unknown)}.", nameof(person));
        return await runtime.RunAsync(Manifest.Id, new(kind, name, new(person.UserId, person.Name, person.Language, Manifest.RightsWith(person.Rights)), person.CompanyId, request), CancellationToken.None).ConfigureAwait(false)
            ?? throw new InvalidOperationException($"The module has no {kind} \"{name}\".");
    }

    private static ModuleRequest Query(object? values) => ModuleRequest.Empty with
    {
        Query = values is null ? new Dictionary<string, string>() : Json(values).EnumerateObject().ToDictionary(one => one.Name, one => one.Value.ToString()),
    };

    private static JsonElement Json(object value) => JsonSerializer.SerializeToElement(value, value.GetType(), ModuleJson.Options);

    private sealed class Host : IModuleHost
    {
        public SemanticVersion CoreVersion { get; } = SemanticVersion.Parse(typeof(ModuleManager).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion.Split('+')[0]);
        public void Record(DbConnection connection, string action, ModuleManifest module, SemanticVersion? before, SemanticVersion? after) { }
        public void ForgetRights(DbConnection connection, ModuleManifest module) { }
        public Task<IReadOnlyList<NumberedEvent>> CoreEventsAsync(DbConnection connection, long after, int most, CancellationToken cancellationToken) => Task.FromResult<IReadOnlyList<NumberedEvent>>([]);
        public Task<long> LastCoreEventAsync(DbConnection connection, CancellationToken cancellationToken) => Task.FromResult(0L);
    }
}
