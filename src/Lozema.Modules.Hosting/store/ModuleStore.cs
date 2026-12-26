using System.Data.Common;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>A module that is installed.</summary>
/// <param name="Problem">Why it does not run although it is switched on. Null when all is well.</param>
public sealed record InstalledModule(string Id, SemanticVersion Version, bool IsActive, DateTime InstalledDate, DateTime? UpdatedDate, string? Problem)
{
    /// <summary>The number of the change of its version that has not ended. The module stands still until then.</summary>
    public int? UpdateId { get; init; }
    /// <summary>Which releases of it are offered.</summary>
    public ReleaseChannel Channel { get; init; }
    /// <summary>Whether the server installs its updates by itself.</summary>
    public bool IsAutomatic { get; init; }
    /// <summary>Whether it runs in a process of its own. That never changes, because its tables belong to another database user then.</summary>
    public bool IsIsolated { get; init; }
    /// <summary>What somebody agreed to.</summary>
    public ModuleApproval? Approval { get; init; }
    /// <summary>Why it was stopped at once, as <see cref="ModuleRefusalException.ToText"/> writes it. Null after somebody switched it on again.</summary>
    public string? Stopped { get; init; }
}

/// <summary>A package that somebody brought to the server.</summary>
/// <param name="Publisher">The name in the settings of whoever signed it. Null when nobody known did.</param>
public sealed record StoredPackage(string Id, SemanticVersion Version, string Checksum, string? Publisher, DateTime AddedDate);

/// <summary>
/// Everything about modules in the database. The packages are stored there too, so a new server, a new build of the application and a backup
/// have them without copying any folder.
/// </summary>
public sealed class ModuleStore(IOptions<ModuleOptions> options)
{
    /// <summary>Any fixed number. Changes of modules wait for each other on it, on every server.</summary>
    private const long LockId = 5_020_261_225;

    public async Task<NpgsqlConnection> OpenAsync(CancellationToken cancellationToken) => await OpenAsync(options.Value.ConnectionString, cancellationToken).ConfigureAwait(false);

    /// <summary>For changes of tables.</summary>
    public async Task<NpgsqlConnection> OpenForMigrationsAsync(CancellationToken cancellationToken) =>
        await OpenAsync(options.Value.MigrationConnectionString is { Length: > 0 } text ? text : options.Value.ConnectionString, cancellationToken).ConfigureAwait(false);

    private static async Task<NpgsqlConnection> OpenAsync(string text, CancellationToken cancellationToken)
    {
        var connection = new NpgsqlConnection(text);
        try
        {
            await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
            return connection;
        }
        catch
        {
            await connection.DisposeAsync().ConfigureAwait(false);
            throw;
        }
    }

    /// <summary>Waits until no other server changes a module.</summary>
    public async Task<IAsyncDisposable> LockAsync(CancellationToken cancellationToken) => (await LockAsync("SELECT pg_advisory_lock($1) IS NOT NULL", cancellationToken).ConfigureAwait(false))!;

    /// <summary>Null when a server changes a module now.</summary>
    public Task<IAsyncDisposable?> TryLockAsync(CancellationToken cancellationToken) => LockAsync("SELECT pg_try_advisory_lock($1)", cancellationToken);

    /// <summary>The lock ends when the connection closes, so it must not come from a pool.</summary>
    private async Task<IAsyncDisposable?> LockAsync(string sql, CancellationToken cancellationToken)
    {
        var connection = await OpenAsync(new NpgsqlConnectionStringBuilder(options.Value.ConnectionString) { Pooling = false, CommandTimeout = 0 }.ConnectionString, cancellationToken).ConfigureAwait(false);
        try
        {
            if (await connection.OneAsync<bool>(sql, cancellationToken, LockId).ConfigureAwait(false))
                return connection;
        }
        catch
        {
            await connection.DisposeAsync().ConfigureAwait(false);
            throw;
        }
        await connection.DisposeAsync().ConfigureAwait(false);
        return null;
    }

