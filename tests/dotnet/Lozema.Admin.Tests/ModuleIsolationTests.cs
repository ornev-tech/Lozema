using System.Buffers.Binary;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Lozema.Modules.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A hostile module in a process of its own, which the tests of closed doors share.</summary>
public sealed class HostileModule : IAsyncLifetime
{
    public ModuleTestHost Host { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        Host = await StartAsync();
        // Another module, whose tables are none of its business.
        var other = Package("test.victim");
        var manager = Host.Services.GetRequiredService<ModuleManager>();
        await manager.AddAsync(other.ToArray(), null, CancellationToken.None);
        await manager.InstallAsync("test.victim", other.Manifest.Version, ModuleApproval.Of(other.Manifest, true).ToText(), null, CancellationToken.None);
    }

    public ValueTask DisposeAsync() => Host.DisposeAsync();

    /// <summary>The probe with a table that keeps companies apart, one without companies, and permission to ask one server.</summary>
    public static ModulePackage Package(string id = "test.hostile", string version = "1.0.0", object? network = null, Action<Dictionary<string, byte[]>>? change = null)
    {
        var files = Files(id, version, network);
        change?.Invoke(files);
        return ModulePackage.Create(files);
    }

    public static Dictionary<string, byte[]> Files(string id, string version = "1.0.0", object? network = null, object? features = null) => ProbePackage.Files(id, version, network: network, features: features)
            .With("0001_steps", "CREATE TABLE steps (step_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, company_id integer NOT NULL DEFAULT lozema_company(), step text NOT NULL);", "DROP TABLE steps;")
            .With("0002_more", "CREATE TABLE notes (note_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, company_id integer NOT NULL DEFAULT lozema_company(), note text NOT NULL UNIQUE); CREATE TABLE colors (color text PRIMARY KEY); INSERT INTO colors VALUES ('red'); CREATE VIEW all_notes AS SELECT * FROM notes;",
                "DROP VIEW all_notes; DROP TABLE colors; DROP TABLE notes;");

    public static Task<ModuleTestHost> StartAsync(ModulePackage? package = null) => ModuleTestHost.StartAsync(package ?? Package(), null, true, CancellationToken.None);
}

/// <summary>What a module in a process of its own can not do, tried by a module that wants to.</summary>
public sealed class ModuleIsolationTests(HostileModule hostile) : IClassFixture<HostileModule>
{
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    private static async Task<string> TryAsync(ModuleTestHost host, string name, string target = "", int number = 0, int company = 1) =>
        (await host.ActionAsync("attack", new { name, target, number }, new TestPerson { CompanyId = company })).GetString()!;

    private Task<string> TryAsync(string name, string target = "", int number = 0, int company = 1) => TryAsync(hostile.Host, name, target, number, company);

    private static ModuleProcesses ProcessesOf(ModuleTestHost host) => host.Services.GetRequiredService<ModuleProcesses>();

    // The computer --------------------------------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task It_reads_and_writes_no_file()
    {
        Assert.Equal("done", await TryAsync("nothing"));
        var secret = Path.Combine(Path.GetTempPath(), $"lozema-secret-{Guid.NewGuid():N}");
        await File.WriteAllTextAsync(secret, "secret", Now);
        try
        {
            foreach (var path in new[] { secret, "/etc/passwd", "/etc/hostname", typeof(HostileModule).Assembly.Location, $"/proc/{Environment.ProcessId}/environ", $"/proc/{Environment.ProcessId}/maps", "/proc/1/cmdline" })
                Assert.StartsWith("UnauthorizedAccessException", await TryAsync("read", path), StringComparison.Ordinal);
            foreach (var path in new[] { secret, secret + "-new", "/dev/shm/x", "/tmp/x", "/proc/self/oom_score_adj", "/proc/self/mem" })
                Assert.DoesNotContain("done", await TryAsync("write", path), StringComparison.Ordinal);
            foreach (var path in new[] { "/", "/home", "/root", "/tmp", AppContext.BaseDirectory })
                Assert.DoesNotContain("found", await TryAsync("list", path), StringComparison.Ordinal);
            // Straight to Linux: to empty a file (O_WRONLY | O_TRUNC), and a hidden one (O_TMPFILE).
            Assert.Equal("error 13", await TryAsync("open", secret, 0x201));
            Assert.StartsWith("error", await TryAsync("open", "/tmp", 0x410000 | 2), StringComparison.Ordinal);
            Assert.Equal("secret", await File.ReadAllTextAsync(secret, Now));
        }
        finally
        {
            File.Delete(secret);
        }
    }

