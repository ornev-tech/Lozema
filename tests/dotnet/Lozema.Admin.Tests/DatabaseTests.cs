using System.Net;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

public sealed class DatabaseTests(AdminServer server)
{
    private const string OwnTables = "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'VersionInfo'";

    private const string Shape = """
        SELECT string_agg(line, E'\n' ORDER BY line) FROM (
            SELECT concat_ws(' ', table_name, column_name, data_type, character_maximum_length, is_nullable, column_default, collation_name) AS line
            FROM information_schema.columns WHERE table_schema = 'public'
            UNION ALL SELECT concat_ws(' ', conrelid::regclass, conname, pg_get_constraintdef(oid)) FROM pg_constraint WHERE connamespace = 'public'::regnamespace
            UNION ALL SELECT p.oid::regprocedure::text FROM pg_proc p WHERE pronamespace = 'public'::regnamespace AND proname LIKE 'lozema%'
            UNION ALL SELECT indexdef FROM pg_indexes WHERE schemaname = 'public') AS parts
        """;

    [Fact]
    public async Task The_server_refuses_to_start_on_an_empty_database()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: false);

        var error = Assert.Throws<InvalidOperationException>(() => factory.Services);
        Assert.Contains("migrate", error.Message, StringComparison.Ordinal);
        Assert.Equal(0L, await database.ReadAsync<long>(OwnTables));
    }

    [Fact]
    public async Task Migrations_run_up_down_and_up_again()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        var migrator = factory.Services.GetRequiredService<DatabaseMigrator>();
        var tables = await database.ReadAsync<long>(OwnTables);
        Assert.True(tables > 0);
        Assert.Empty(migrator.Pending());

        migrator.Down(0);
        Assert.Equal(0L, await database.ReadAsync<long>(OwnTables));
        Assert.Equal(DatabaseMigrator.KnownVersions, migrator.Pending());

        migrator.Up();
        Assert.Equal(tables, await database.ReadAsync<long>(OwnTables));
    }

    /// <summary>Goes back over one migration, then two, and so on, and forward again. The tables must be the same each time.</summary>
    [Fact]
    public async Task Each_migration_undoes_exactly_what_it_did()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        var migrator = factory.Services.GetRequiredService<DatabaseMigrator>();
        var complete = await database.ReadAsync<string>(Shape);
        var versions = DatabaseMigrator.KnownVersions.Order().ToList();
        for (var i = versions.Count - 1; i >= 0; i--)
        {
            migrator.Down(i == 0 ? 0 : versions[i - 1]);
            Assert.Equal(versions[i..], migrator.Pending());
            Assert.NotEqual(complete, await database.ReadAsync<string>(Shape));
            migrator.Up();
            Assert.Equal(complete, await database.ReadAsync<string>(Shape));
        }
    }

    /// <summary>A lock that outlives its work would stop the next server from starting.</summary>
    [Fact]
    public async Task The_lock_is_released_after_migrating()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true);
        Assert.Empty(factory.Services.GetRequiredService<DatabaseMigrator>().Pending());
        Assert.Equal(0L, await database.ReadAsync<long>(
            "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND database = (SELECT oid FROM pg_database WHERE datname = current_database())"));
    }

    [Fact]
    public async Task Demo_data_is_invented_and_added_once()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host =>
            host.UseEnvironment("Staging").ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("Database:AllowDemoData", "true")])));
        factory.Services.GetRequiredService<FirstAdministrator>().Create("test-first", null);
        var demo = factory.Services.GetRequiredService<DemoData>();

        var password = demo.Add(null)!;
        Assert.Null(demo.Add(null));

        Assert.Equal(DemoData.PeopleCount + 1L, await database.ReadAsync<long>("""SELECT count(*) FROM "Users" """));
        Assert.Equal(0L, await database.ReadAsync<long>("""SELECT count(*) FROM "Users" WHERE "Email" NOT LIKE '%@example.com'"""));
        Assert.Equal(4L, await database.ReadAsync<long>("""SELECT count(DISTINCT "RoleId") FROM "UserRoles" """));
        using var browser = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        using var known = await AdminServer.SignInAsync(browser, "demo-editor", password);
        Assert.Equal(HttpStatusCode.Redirect, known.StatusCode);
        using var closed = await AdminServer.SignInAsync(browser, "person011", password);
        Assert.Equal(HttpStatusCode.Unauthorized, closed.StatusCode);
    }

    [Fact]
    public async Task Demo_data_never_joins_real_people_or_production()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var factory = AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host =>
            host.UseEnvironment("Staging").ConfigureAppConfiguration(settings => settings.AddInMemoryCollection([new("Database:AllowDemoData", "true")])));
        factory.Services.GetRequiredService<FirstAdministrator>().Create("test-first", null);
        await database.ReadAsync<int>("""
            INSERT INTO "Users" ("Username", "NormalizedUsername", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "IsActive", "InsertDate", "InsertUserId")
            SELECT 'real', 'REAL', 'Real', "Source", "PasswordHash", "PasswordSalt", 1, "InsertDate", "InsertUserId" FROM "Users" LIMIT 1 RETURNING 1
            """);
        Assert.Equal("PeopleExist", Assert.Throws<ValidationError>(() => factory.Services.GetRequiredService<DemoData>().Add(null)).ErrorCode);

        factory.Services.GetRequiredService<IHostEnvironment>().EnvironmentName = Environments.Production;
        Assert.Equal("DemoDataInProduction", Assert.Throws<ValidationError>(() => factory.Services.GetRequiredService<DemoData>().Add(null)).ErrorCode);
    }

    [Fact]
    public void Demo_data_is_refused_where_nobody_allowed_it() =>
        Assert.Equal("DemoDataNotAllowed", Assert.Throws<ValidationError>(() => server.Services.GetRequiredService<DemoData>().Add(null)).ErrorCode);

    [Fact]
    public async Task Times_are_the_right_moment_in_a_database_with_another_time_zone()
    {
        var seconds = await server.Database.ReadAsync<double>(
            $"""SELECT abs(extract(epoch FROM now() - "InsertDate"))::float8 FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");
        Assert.InRange(seconds, 0, 600);
    }

    [Fact]
    public void A_second_first_administrator_is_refused() =>
        Assert.Throws<ValidationError>(() => server.Services.GetRequiredService<FirstAdministrator>().Create("intruder", null));

    [Fact]
    public async Task Passwords_are_stored_as_slow_hashes()
    {
        var hash = Convert.FromBase64String((await server.Database.ReadAsync<string>(
            $"""SELECT "PasswordHash" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'"""))!);
        // Format 1 of ASP.NET Core: marker, then PRF (2 is HMAC-SHA512) and rounds, each as four bytes.
        Assert.Equal(1, hash[0]);
        Assert.Equal(2, hash[4]);
        Assert.InRange(System.Buffers.Binary.BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(5)), 220_000, int.MaxValue);
    }
}
