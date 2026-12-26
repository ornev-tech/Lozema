using System.Globalization;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Modules in processes of their own on a database as a server has it: no superuser anywhere, one user who owns the tables and one who runs the application.</summary>
public sealed class ModuleBackupTests
{
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    /// <summary>The users of a module belong to the PostgreSQL server. On the same one they are there already, and on another one they come from a file of their own.</summary>
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_backup_brings_back_an_isolated_module_with_its_users_and_its_doors(bool isOtherServer)
    {
        const string id = "guest.saved";
        await using var first = await TestDatabase.CreateAsync();
        await using var second = await TestDatabase.CreateAsync();
        var (owner, runner) = ($"lozema_owner_{Guid.NewGuid():N}", $"lozema_app_{Guid.NewGuid():N}");
        await first.ReadAsync<int>($"CREATE ROLE {owner} LOGIN CREATEDB CREATEROLE PASSWORD 'only-for-this-test'; CREATE ROLE {runner} LOGIN PASSWORD 'only-for-this-test'; SELECT 1");
        foreach (var database in new[] { first, second })
            await database.ReadAsync<int>($"""
                ALTER DATABASE "{new NpgsqlConnectionStringBuilder(database.ConnectionString).Database}" OWNER TO {owner}; ALTER SCHEMA public OWNER TO {owner};
                """);
        await first.ReadAsync<int>($"""
            GRANT USAGE ON SCHEMA public TO {runner};
            ALTER DEFAULT PRIVILEGES FOR ROLE {owner} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {runner};
            ALTER DEFAULT PRIVILEGES FOR ROLE {owner} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO {runner};
            """);
        var file = Path.Combine(Path.GetTempPath(), $"lozema-{Guid.NewGuid():N}.dump");
        var roles = Array.Empty<string>();
        try
        {
            using (var app = Start(first, migrate: true))
            {
                var manager = app.Services.GetRequiredService<ModuleManager>();
                var package = ModulePackage.Create(HostileModule.Files(id), GuestServer.Guest.Private);
                await manager.AddAsync(package.ToArray(), null, Now);
                await manager.InstallAsync(id, package.Manifest.Version, ModuleApproval.Of(package.Manifest, true).ToText(), null, Now);
                await manager.ActivateAsync(id, Now);
                foreach (var company in new[] { 1, 2 })
                    Assert.Contains($"of {company}", await SqlAsync(app, company, $"INSERT INTO notes (note) VALUES ('of {company}') RETURNING note"), StringComparison.Ordinal);
                // An update makes and removes copies of the tables, which needs more than reading.
                var next = ModulePackage.Create(HostileModule.Files(id, "1.1.0"), GuestServer.Guest.Private);
                await manager.AddAsync(next.ToArray(), null, Now);
                await manager.UpdateAsync(id, next.Manifest.Version, null, null, false, Now);
                await ModuleTests.RunAsync("pg_dump", As(first, owner), "-Fc", "-f", file);
            }
            roles = (await first.ReadAsync<string>("""SELECT string_agg("Role", ' ') FROM "ModuleRoles" """))!.Split(' ');
            if (isOtherServer)
            {
                await ModuleTests.RunAsync("pg_dumpall", first.ConnectionString, "--roles-only", "--no-role-passwords", "-f", file + ".sql");
                NpgsqlConnection.ClearAllPools();
                foreach (var role in roles)
                    await first.ReadAsync<int>($"DROP OWNED BY {role} CASCADE; DROP ROLE {role}");
                // Other tests have users too.
                await File.WriteAllLinesAsync(file + ".sql", (await File.ReadAllLinesAsync(file + ".sql", Now)).Where(line => roles.Any(line.Contains)), Now);
                await ModuleTests.RunAsync("psql", first.ConnectionString, "-Xq", "-v", "ON_ERROR_STOP=1", "-f", file + ".sql");
            }
            await ModuleTests.RunAsync("pg_restore", As(second, owner), "--exit-on-error", "-d", new NpgsqlConnectionStringBuilder(second.ConnectionString).Database!, file);

            using (var app = Start(second, migrate: false))
            {
                Assert.True(app.Services.GetRequiredService<ModuleRuntime>().Current.Running[id].IsIsolated);
                Assert.Equal("""[{"note":"of 1"}]""", await SqlAsync(app, 1, "SELECT note FROM notes"));
                Assert.Equal("""[{"note":"of 2"}]""", await SqlAsync(app, 2, "SELECT note FROM all_notes"));
                await Assert.ThrowsAnyAsync<Exception>(() => SqlAsync(app, 1, "SELECT * FROM public.\"Modules\""));
                var manager = app.Services.GetRequiredService<ModuleManager>();
                await manager.RollBackAsync(id, SemanticVersion.Parse("1.0.0"), null, null, Now);
                await manager.DeactivateAsync(id, Now);
            }
        }
        finally
        {
            File.Delete(file);
            File.Delete(file + ".sql");
            NpgsqlConnection.ClearAllPools();
            foreach (var database in new[] { second, first })
            {
                await database.ReadAsync<int>($"ALTER DATABASE \"{new NpgsqlConnectionStringBuilder(database.ConnectionString).Database}\" OWNER TO CURRENT_USER; ALTER SCHEMA public OWNER TO CURRENT_USER");
                // The users of the module belong to the whole server, and hold things in both databases.
                foreach (var role in roles)
                    await database.ReadAsync<int>($"DROP OWNED BY {role} CASCADE" + (database == first ? $"; DROP ROLE {role}" : ""));
                await database.ReadAsync<int>($"DROP OWNED BY {runner}, {owner} CASCADE");
            }
            await first.ReadAsync<int>($"DROP ROLE {runner}; DROP ROLE {owner}");
        }

        Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> Start(TestDatabase database, bool migrate) => AdminServer.For(As(database, owner), migrate, new Dictionary<string, string?>(ModuleServer.Settings)
        {
            ["Modules:IsolatedPublishers:Guest"] = GuestServer.Guest.Public,
            // Not the two seconds of the tests that wait for a slow module. Here a call also starts the process, beside pg_dump and other tests.
            ["Modules:CallSeconds"] = new ModuleOptions().CallSeconds.ToString(CultureInfo.InvariantCulture),
            ["Data:Default:ConnectionString"] = As(database, runner),
        });

        static string As(TestDatabase database, string user) => new NpgsqlConnectionStringBuilder(database.ConnectionString) { Username = user, Password = "only-for-this-test" }.ConnectionString;

        static async Task<string> SqlAsync(Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> app, int company, string sql) =>
            (await app.Services.GetRequiredService<ModuleRuntime>().RunAsync(id, new(ModuleCallKind.Action, "sql", new(1, "test", "ar", []), company, ModuleRequest.Empty with { Body = System.Text.Json.JsonSerializer.SerializeToElement(new { sql }) }), Now))!.Data!.Value[0].GetProperty("rows").GetRawText();
    }
}