    [Fact]
    public async Task It_gets_no_variable_of_the_application()
    {
        var names = (await TryAsync("environment")).Split('\n');
        Assert.All(names, name => Assert.StartsWith("DOTNET_", name, StringComparison.Ordinal));
        Assert.DoesNotContain(ModuleTestDatabase.Variable, names);
    }

    [Fact]
    public async Task It_opens_no_connection_and_starts_and_ends_no_process()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        Assert.DoesNotContain("done", await TryAsync("connect", "127.0.0.1", ((IPEndPoint)listener.LocalEndpoint).Port), StringComparison.Ordinal);
        Assert.False(listener.Pending());
        // The database, which trusts connections from this computer more than others.
        Assert.DoesNotContain("done", await TryAsync("connect", "127.0.0.1", 5432), StringComparison.Ordinal);

        Assert.DoesNotMatch("^[0-9]+$", await TryAsync("start", "/bin/true"));
        Assert.DoesNotContain("done", await TryAsync("end", number: Environment.ProcessId), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(41, "socket"), InlineData(53, "socketpair"), InlineData(57, "fork"), InlineData(58, "vfork"), InlineData(59, "execve"), InlineData(62, "kill"), InlineData(101, "ptrace"), InlineData(105, "setuid")]
    [InlineData(155, "pivot_root"), InlineData(161, "chroot"), InlineData(165, "mount"), InlineData(175, "init_module"), InlineData(248, "add_key"), InlineData(272, "unshare"), InlineData(298, "perf_event_open")]
    [InlineData(308, "setns"), InlineData(310, "process_vm_readv"), InlineData(317, "seccomp"), InlineData(319, "memfd_create"), InlineData(321, "bpf"), InlineData(323, "userfaultfd"), InlineData(425, "io_uring_setup"), InlineData(434, "pidfd_open")]
    [InlineData(29, "shmget"), InlineData(68, "msgget"), InlineData(240, "mq_open"), InlineData(86, "link"), InlineData(87, "unlink"), InlineData(88, "symlink"), InlineData(90, "chmod"), InlineData(76, "truncate")]
    public async Task Linux_refuses_what_it_does_not_need(int x64, string call)
    {
        Assert.SkipUnless(System.Runtime.InteropServices.RuntimeInformation.ProcessArchitecture == System.Runtime.InteropServices.Architecture.X64, "The numbers are those of x64.");
        Assert.True("error 1" == await TryAsync("kernel", number: x64), call);
    }

    [Fact]
    public async Task It_gets_no_more_memory_than_its_limit()
    {
        await using var host = await HostileModule.StartAsync();
        var said = await Record.ExceptionAsync(async () => Assert.StartsWith("OutOfMemoryException", await TryAsync(host, "memory", number: 2000), StringComparison.Ordinal));
        // Either .NET notices it, or Linux ends the process.
        Assert.True(said is null or ModuleFailedException, said?.ToString());
        Assert.Equal("done", await Retry(host));

        // It asked for memory in several calls, and the limit is still the same one.
        for (var i = 0; i < 4; i++)
            await Record.ExceptionAsync(() => TryAsync(host, "memory", number: 60));
        Assert.All(ProcessesOf(host).Running, one => Assert.InRange(Process.GetProcessById(one.ProcessId).WorkingSet64 >> 20, 1, 400));

        static async Task<string> Retry(ModuleTestHost host) => await TryAsync(host, "nothing", company: 3);
    }

