using Npgsql;

namespace Lozema.Admin.Tests;

/// <summary>A new empty database on the test server, removed at the end. It never touches a database it did not create.</summary>
public sealed class TestDatabase : IAsyncDisposable
{
    private readonly string server;
    private readonly string name;

    private TestDatabase(string server, string name) => (this.server, this.name) = (server, name);

    public string ConnectionString => new NpgsqlConnectionStringBuilder(server) { Database = name }.ConnectionString;

    public static async Task<TestDatabase> CreateAsync()
    {
        var server = Environment.GetEnvironmentVariable("LOZEMA_TEST_DATABASE") is { Length: > 0 } text
            ? text
            : throw new InvalidOperationException(
                "Set LOZEMA_TEST_DATABASE to a PostgreSQL server for tests, for example Host=localhost;Username=lozema_test;Password=... The user must be allowed to create databases.");
        var database = new TestDatabase(server, $"lozema_run_{Guid.NewGuid():N}");
        await database.OnServerAsync($"CREATE DATABASE {database.name}");
        // A time zone far from UTC, so that a time saved without its zone shows up as wrong.
        await database.OnServerAsync($"ALTER DATABASE {database.name} SET timezone TO 'Asia/Riyadh'");
        return database;
    }

    public async Task<T?> ReadAsync<T>(string sql)
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        return await command.ExecuteScalarAsync() is T value ? value : default;
    }

    /// <summary>The server cleans a new database by itself now and then, and the test user may not stop that. It takes a moment, so ask again.</summary>
    public async ValueTask DisposeAsync()
    {
        // The users that modules got belong to the whole server, so they do not go away with the database.
        var users = await ReadAsync<bool>("""SELECT to_regclass('"ModuleRoles"') IS NOT NULL""") ? await ReadAsync<string>("""SELECT string_agg(quote_ident("Role"), ', ') FROM "ModuleRoles" """) : null;
        for (var tries = 1; ; tries++)
            try
            {
                await OnServerAsync($"DROP DATABASE {name} WITH (FORCE)");
                if (users is not null)
                    await OnServerAsync($"DROP ROLE IF EXISTS {users}");
                return;
            }
            catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.InsufficientPrivilege && tries < 50)
            {
                await Task.Delay(200);
            }
    }

    private async Task OnServerAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(server);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