    /// <summary>Another text after anything changed in the installed modules and packages. The places in the events are left out, because they change all the time.</summary>
    internal static Task<string?> StateAsync(DbConnection connection, CancellationToken cancellationToken) => connection.OneAsync<string>("""
        SELECT md5(concat((SELECT string_agg((to_jsonb(m) - 'CoreEvent' - 'ModuleEvent' - 'EventTries')::text, '|' ORDER BY m."ModuleId") FROM "Modules" m), '#',
            (SELECT string_agg(concat_ws(' ', p."ModuleId", p."Version", p."Checksum"), '|' ORDER BY p."ModuleId", p."Version") FROM "ModulePackages" p)))
        """, cancellationToken);

    public static Task<List<InstalledModule>> InstalledAsync(DbConnection connection, CancellationToken cancellationToken) =>
        connection.ReadAsync("""SELECT "ModuleId", "Version", "IsActive", "InstalledDate", "UpdatedDate", "Problem", "UpdateId", "Channel", "IsAutomatic", "IsIsolated", "Approval", "Stopped" FROM "Modules" ORDER BY "ModuleId" """,
            row => new InstalledModule(row.GetString(0), SemanticVersion.Parse(row.GetString(1)), row.GetBoolean(2), row.GetDateTime(3),
                row.IsDBNull(4) ? null : row.GetDateTime(4), row.IsDBNull(5) ? null : row.GetString(5)) { UpdateId = row.IsDBNull(6) ? null : row.GetInt32(6), Channel = Enum.Parse<ReleaseChannel>(row.GetString(7)), IsAutomatic = row.GetBoolean(8),
                    IsIsolated = row.GetBoolean(9), Approval = row.IsDBNull(10) ? null : ModuleApproval.FromText(row.GetString(10)), Stopped = row.IsDBNull(11) ? null : row.GetString(11) }, cancellationToken);

    public static Task<List<StoredPackage>> PackagesAsync(DbConnection connection, CancellationToken cancellationToken) =>
        connection.ReadAsync("""SELECT "ModuleId", "Version", "Checksum", "Publisher", "AddedDate" FROM "ModulePackages" ORDER BY "ModuleId", "AddedDate" DESC""",
            row => new StoredPackage(row.GetString(0), SemanticVersion.Parse(row.GetString(1)), row.GetString(2), row.IsDBNull(3) ? null : row.GetString(3), row.GetDateTime(4)), cancellationToken);

    public static async Task<ModulePackage?> PackageAsync(DbConnection connection, string id, SemanticVersion version, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(version);
        var found = await connection.ReadAsync("""SELECT "Content" FROM "ModulePackages" WHERE "ModuleId" = $1 AND "Version" = $2""", row => (byte[])row[0], cancellationToken, id, version.ToString()).ConfigureAwait(false);
        return found is [var content] ? ModulePackage.Read(content) : null;
    }
}

/// <summary>Commands with parameters by their place, <c>$1</c>, <c>$2</c> and so on. They join the transaction of the connection.</summary>
internal static class Sql
{
    public static async Task<int> RunAsync(this DbConnection connection, string sql, CancellationToken cancellationToken, params object?[] values)
    {
        await using var command = Command(connection, sql, values);
        return await command.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public static async Task<List<T>> ReadAsync<T>(this DbConnection connection, string sql, Func<DbDataReader, T> read, CancellationToken cancellationToken, params object?[] values)
    {
        await using var command = Command(connection, sql, values);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        var rows = new List<T>();
        while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
            rows.Add(read(reader));
        return rows;
    }

    public static async Task<T?> OneAsync<T>(this DbConnection connection, string sql, CancellationToken cancellationToken, params object?[] values)
    {
        await using var command = Command(connection, sql, values);
        return await command.ExecuteScalarAsync(cancellationToken).ConfigureAwait(false) is T value ? value : default;
    }

    /// <summary>A name that PostgreSQL takes as it is.</summary>
    public static string Name(string name) => $"\"{name.Replace("\"", "\"\"", StringComparison.Ordinal)}\"";

    private static DbCommand Command(DbConnection connection, string sql, object?[] values)
    {
        var command = connection.CreateCommand();
#pragma warning disable CA2100 // Every text here is written in this package. Values are parameters, and names go through Name.
        command.CommandText = sql;
#pragma warning restore CA2100
        foreach (var value in values)
            command.Parameters.Add(new NpgsqlParameter { Value = value ?? DBNull.Value });
        return command;
    }
}