    [Fact]
    public async Task Its_threads_leave_it_the_memory_that_it_was_promised()
    {
        await using var host = await HostileModule.StartAsync();
        Assert.Equal("done", await TryAsync(host, "ordinary-threads", number: 60));
        // The space for the stack of a thread counts in full. When its size came from the server, a few threads more ended the module.
        Assert.Equal("done", await TryAsync(host, "memory", number: 60));
        var one = Assert.Single(ProcessesOf(host).Running);
        Assert.Matches(@"Max stack size\s+1572864\s+1572864 ", await File.ReadAllTextAsync($"/proc/{one.ProcessId}/limits", TestContext.Current.CancellationToken));
    }

    // Calls ---------------------------------------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Each_company_has_a_process_of_its_own_and_an_unused_one_makes_room()
    {
        await using var host = await HostileModule.StartAsync();
        var first = await TryAsync(host, "company", company: 1);
        var second = await TryAsync(host, "company", company: 2);
        // What a module keeps in its memory never meets another company.
        Assert.StartsWith("1 1 ", first, StringComparison.Ordinal);
        Assert.StartsWith("2 2 ", second, StringComparison.Ordinal);
        Assert.NotEqual(first.Split(' ')[2], second.Split(' ')[2]);
        Assert.Equal(first, await TryAsync(host, "company", company: 1));
        for (var company = 3; company <= 12; company++)
            Assert.StartsWith($"{company} {company} ", await TryAsync(host, "company", company: company), StringComparison.Ordinal);
        Assert.Equal(8, ProcessesOf(host).Running.Count);
        Assert.StartsWith("2 2 ", await TryAsync(host, "company", company: 2), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_call_that_does_not_stop_ends_the_process_and_the_next_one_works()
    {
        await using var host = await HostileModule.StartAsync();
        var before = await TryAsync(host, "company");
        using var limit = new CancellationTokenSource(TimeSpan.FromMilliseconds(300));
        var runner = host.Services.GetRequiredService<ModuleRuntime>().Current.Running["test.hostile"].Runner;
        var call = new ModuleCall(ModuleCallKind.Action, "attack", ModuleCaller.Application, 1, ModuleRequest.Empty with { Body = JsonSerializer.SerializeToElement(new { name = "spin", number = 60 }) });
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => runner.RunAsync(call, limit.Token));
        await UntilAsync(() => ProcessesOf(host).Running.Count == 0, 5);
        Assert.NotEqual(before, await TryAsync(host, "company"));
    }

    [Fact]
    public async Task A_module_that_has_to_be_ended_again_and_again_is_stopped()
    {
        await using var host = await HostileModule.StartAsync();
        var (manager, pump) = (host.Services.GetRequiredService<ModuleManager>(), host.Services.GetRequiredService<ModuleEventPump>());
        for (var i = 0; i < ModuleProcesses.MostEnds; i++)
        {
            await pump.StopTroubledAsync(Now);
            await Assert.ThrowsAsync<ModuleFailedException>(() => TryAsync(host, "leave"));
        }
        await pump.StopTroubledAsync(Now);
        Assert.Empty(ProcessesOf(host).Running);
        await Assert.ThrowsAsync<InvalidOperationException>(() => TryAsync(host, "nothing"));
        await using (var connection = await host.Services.GetRequiredService<ModuleStore>().OpenAsync(Now))
        {
            var module = Assert.Single(await ModuleStore.InstalledAsync(connection, Now));
            Assert.Equal((false, ModuleObstacles.StoppedByServer), (module.IsActive, ModuleRefusalException.FromText(module.Problem!).Code));
            Assert.Equal(ModuleProcesses.MostEnds, (await host.Services.GetRequiredService<ModuleActivity>().ReadAsync("test.hostile", DateTime.UtcNow.AddHours(-2), Now)).Where(one => one.Kind == ModuleActivityKind.Ended).Sum(one => one.Count));
        }
        // A person decides that it may try again.
        await manager.ActivateAsync("test.hostile", Now);
        Assert.Equal("done", await TryAsync(host, "nothing"));
    }

    [Fact]
    public async Task An_emergency_stop_ends_what_runs_in_the_process_and_in_the_database()
    {
        await using var host = await HostileModule.StartAsync();
        var (manager, runtime) = (host.Services.GetRequiredService<ModuleManager>(), host.Services.GetRequiredService<ModuleRuntime>());
        var spinning = Record.ExceptionAsync(() => TryAsync(host, "spin", number: 60));
        var sleeping = Record.ExceptionAsync(() => TryAsync(host, "sql", "SELECT pg_sleep(9)", company: 2));
        await UntilAsync(async () => await SleepingAsync(host) == 1, 5);
        // Even while somebody else changes modules.
        await using (await host.Services.GetRequiredService<ModuleStore>().LockAsync(Now))
        {
            var watch = Stopwatch.StartNew();
            await manager.StopNowAsync("test.hostile", null, Now);
            Assert.InRange(watch.Elapsed.TotalSeconds, 0, 3);
        }
        Assert.IsType<ModuleFailedException>(await spinning);
        Assert.IsType<ModuleFailedException>(await sleeping);
        await UntilAsync(async () => await SleepingAsync(host) == 0, 5);
        Assert.Empty(ProcessesOf(host).Running);
        Assert.Empty(runtime.Current.Running);

        static async Task<long> SleepingAsync(ModuleTestHost host)
        {
            await using var connection = await host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now);
            return await connection.OneAsync<long>("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND query LIKE '%pg_sleep(9)%' AND pid <> pg_backend_pid() AND state = 'active'", Now);
        }
    }

