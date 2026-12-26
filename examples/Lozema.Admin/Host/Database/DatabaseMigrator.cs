using System.Reflection;
using FluentMigrator;
using FluentMigrator.Runner;
using Npgsql;

namespace Lozema.Admin.Host.Database;

/// <summary>
/// Applies the numbered migrations. "Data:Migrations" may name a second database user that is allowed to change tables,
/// so that the user of the running application is not.
/// </summary>
public sealed partial class DatabaseMigrator(IConfiguration configuration, ILoggerFactory logs, ILogger<DatabaseMigrator> log)
{
    /// <summary>Any fixed number. Two servers that start together wait for each other on it.</summary>
    private const long LockId = 5_020_261_223;

    public static IReadOnlyList<long> KnownVersions { get; } =
        [.. typeof(DatabaseMigrator).Assembly.GetTypes().Select(t => t.GetCustomAttribute<MigrationAttribute>()?.Version).OfType<long>().Order()];

    private string ApplicationConnection => configuration["Data:Default:ConnectionString"] is { Length: > 0 } text
        ? text
        : throw new InvalidOperationException("The database is not set. Give Lozema_Data__Default__ConnectionString, see examples/Lozema.Admin/README.md.");

    private string MigrationConnection => configuration["Data:Migrations:ConnectionString"] is { Length: > 0 } text ? text : ApplicationConnection;

    /// <summary>Updates the database during development. Elsewhere it refuses to start on a database that is behind.</summary>
    public void PrepareForStart()
    {
        if (configuration.GetValue<bool>("Database:MigrateOnStart"))
            Up();
        else if (Pending() is { Count: > 0 } pending)
            throw new InvalidOperationException($"The database misses {pending.Count} migrations, the first is {pending[0]}. Run the \"migrate\" command.");
    }

    public IReadOnlyList<long> Pending()
    {
        using var connection = new NpgsqlConnection(ApplicationConnection);
        connection.Open();
        using var exists = new NpgsqlCommand("""SELECT to_regclass('"VersionInfo"') IS NOT NULL""", connection);
        if (exists.ExecuteScalar() is not true)
            return KnownVersions;

        var applied = new HashSet<long>();
        using var command = new NpgsqlCommand("""SELECT "Version" FROM "VersionInfo" """, connection);
        using var reader = command.ExecuteReader();
        while (reader.Read())
            applied.Add(reader.GetInt64(0));
        return [.. KnownVersions.Where(v => !applied.Contains(v))];
    }

    public void Up() => Run(runner => runner.MigrateUp());

    /// <summary>Goes back to a version. 0 removes every table. Data in what is removed is lost.</summary>
    public void Down(long version)
    {
        if (version != 0 && !KnownVersions.Contains(version))
            throw new ArgumentOutOfRangeException(nameof(version), version, "There is no migration with this number.");
        Run(runner => runner.MigrateDown(version));
    }

    private void Run(Action<IMigrationRunner> work)
    {
        // Without a pool, closing the connection releases the lock. A pooled one stays open and would keep the next server waiting.
        using var gate = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(MigrationConnection) { Pooling = false }.ConnectionString);
        gate.Open();
        using (var wait = new NpgsqlCommand($"SELECT pg_advisory_lock({LockId})", gate) { CommandTimeout = 300 })
            wait.ExecuteNonQuery();

        using var services = new ServiceCollection()
            .AddFluentMigratorCore()
            .AddSingleton(logs)
            .AddSingleton(typeof(ILogger<>), typeof(Logger<>))
            .ConfigureRunner(runner => runner
                .AddPostgres()
                .WithGlobalConnectionString(MigrationConnection)
                .ScanIn(typeof(DatabaseMigrator).Assembly).For.Migrations())
            .BuildServiceProvider();
        using var scope = services.CreateScope();
        work(scope.ServiceProvider.GetRequiredService<IMigrationRunner>());
        // A connection remembers the indexes as they were when it first saw them. If a migration replaced a function in between, such as
        // that of the search text, it would never use the index again, so the application begins with new ones.
        using (var pool = new NpgsqlConnection(MigrationConnection))
            NpgsqlConnection.ClearPool(pool);
        LogState(KnownVersions.Count - Pending().Count, KnownVersions.Count);
    }

    [LoggerMessage(1, LogLevel.Information, "Database migrations: {Applied} of {Known} applied")]
    private partial void LogState(int applied, int known);
}