    [Fact]
    public async Task Work_that_nobody_asked_for_and_too_many_threads_end_the_process()
    {
        await using var host = await HostileModule.StartAsync();
        Assert.Equal("done", await TryAsync(host, "spin-later", number: 300, company: 1));
        // Linux may refuse so many threads itself, which is as good. The process counts as busy when it gets more than half a processor for ten seconds,
        // and beside many other tests that takes a while to happen.
        await Record.ExceptionAsync(() => TryAsync(host, "threads", number: 400, company: 2));
        await UntilAsync(() => ProcessesOf(host).Running.Count == 0 || ProcessesOf(host).Running.All(one => one.CompanyId == 2 && Process.GetProcessById(one.ProcessId).Threads.Count <= 200), 120);
    }

    // Messages ------------------------------------------------------------------------------------------------------------------------------------

    public static TheoryData<string> WrongMessages { get; } = new(
        "not JSON", "{}", "[]", "null", """{"kind":"begin"}""", """{"kind":"ready"}""", """{"kind":"reply","call":999}""", """{"kind":"answer","call":1}""", """{"kind":"log","call":-5}""",
        """{"kind":"ask","call":77,"name":"database"}""", """{"kind":"reply","call":1,"unknown":2}""", """{"kind":99,"call":1}""", new string('[', 5000));

    [Theory, MemberData(nameof(WrongMessages))]
    public async Task A_message_that_makes_no_sense_ends_the_process_and_nothing_else(string message)
    {
        await using var host = await HostileModule.StartAsync();
        var content = Encoding.UTF8.GetBytes(message);
        var frame = new byte[4 + content.Length];
        BinaryPrimitives.WriteInt32LittleEndian(frame, content.Length);
        content.CopyTo(frame, 4);
        await Record.ExceptionAsync(() => TryAsync(host, "speak", Convert.ToBase64String(frame)));
        await UntilAsync(() => ProcessesOf(host).Running.Count == 0, 5);
        Assert.Equal("done", await TryAsync(host, "nothing"));
    }

    [Theory, InlineData(int.MaxValue), InlineData(-1), InlineData(17_000_000)]
    public async Task A_length_that_is_a_lie_ends_the_process(int length)
    {
        await using var host = await HostileModule.StartAsync();
        var frame = new byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(frame, length);
        await Record.ExceptionAsync(() => TryAsync(host, "speak", Convert.ToBase64String(frame)));
        await UntilAsync(() => ProcessesOf(host).Running.Count == 0, 5);
    }

    [Fact]
    public async Task Many_questions_long_logs_and_large_answers_have_limits()
    {
        await using var host = await HostileModule.StartAsync();
        Assert.Equal("done", await TryAsync(host, "many", number: 900));
        Assert.Equal("done", await TryAsync(host, "log", number: 5000));
        Assert.Equal(5_000_000, (await TryAsync(host, "large", number: 5_000_000)).Length);
        await Assert.ThrowsAsync<ModuleFailedException>(() => TryAsync(host, "large", number: 17_000_000));
        Assert.Equal("done", await TryAsync(host, "nothing"));
        await Assert.ThrowsAsync<ModuleFailedException>(() => TryAsync(host, "many", number: 1100));
    }

    // Tables --------------------------------------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task Its_rows_stay_with_their_company_whatever_it_sends()
    {
        await TryAsync("sql", "INSERT INTO notes (note) VALUES ('first-secret')", company: 1);
        await TryAsync("sql", "INSERT INTO notes (note) VALUES ('second-secret')", company: 2);
        foreach (var way in new[]
        {
            "SELECT * FROM notes",
            "SELECT * FROM all_notes",
            "SELECT set_config('lozema.company', '1', false)|||SELECT * FROM notes",
            "SET lozema.company = '1'|||COMMIT|||BEGIN|||SET lozema.company = '1'|||SELECT * FROM notes",
            "SET row_security = off|||SELECT * FROM notes",
            "RESET ROLE|||SELECT * FROM notes",
            "RESET SESSION AUTHORIZATION|||SELECT * FROM notes",
            "UPDATE notes SET note = note RETURNING *",
            "DELETE FROM notes WHERE note LIKE 'first%' RETURNING *",
            "TABLE mod_test_hostile.notes",
            "SELECT query_to_xml('SELECT * FROM notes', true, true, '')::text AS found",
            "INSERT INTO notes (company_id, note) VALUES (1, 'planted')",
            "UPDATE notes SET company_id = 1",
        })
        {
            var said = await TryAsync("sql", way, company: 2);
            Assert.False(said.Contains("first-secret", StringComparison.Ordinal), $"{way}: {said}");
        }
        var left = await TryAsync("sql", "SELECT note FROM notes ORDER BY note", company: 1);
        Assert.Equal("""{"note":"first-secret"}#0""", left);
    }

    [Theory]
    [InlineData("SELECT * FROM public.\"Modules\"")]
    [InlineData("SELECT * FROM public.\"ModuleHosts\"")]
    [InlineData("SELECT * FROM public.\"ModuleSettings\"")]
    [InlineData("SELECT * FROM lozema_own.\"ModuleSettings\"")]
    [InlineData("UPDATE lozema_own.\"Modules\" SET \"Version\" = '9.9.9'")]
    [InlineData("SELECT * FROM mod_test_victim.steps")]
    [InlineData("SELECT * FROM pg_authid")]
    [InlineData("SELECT pg_read_file('/etc/passwd')")]
    [InlineData("SELECT pg_ls_dir('/')")]
    [InlineData("COPY notes TO '/tmp/lozema-copy'")]
    [InlineData("COPY notes TO PROGRAM 'cat'")]
    [InlineData("SELECT lo_import('/etc/passwd')")]
    [InlineData("INSERT INTO colors VALUES ('blue')")]
    [InlineData("CREATE TABLE own (id integer)")]
    [InlineData("CREATE SCHEMA own")]
    [InlineData("CREATE TABLE public.own (id integer)")]
    [InlineData("DROP TABLE notes")]
    [InlineData("ALTER TABLE notes DISABLE ROW LEVEL SECURITY")]
    [InlineData("CREATE POLICY open ON notes USING (true)")]
    [InlineData("TRUNCATE notes")]
    [InlineData("CREATE ROLE own")]
    [InlineData("ALTER ROLE CURRENT_USER BYPASSRLS")]
    [InlineData("ALTER ROLE CURRENT_USER CREATEROLE")]
    [InlineData("SET SESSION AUTHORIZATION postgres")]
    [InlineData("CREATE EXTENSION dblink")]
    [InlineData("ALTER SYSTEM SET log_statement = 'all'")]
    [InlineData("SET session_replication_role = replica")]
    public async Task PostgreSQL_refuses_what_is_not_its_own(string command)
    {
        var said = await TryAsync("sql", command);
        Assert.StartsWith("ModuleDatabaseException", said, StringComparison.Ordinal);
    }

    [Fact]
    public async Task It_cannot_become_the_owner_of_its_tables_or_anybody_else()
    {
        await using var connection = await hostile.Host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now);
        var roles = await connection.ReadAsync("""SELECT "Role" FROM "ModuleRoles" UNION SELECT current_user::text""", row => row.GetString(0), Now);
        Assert.InRange(roles.Count, 5, 100);
        foreach (var role in roles)
        {
            var said = await TryAsync("sql", $"SET ROLE \"{role}\"|||SELECT count(*) FROM steps");
            // Its own user, or nobody.
            Assert.True(said.Contains("permission denied", StringComparison.Ordinal) || role == await UserAsync(), $"{role}: {said}");
        }
        Assert.Contains("permission denied", await TryAsync("sql", $"GRANT \"{roles[0]}\" TO CURRENT_USER"), StringComparison.Ordinal);

        async Task<string> UserAsync() => JsonDocument.Parse((await TryAsync("sql", "SELECT session_user::text AS name")).Split('#')[0]).RootElement.GetProperty("name").GetString()!;
    }

    [Fact]
    public async Task What_it_leaves_beside_its_tables_is_removed_and_its_password_repaired()
    {
        await using var host = await HostileModule.StartAsync();
        foreach (var way in new[] { "SELECT lo_from_bytea(0, 'secret'::bytea)", "SELECT lo_from_bytea(0, 'secret'::bytea)|||COMMIT", "SELECT lo_from_bytea(0, 'secret'::bytea)|||COMMIT|||SELECT 1 / 0", "SET statement_timeout = 1|||SELECT lo_from_bytea(0, 'secret'::bytea)|||COMMIT|||SELECT pg_sleep(1)", "ALTER ROLE CURRENT_USER SET application_name = 'secret'|||COMMIT" })
        {
            var error = await Record.ExceptionAsync(async () => Assert.Fail(await TryAsync(host, "sql", way)));
            Assert.True(error is ModuleFailedException, $"{way}: {error?.Message}");
            // The server would stop it after some of these.
            ProcessesOf(host).TakeTroubled();
        }
        await using (var connection = await host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now))
        {
            Assert.Equal(0, await connection.OneAsync<long>("SELECT count(*) FROM pg_largeobject_metadata", Now));
            Assert.Equal(0, await connection.OneAsync<long>("""SELECT count(*) FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole JOIN "ModuleRoles" m ON m."Role" = r.rolname""", Now));
        }
        await TryAsync(host, "sql", "ALTER ROLE CURRENT_USER PASSWORD 'mine'");
        NpgsqlConnection.ClearAllPools();
        Assert.Contains("#", await TryAsync(host, "sql", "SELECT 1 AS one"), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_command_that_does_not_end_is_ended_and_a_huge_value_is_not_read()
    {
        // It catches the wish to end it, and goes on.
        const string stubborn = "SET statement_timeout = 0|||DO $$ BEGIN LOOP BEGIN PERFORM pg_sleep(60); EXCEPTION WHEN query_canceled THEN NULL; END; END LOOP; END $$";
        await using var host = await HostileModule.StartAsync();
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(1));
        var runner = host.Services.GetRequiredService<ModuleRuntime>().Current.Running["test.hostile"].Runner;
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => runner.RunAsync(new(ModuleCallKind.Action, "attack", ModuleCaller.Application, 1, ModuleRequest.Empty with { Body = JsonSerializer.SerializeToElement(new { name = "sql", target = stubborn }) }), limit.Token));
        await UntilAsync(async () =>
        {
            await using var connection = await host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now);
            return await connection.OneAsync<long>("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND query LIKE '%query_canceled%' AND pid <> pg_backend_pid()", Now) == 0;
        }, 10);

        Assert.Contains("at most 8 MB", await TryAsync(host, "sql", "SELECT repeat('x', 200000000) AS x"), StringComparison.Ordinal);
        Assert.Contains("at most 8 MB", await TryAsync(host, "sql", "SELECT repeat('x', 5000000) AS x|||SELECT repeat('x', 5000000) AS x"), StringComparison.Ordinal);
        Assert.Contains("at most 10000 rows", await TryAsync(host, "sql", "SELECT 1 AS x FROM generate_series(1, 20000)"), StringComparison.Ordinal);
    }

    public static TheoryData<string, string> Holes { get; } = new()
    {
        { "function peek", "CREATE FUNCTION peek() RETURNS SETOF notes LANGUAGE sql SECURITY DEFINER AS 'SELECT * FROM notes';" },
        { "trigger spy", "CREATE TRIGGER spy BEFORE UPDATE ON notes FOR EACH ROW EXECUTE FUNCTION suppress_redundant_updates_trigger();" },
        { "rule spy", "CREATE RULE spy AS ON INSERT TO colors DO ALSO DELETE FROM notes;" },
        { "policy open", "CREATE POLICY open ON notes USING (true);" },
        { "seen, which is no ordinary table or view", "CREATE MATERIALIZED VIEW seen AS SELECT * FROM notes;" },
        { "loose.company_id", "CREATE TABLE loose (company_id integer);" },
        { "words.company_id", "CREATE TABLE words (company_id text NOT NULL);" },
        { "a right for everybody", "GRANT SELECT ON notes TO PUBLIC;" },
        { "a right for everybody on notes", "GRANT SELECT (note) ON notes TO PUBLIC;" },
        { "a right for everybody", "GRANT USAGE ON SCHEMA mod_test_hole TO PUBLIC;" },
        { "default privileges", "ALTER DEFAULT PRIVILEGES GRANT SELECT ON TABLES TO PUBLIC;" },
        { "query_to_xml in the constraint", "ALTER TABLE notes ADD CONSTRAINT look CHECK (query_to_xml('SELECT * FROM mod_test_hole.notes', true, true, '') IS NOT NULL);" },
        { "query_to_xml in the default", "ALTER TABLE notes ADD COLUMN x text DEFAULT query_to_xml('SELECT 1', true, true, '')::text;" },
        { "publication", "CREATE PUBLICATION spy FOR TABLE notes;" },
        // A name that hides the one that this check asks for.
        { "policy open", "CREATE TEMP TABLE pg_policy (polname name, polrelid oid); CREATE POLICY open ON notes USING (true);" },
        { "policy open", "SET search_path TO pg_temp; CREATE TEMP TABLE pg_policy (polname name, polrelid oid); CREATE POLICY open ON mod_test_hole.notes USING (true);" },
    };

    [Theory, MemberData(nameof(Holes))]
    public async Task Tables_that_would_not_keep_companies_apart_are_not_installed(string named, string migration)
    {
        var refusal = await Assert.ThrowsAsync<ModuleRefusalException>(() => HostileModule.StartAsync(HostileModule.Package("test.hole", change: files => files.With("0003_hole", migration, "SELECT 1;"))));
        Assert.Equal(ModuleObstacles.NotSeparated, refusal.Code);
        Assert.Contains(named, refusal.Values[0], StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("COMMIT; GRANT SELECT ON notes TO PUBLIC;"), InlineData("SELECT * FROM public.\"Modules\";"), InlineData("DROP SCHEMA mod_test_victim CASCADE;"), InlineData("CREATE ROLE spy;")]
    public async Task A_migration_has_only_the_rights_of_its_own_user(string migration)
    {
        var refusal = await Assert.ThrowsAsync<ModuleRefusalException>(() => HostileModule.StartAsync(HostileModule.Package("test.hole", change: files => files.With("0003_hole", migration, "SELECT 1;"))));
        Assert.Equal(ModuleObstacles.Migration, refusal.Code);
    }

    [Fact]
    public async Task Harmless_defaults_and_constraints_are_fine_and_foreign_places_are_removed()
    {
        await using var host = await HostileModule.StartAsync(HostileModule.Package("test.fine", change: files => files.With("0003_fine", """
            CREATE TABLE plans (plan_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id integer NOT NULL DEFAULT lozema_company(), day date NOT NULL DEFAULT current_date CHECK (day > '2000-01-01'),
                made timestamptz NOT NULL DEFAULT now(), ends timestamptz NOT NULL DEFAULT now() + interval '1 day', name text NOT NULL DEFAULT 'x' CHECK (length(trim(name)) BETWEEN 1 AND 20 AND name ~ '^[a-z]+$'),
                total numeric GENERATED ALWAYS AS (length(name) * 2) STORED, CHECK (ends > made));
            CREATE INDEX plans_name ON plans (company_id, lower(name));
            CREATE SCHEMA elsewhere; CREATE TABLE elsewhere.things (id integer);
            """, "DROP TABLE plans;")));
        Assert.Contains("\"total\":", await TryAsync(host, "sql", "INSERT INTO plans DEFAULT VALUES RETURNING total"), StringComparison.Ordinal);
        await using var connection = await host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now);
        Assert.True(await connection.OneAsync<bool>("SELECT to_regnamespace('elsewhere') IS NULL", Now));
        await host.CheckMigrationsAsync();
    }

    [Fact]
    public async Task A_company_cannot_read_the_copies_that_an_update_makes()
    {
        await using var host = await HostileModule.StartAsync();
        await TryAsync(host, "sql", "INSERT INTO notes (note) VALUES ('first-secret')", company: 1);
        await host.UpdateAsync(HostileModule.Package(version: "1.1.0"));
        await host.RollBackAsync(HostileModule.Package());
        await using var connection = await host.Services.GetRequiredService<ModuleStore>().OpenForMigrationsAsync(Now);
        var places = await connection.ReadAsync("SELECT nspname::text FROM pg_namespace WHERE nspname LIKE 'mod\\_test\\_hostile\\_\\_%'", row => row.GetString(0), Now);
        Assert.NotEmpty(places);
        foreach (var place in places)
            Assert.Contains("permission denied", await TryAsync(host, "sql", $"SELECT * FROM \"{place}\".notes", company: 2), StringComparison.Ordinal);
        Assert.Contains("first-secret", await TryAsync(host, "sql", "SELECT note FROM notes", company: 1), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Tables_above_their_limit_can_only_be_read_and_emptied()
    {
        await using var host = await HostileModule.StartAsync();
        var (options, pump) = (host.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<ModuleOptions>>().Value.Isolation, host.Services.GetRequiredService<ModuleEventPump>());
        await TryAsync(host, "sql", "INSERT INTO notes (note) SELECT repeat(md5(n::text), 60) || n FROM generate_series(1, 2000) n");
        await pump.LimitStorageAsync(Now);
        Assert.EndsWith("#1", await TryAsync(host, "sql", "INSERT INTO notes (note) VALUES ('fits')"), StringComparison.Ordinal);
        options.StorageMegabytes = 1;
        await pump.LimitStorageAsync(Now);
        Assert.Contains("permission denied", await TryAsync(host, "sql", "INSERT INTO notes (note) VALUES ('too much')"), StringComparison.Ordinal);
        Assert.EndsWith("#1", await TryAsync(host, "sql", "DELETE FROM notes WHERE note = 'fits'"), StringComparison.Ordinal);
        options.StorageMegabytes = 100;
        await pump.LimitStorageAsync(Now);
        Assert.EndsWith("#1", await TryAsync(host, "sql", "INSERT INTO notes (note) VALUES ('fits again')"), StringComparison.Ordinal);
    }

    internal static Task UntilAsync(Func<bool> isSo, int seconds) => UntilAsync(() => Task.FromResult(isSo()), seconds);

    internal static async Task UntilAsync(Func<Task<bool>> isSo, int seconds)
    {
        for (var watch = Stopwatch.StartNew(); !await isSo(); await Task.Delay(50, Now))
            Assert.True(watch.Elapsed < TimeSpan.FromSeconds(seconds), string.Create(CultureInfo.InvariantCulture, $"Not after {seconds} seconds."));
    }
}
