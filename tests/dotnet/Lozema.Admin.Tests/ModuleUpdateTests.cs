using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Lozema.Admin.AddOns;
using Lozema.Admin.Host.Commands;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A server that asks a publisher for updates. The publisher answers from memory, over a real connection.</summary>
public sealed class UpdateServer : IAsyncLifetime
{
    public static readonly (string Private, string Public) CoreKey = PublisherKey.Create();
    public static readonly (string Private, string Public) ConfigurationKey = PublisherKey.Create();
    public const string Installation = "installation-of-the-tests";
    private readonly HttpListener listener = new();
    private readonly string address = $"http://127.0.0.1:{FreePort()}/";

    /// <summary>What the publisher delivers, by the name of the file.</summary>
    public ConcurrentDictionary<string, byte[]> Files { get; } = new();
    /// <summary>What each request said about who asks: the file and the token.</summary>
    public ConcurrentQueue<(string File, string? Access)> Asked { get; } = new();
    /// <summary>Files that lead to another address.</summary>
    public ConcurrentDictionary<string, string> Moved { get; } = new();
    /// <summary>When it is set, everything but the list of Lozema itself needs it.</summary>
    public string? Needed { get; set; }
    public string Address => address;
    public AdminServer App { get; }
    public ModuleManager Manager => App.Services.GetRequiredService<ModuleManager>();
    public ModuleRuntime Runtime => App.Services.GetRequiredService<ModuleRuntime>();
    public UpdateDesk Desk => App.Services.GetRequiredService<UpdateDesk>();
    public ReleaseSource Source => App.Services.GetRequiredService<ReleaseSource>();
    private DateTimeOffset created = DateTimeOffset.UtcNow.AddDays(-1);

    public UpdateServer() => App = new()
    {
        Settings = new Dictionary<string, string?>(ModuleServer.Settings)
        {
            ["Updates:Publishers:Test publisher"] = address + "modules.json",
            ["Updates:CoreAddress"] = address + "core.json",
            ["Updates:CoreKey"] = CoreKey.Public,
            ["Updates:KeptCopies"] = "2",
            // For ModuleFeatureTests: the first publisher is asked, and somebody brings the files of the second one.
            ["Modules:IsolatedPublishers:Guest"] = GuestServer.Guest.Public,
            ["Management:Publishers:Test publisher:Installation"] = Installation,
            ["Management:Publishers:Test publisher:Key"] = ConfigurationKey.Public,
            ["Management:Publishers:Test publisher:Address"] = address + "{installation}.json",
            ["Management:Publishers:Guest:Installation"] = Installation,
            ["Management:Publishers:Guest:Key"] = GuestServer.Guest.Public,
        },
    };

    public async ValueTask InitializeAsync()
    {
        Listen();
        await App.InitializeAsync();
    }

    /// <summary>Only the publisher, without an application.</summary>
    public void Listen()
    {
        listener.Prefixes.Add(address);
        listener.Start();
        _ = Task.Run(AnswerAsync);
    }

    public async ValueTask DisposeAsync()
    {
        await App.DisposeAsync();
        listener.Close();
    }

    private async Task AnswerAsync()
    {
        while (listener.IsListening)
            try
            {
                var asked = await listener.GetContextAsync();
                var (file, access) = (asked.Request.Url!.AbsolutePath[1..], asked.Request.Headers["Authorization"]);
                Asked.Enqueue((file, access));
                if (Needed is not null && file != "core.json" && access != "Bearer " + Needed)
                    asked.Response.StatusCode = 401;
                else if (Moved.TryGetValue(file, out var place))
                    asked.Response.Redirect(place);
                else if (Files.TryGetValue(file, out var content))
                    await asked.Response.OutputStream.WriteAsync(content);
                else
                    asked.Response.StatusCode = 404;
                asked.Response.Close();
            }
            catch (Exception error) when (error is HttpListenerException or ObjectDisposedException)
            {
                // The end of the tests, or a caller that did not wait.
            }
    }

    private static int FreePort()
    {
        using var probe = new System.Net.Sockets.TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        return ((IPEndPoint)probe.LocalEndpoint).Port;
    }

    /// <summary>Puts a file on the shelf and returns its line for the list.</summary>
    public Release Offer(ModulePackage package, ReleaseChannel? channel = null)
    {
        var (content, module) = (package.ToArray(), package.Manifest);
        Files[package.FileName] = content;
        return new()
        {
            Id = module.Id, Version = module.Version, Channel = channel ?? Release.ChannelOf(module.Version), Date = new(2026, 12, 23), File = new(package.FileName, UriKind.Relative), Size = content.Length,
            Checksum = Convert.ToHexStringLower(SHA256.HashData(content)), Core = module.Core, Dependencies = module.Dependencies, Notes = new("إصلاحات", "Repairs"),
        };
    }

    /// <summary>A newer list each time.</summary>
    public void Publish(params Release[] releases) => Files["modules.json"] = new ReleaseList(created = created.AddMinutes(1), releases).ToArray(ModuleServer.Key.Private);
    public void PublishCore(params Release[] releases) => Files["core.json"] = new ReleaseList(created = created.AddMinutes(1), releases).ToArray(CoreKey.Private);

    public async Task<string> TextAsync(string sql) => await App.Database.ReadAsync<string>(sql) ?? "";
    public async Task<UpdateRecord> LastAsync(string id)
    {
        await using var connection = await App.Services.GetRequiredService<ModuleStore>().OpenAsync(CancellationToken.None);
        return (await UpdateRecord.ReadAsync(connection, id, 1, CancellationToken.None)).Single();
    }
}

/// <summary>New versions of modules: changing the tables, going back without losing anything, and finding and fetching versions.</summary>
public sealed class ModuleUpdateTests(UpdateServer server) : IClassFixture<UpdateServer>
{
    private const string NotesUp = "CREATE TYPE mood AS ENUM ('good', 'bad'); CREATE TABLE lists (list_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, title text NOT NULL); " +
        "CREATE TABLE notes (note_id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, list_id integer NOT NULL REFERENCES lists, above integer REFERENCES notes, company_id integer NOT NULL DEFAULT lozema_company(), " +
        "said text NOT NULL, feels mood NOT NULL DEFAULT 'good', length integer GENERATED ALWAYS AS (length(said)) STORED, price numeric(10, 2), made timestamptz NOT NULL DEFAULT now(), raw bytea)";
    private const string NotesDown = "DROP TABLE notes; DROP TABLE lists; DROP TYPE mood";
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    private static ModulePackage Package(string id, string version, Action<Dictionary<string, byte[]>>? change = null, string core = "*", object? dependencies = null, object? texts = null, string? key = null)
    {
        var files = ProbePackage.Files(id, version, core, dependencies, texts).With("0002_notes", NotesUp, NotesDown);
        change?.Invoke(files);
        return ModulePackage.Create(files, key ?? ModuleServer.Key.Private);
    }

    private async Task InstallAsync(ModulePackage package)
    {
        await server.Manager.AddAsync(package.ToArray(), null, Now);
        await server.Manager.InstallAsync(package.Manifest.Id, package.Manifest.Version, (await server.Manager.NeedsAsync(package, Now)).ToText(), null, Now);
        await server.Manager.ActivateAsync(package.Manifest.Id, Now);
    }

    private async Task UpdateAsync(ModulePackage package)
    {
        await server.Manager.AddAsync(package.ToArray(), null, Now);
        await server.Manager.UpdateAsync(package.Manifest.Id, package.Manifest.Version, null, null, false, Now);
    }

    private Task BackAsync(string id, string version) => server.Manager.RollBackAsync(id, SemanticVersion.Parse(version), null, null, Now);

    private Task<int> RunAsync(string id, string sql) => server.App.Database.ReadAsync<int>($"SET search_path TO {ModuleSchema.NameOf(id)}; {sql}; SELECT 1");

    /// <summary>Rows with everything that a copy could get wrong: keys that point to each other, a type of the module, special signs, an empty value, bytes and settings.</summary>
    private async Task FillAsync(string id)
    {
        await RunAsync(id, """
            INSERT INTO lists (title) VALUES ('أولى'), ('Second, with ''quotes'''), ('third');
            INSERT INTO notes (note_id, list_id, above, company_id, said, feels, price, raw) VALUES (10, 1, NULL, 1, E'سطر\nثانٍ', 'bad', 12.50, '\x00ff'), (5, 2, 10, 2, '', 'good', NULL, NULL);
            INSERT INTO notes (list_id, company_id, said) SELECT 1, 1, 'row ' || i FROM generate_series(20, 60) i ON CONFLICT DO NOTHING
            """);
        await server.App.Database.ReadAsync<int>($"""INSERT INTO "ModuleSettings" ("ModuleId", "CompanyId", "Key", "Value") VALUES ('{id}', 1, 'size', '[1, "ب"]') ON CONFLICT DO NOTHING; SELECT 1""");
    }

    private Task<string> RowsAsync(string id) => server.TextAsync($"""
        SELECT (SELECT string_agg(n::text, '|' ORDER BY note_id) FROM {ModuleSchema.NameOf(id)}.notes n) || (SELECT string_agg(l::text, '|' ORDER BY list_id) FROM {ModuleSchema.NameOf(id)}.lists l)
            || (SELECT string_agg("Key" || "Value"::text, '|') FROM "ModuleSettings" WHERE "ModuleId" = '{id}')
        """);

    private async Task<string> StateAsync(string id)
    {
        var module = await server.TextAsync($"""SELECT "Version" || ' ' || "IsActive" || ' ' || coalesce("UpdateId"::text, '-') || ' ' || coalesce("Problem", '-') FROM "Modules" WHERE "ModuleId" = '{id}'""");
        var running = server.Runtime.Current.Running.TryGetValue(id, out var one) ? one.Manifest.Version.ToString() : "none";
        return $"{module}, runs {running}";
    }

    private static async Task<ModuleRefusalException> RefusedAsync(string code, Func<Task> work)
    {
        var refusal = await Assert.ThrowsAsync<ModuleRefusalException>(work);
        Assert.True(code == refusal.Code, refusal.Message);
        return refusal;
    }

    [Fact]
    public async Task An_update_changes_tables_and_keeps_every_row_and_goes_back_as_long_as_nothing_is_lost()
    {
        const string id = "test.update";
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var rows = await RowsAsync(id);

        var next = Package(id, "1.1.0", files => files.With("0003_color", "ALTER TABLE notes ADD COLUMN color text NOT NULL DEFAULT 'red'; CREATE TABLE tags (tag text PRIMARY KEY)", "DROP TABLE tags; ALTER TABLE notes DROP COLUMN color"));
        await UpdateAsync(next);
        Assert.Equal("1.1.0 true - -, runs 1.1.0", await StateAsync(id));
        Assert.Equal("installed, activated, updated from 1.0.0", await server.TextAsync($"SELECT string_agg(step, ', ' ORDER BY step_id) FROM {ModuleSchema.NameOf(id)}.steps"));
        Assert.Equal((UpdateStatus.Done, UpdateStep.End, true, null), (await server.LastAsync(id) is var done ? (done.Status, done.Step, done.HasCopy, done.Problem) : default));
        Assert.Equal(41, await server.App.Database.ReadAsync<long>($"SELECT count(*) FROM {ModuleSchema.NameOf(id)}.notes WHERE color = 'red'"));
        // Companies are separated as before.
        Assert.Equal(1, await server.App.Database.ReadAsync<long>($"SELECT count(*) FROM pg_policies WHERE schemaname = '{ModuleSchema.NameOf(id)}'"));

        // Somebody used what is new, so going back would lose it.
        await RunAsync(id, "UPDATE notes SET color = 'blue' WHERE note_id = 10; INSERT INTO tags VALUES ('x')");
        var refusal = await RefusedAsync(ModuleObstacles.WouldLoseData, () => BackAsync(id, "1.0.0"));
        Assert.Equal("notes.color, tags", refusal.Values[0]);
        Assert.Equal("1.1.0 true - -, runs 1.1.0", await StateAsync(id));
        Assert.Equal("blue", await server.TextAsync($"SELECT color FROM {ModuleSchema.NameOf(id)}.notes WHERE note_id = 10"));

        // Nothing new is used any more. What was written meanwhile into the old columns stays.
        await RunAsync(id, "UPDATE notes SET color = 'red'; DELETE FROM tags; UPDATE notes SET said = 'later' WHERE note_id = 5");
        await BackAsync(id, "1.0.0");
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
        Assert.Equal("later", await server.TextAsync($"SELECT said FROM {ModuleSchema.NameOf(id)}.notes WHERE note_id = 5"));
        await RunAsync(id, "UPDATE notes SET said = '' WHERE note_id = 5");
        Assert.Equal(rows, await RowsAsync(id));
        Assert.Equal("ModuleInstall, ModuleActivate, ModuleUpdate, ModuleRollback", await server.TextAsync($"""SELECT string_agg("Action", ', ' ORDER BY "AuditEntryId") FROM "AuditEntries" WHERE "RecordType" = 'Module' AND "RecordId" = '{id}'"""));
        await RefusedAsync(ModuleObstacles.NotNewer, () => UpdateAsync(Package(id, "0.9.0")));
    }

    /// <summary>A backup reads every table and keeps each one until it ends. One that begins while a version changes must not hold the module up, or end the change that is complete already.</summary>
    [Fact]
    public async Task Somebody_who_reads_the_tables_for_long_does_not_hold_up_the_end_of_an_update()
    {
        const string id = "test.backup";
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var update = UpdateAsync(Package(id, "1.1.0", files => files.With("0003_slow", "ALTER TABLE notes ADD COLUMN more text; SELECT pg_sleep(1)", "ALTER TABLE notes DROP COLUMN more")));
        await using var backup = new NpgsqlConnection(server.App.Database.ConnectionString);
        await backup.OpenAsync(Now);
        await using var transaction = await backup.BeginTransactionAsync(Now);
        while (await server.TextAsync($"""SELECT coalesce((SELECT "Step" FROM "Updates" WHERE "Target" = '{id}'), '')""") != nameof(UpdateStep.Change))
            await Task.Delay(20, Now);
        // It waits now, and has the table as soon as the change of the tables is complete.
        await using (var read = new NpgsqlCommand($"LOCK TABLE {ModuleSchema.NameOf(id)}.notes IN ACCESS SHARE MODE", backup))
            await read.ExecuteNonQueryAsync(Now);
        await update.WaitAsync(TimeSpan.FromSeconds(20), Now);
        Assert.Equal("1.1.0 true - -, runs 1.1.0", await StateAsync(id));
        Assert.Equal((UpdateStatus.Done, null), (await server.LastAsync(id) is var last ? (last.Status, last.Fingerprint) : default));

        await transaction.RollbackAsync(Now);
        await BackAsync(id, "1.0.0");
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
    }

    [Theory]
    [InlineData("does not start after the change", "fail:check", UpdateStatus.Recovered)]
    [InlineData("fails in its own step", "fail:updated from 1.0.0", UpdateStatus.Recovered)]
    public async Task A_version_that_does_not_work_goes_away_again_with_everything_it_did(string why, string text, UpdateStatus status)
    {
        var id = "test.bad" + text.Length;
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var rows = await RowsAsync(id);
        // It destroys rows and tables on its way.
        var bad = Package(id, "2.0.0", files => files.With("0003_break", "ALTER TABLE notes DROP CONSTRAINT notes_above_fkey; DELETE FROM notes WHERE note_id = 10; ALTER TABLE notes ADD CONSTRAINT notes_above_fkey FOREIGN KEY (above) REFERENCES notes NOT VALID; ALTER TABLE notes ADD COLUMN more text",
            "ALTER TABLE notes DROP COLUMN more; ALTER TABLE notes DROP CONSTRAINT notes_above_fkey; ALTER TABLE notes ADD CONSTRAINT notes_above_fkey FOREIGN KEY (above) REFERENCES notes NOT VALID"), texts: new Dictionary<string, string> { [text] = "yes" });
        await server.Manager.AddAsync(bad.ToArray(), null, Now);
        // The constraint is not built as before after the way back, so this one is refused before anything happens.
        await RefusedAsync(ModuleObstacles.NoWayBack, () => server.Manager.UpdateAsync(id, new(2, 0, 0), null, null, false, Now));
        Assert.Equal(UpdateStatus.Unchanged, (await server.LastAsync(id)).Status);

        var harmful = Package(id, "2.0.1", files => files.With("0003_break", "UPDATE notes SET above = NULL, said = 'gone'; DELETE FROM notes WHERE note_id = 10; ALTER TABLE notes ADD COLUMN more text", "ALTER TABLE notes DROP COLUMN more"),
            texts: new Dictionary<string, string> { [text] = "yes" });
        await RefusedAsync(ModuleObstacles.DoesNotStart, () => UpdateAsync(harmful));
        var last = await server.LastAsync(id);
        Assert.True(status == last.Status, why);
        Assert.Contains("Failed in", last.Problem, StringComparison.Ordinal);
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
        Assert.Equal(rows, await RowsAsync(id));

        // The module works on: new rows get new numbers, and the way to a good version is open.
        await RunAsync(id, "INSERT INTO notes (list_id, company_id, said) VALUES (3, 1, 'after')");
        await UpdateAsync(Package(id, "2.1.0"));
        Assert.Equal("2.1.0 true - -, runs 2.1.0", await StateAsync(id));
    }

    [Fact]
    public async Task What_cannot_work_is_refused_before_anything_changes()
    {
        const string id = "test.refused";
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var rows = await RowsAsync(id);
        var other = PublisherKey.Create();
        server.App.Services.GetRequiredService<IOptions<ModuleOptions>>().Value.TrustedPublishers["Second publisher"] = other.Public;

        await RefusedAsync(ModuleObstacles.OtherPublisher, () => UpdateAsync(Package(id, "1.1.0", key: other.Private)));
        await RefusedAsync(ModuleObstacles.Core, () => UpdateAsync(Package(id, "1.2.0", core: "^9.0.0")));
        await RefusedAsync(ModuleObstacles.MissingDependency, () => UpdateAsync(Package(id, "1.3.0", dependencies: new Dictionary<string, string> { ["test.nobody"] = "^1.0.0" })));
        // It fails while it runs. A wrong name would do too, but SecurityTests runs at the same time and collects every complaint about one.
        await RefusedAsync(ModuleObstacles.Migration, () => UpdateAsync(Package(id, "1.4.0", files => files.With("0003_wrong", "ALTER TABLE notes ADD COLUMN one text; SELECT 1 / 0", "SELECT 1"))));
        await RefusedAsync(ModuleObstacles.NoWayBack, () => UpdateAsync(Package(id, "1.5.0", files => files.With("0003_leaves", "CREATE TABLE stays (x integer)", "SELECT 1"))));
        await RefusedAsync(ModuleObstacles.NoWayBack, () => UpdateAsync(Package(id, "1.6.0", files => files.With("0003_leaves", "CREATE TABLE stays (x integer)", "DROP TABLE other"))));
        // Somebody rewrote a change of tables that ran here already.
        await RefusedAsync(ModuleObstacles.OtherTables, () => UpdateAsync(Package(id, "1.7.0", files => files.With("0002_notes", NotesUp + ";", NotesDown))));

        // Another module that needs the old version.
        await InstallAsync(Package("test.needs", "1.0.0", dependencies: new Dictionary<string, string> { [id] = "~1.0.0" }));
        await RefusedAsync(ModuleObstacles.NeededInOtherVersion, () => UpdateAsync(Package(id, "1.8.0")));

        // A table that somebody changed by hand cannot be brought back from the packages, so there is no safe copy.
        await RunAsync(id, "ALTER TABLE notes ADD COLUMN by_hand text DEFAULT 'x'");
        await server.Manager.DeactivateAsync("test.needs", Now);
        await server.Manager.RemoveAsync("test.needs", true, Now);
        await RefusedAsync(ModuleObstacles.NoCopy, () => UpdateAsync(Package(id, "1.9.0")));
        await RunAsync(id, "ALTER TABLE notes DROP COLUMN by_hand");

        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
        Assert.Equal(rows, await RowsAsync(id));
        Assert.Equal(0, await server.App.Database.ReadAsync<long>("SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'mod\\_test\\_refused\\_\\_%'"));
    }

    [Fact]
    public async Task A_server_that_dies_in_the_middle_leaves_a_module_that_comes_back()
    {
        const string id = "test.crash";
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var rows = await RowsAsync(id);
        await UpdateAsync(Package(id, "1.1.0", files => files.With("0003_more", "UPDATE notes SET said = said || '!'; ALTER TABLE notes ADD COLUMN more text", "ALTER TABLE notes DROP COLUMN more")));
        Assert.NotEqual(rows, await RowsAsync(id));

        // As it stands when the server stops between the change of the tables and the check of the new version.
        await server.App.Database.ReadAsync<int>($"""
            UPDATE "Updates" SET "Status" = 'Running', "Step" = 'Confirm', "EndedDate" = NULL, "Fingerprint" = NULL WHERE "Target" = '{id}';
            UPDATE "Modules" SET "UpdateId" = (SELECT "UpdateId" FROM "Updates" WHERE "Target" = '{id}') WHERE "ModuleId" = '{id}'; SELECT 1
            """);
        await server.Runtime.RefreshAsync(Now);
        Assert.Equal("none", (await StateAsync(id)).Split(' ')[^1]);
        await server.Manager.RecoverAsync(Now);
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
        Assert.Equal(rows, await RowsAsync(id));
        Assert.Equal((UpdateStatus.Recovered, """["Interrupted"]"""), (await server.LastAsync(id) is var last ? (last.Status, last.Problem) : default));

        // And before the change of the tables was complete.
        await server.App.Database.ReadAsync<int>($"""
            INSERT INTO "Updates" ("Target", "Kind", "FromVersion", "ToVersion", "Status", "Step", "IsAutomatic", "StartedDate") VALUES ('{id}', 'Update', '1.0.0', '1.1.0', 'Running', 'Change', false, now());
            UPDATE "Modules" SET "UpdateId" = (SELECT max("UpdateId") FROM "Updates") WHERE "ModuleId" = '{id}'; SELECT 1
            """);
        await server.Manager.RecoverAsync(Now);
        Assert.Equal(UpdateStatus.Unchanged, (await server.LastAsync(id)).Status);
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));

        // When it cannot be put back, the module stands still, the others go on, and later it works.
        await server.App.Database.ReadAsync<int>($"""
            INSERT INTO "Updates" ("Target", "Kind", "FromVersion", "ToVersion", "Status", "Step", "IsAutomatic", "StartedDate") VALUES ('{id}', 'Update', '0.5.0', '1.0.0', 'Running', 'Confirm', false, now());
            UPDATE "Modules" SET "UpdateId" = (SELECT max("UpdateId") FROM "Updates") WHERE "ModuleId" = '{id}'; SELECT 1
            """);
        await server.Manager.RecoverAsync(Now);
        Assert.Equal(UpdateStatus.Stuck, (await server.LastAsync(id)).Status);
        await RefusedAsync(ModuleObstacles.Stuck, () => UpdateAsync(Package(id, "1.2.0")));
        Assert.Equal(rows, await RowsAsync(id));
        await server.App.Database.ReadAsync<int>($"""UPDATE "Updates" SET "FromVersion" = '1.0.0' WHERE "Target" = '{id}' AND "FromVersion" = '0.5.0'; SELECT 1""");
        await server.Manager.RecoverAsync(Now);
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
    }

    [Fact]
    public async Task A_copy_comes_back_only_while_nobody_wrote_anything_and_old_copies_go_away()
    {
        const string id = "test.copies";
        await InstallAsync(Package(id, "1.0.0"));
        await FillAsync(id);
        var rows = await RowsAsync(id);
        // The rows change their form, which no way back can undo.
        ModulePackage Merging(string version) => Package(id, version, files => files.With("0003_merge", "UPDATE notes SET said = upper(said) || list_id; ALTER TABLE notes RENAME COLUMN price TO cost", "ALTER TABLE notes RENAME COLUMN cost TO price"));
        await UpdateAsync(Merging("1.1.0"));
        await BackAsync(id, "1.0.0");
        Assert.Equal(rows, await RowsAsync(id));
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));

        await server.Manager.UpdateAsync(id, new(1, 1, 0), null, null, false, Now);
        await RunAsync(id, "INSERT INTO notes (list_id, company_id, said) VALUES (1, 1, 'new')");
        await RefusedAsync(ModuleObstacles.WouldLoseData, () => BackAsync(id, "1.0.0"));
        Assert.Equal("new", await server.TextAsync($"SELECT said FROM {ModuleSchema.NameOf(id)}.notes ORDER BY note_id DESC LIMIT 1"));

        // Two are kept, as the settings say, and none after the data was erased.
        await UpdateAsync(Merging("1.2.0"));
        await UpdateAsync(Merging("1.3.0"));
        const string copies = "SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'mod\\_test\\_copies\\_\\_copy%'";
        Assert.Equal(2, await server.App.Database.ReadAsync<long>(copies));
        await server.Manager.DeactivateAsync(id, Now);
        await server.Manager.RemoveAsync(id, true, Now);
        Assert.Equal(0, await server.App.Database.ReadAsync<long>("SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'mod\\_test\\_copies%'"));
    }

    [Fact]
    public async Task An_older_version_that_still_runs_somewhere_cannot_write_into_new_tables()
    {
        const string id = "test.servers";
        await InstallAsync(Package(id, "1.0.0"));
        var old = server.Runtime.Current.Running[id];
        await UpdateAsync(Package(id, "1.1.0"));
        var call = new ModuleCall(ModuleCallKind.Action, "sql", ModuleCaller.Application, 1, ModuleRequest.Empty with { Body = System.Text.Json.JsonSerializer.SerializeToElement(new { sql = "INSERT INTO lists (title) VALUES ('old')" }) });
        var error = await Assert.ThrowsAsync<ModuleFailedException>(() => server.Runtime.RunAsync(old, call, Now));
        Assert.Contains("replaced by 1.1.0", error.Message, StringComparison.Ordinal);
        await server.Runtime.RunAsync(id, call, Now);
        Assert.Equal(1, await server.App.Database.ReadAsync<long>($"SELECT count(*) FROM {ModuleSchema.NameOf(id)}.lists"));
    }

    [Fact]
    public async Task Newer_versions_are_found_in_the_channel_that_a_module_follows_and_installed_by_the_server_when_wanted()
    {
        const string id = "test.feed";
        await InstallAsync(Package(id, "1.0.0"));
        var releases = new List<Release> { server.Offer(Package(id, "1.1.0")), server.Offer(Package(id, "1.2.0-beta.1")), server.Offer(Package(id, "1.3.0-dev.1")), server.Offer(Package(id, "2.0.0", core: "^5.0.0")) };
        server.Publish([.. releases]);
        await server.Source.RefreshAsync(Now);
        async Task<AvailableUpdate?> FoundAsync() => (await server.Desk.ModulesAsync(Now)).FirstOrDefault(one => one.Id == id);
        // The newest does not fit this version of Lozema, so the newest that fits is offered.
        Assert.Equal(("1.1.0", 0), (await FoundAsync() is var stable ? (stable!.Version.ToString(), stable.Obstacles.Count) : default));
        await server.Manager.FollowAsync(id, ReleaseChannel.Beta, false, Now);
        Assert.Equal("1.2.0-beta.1", (await FoundAsync())!.Version.ToString());
        await server.Manager.FollowAsync(id, ReleaseChannel.Development, false, Now);
        Assert.Equal("1.3.0-dev.1", (await FoundAsync())!.Version.ToString());

        // Nothing installs itself until somebody wants it.
        Assert.Equal(0, await server.Desk.UpdateAutomaticallyAsync(Now));
        await server.Manager.FollowAsync(id, ReleaseChannel.Stable, true, Now);
        Assert.Equal(1, await server.Desk.UpdateAutomaticallyAsync(Now));
        Assert.Equal("1.1.0 true - -, runs 1.1.0", await StateAsync(id));
        Assert.True((await server.LastAsync(id)).IsAutomatic);
        // What does not fit stays visible with its reason.
        Assert.Equal(("2.0.0", ModuleObstacles.Core), (await FoundAsync() is var next ? (next!.Version.ToString(), next.Obstacles.Single().Code) : default));

        // A failure is not tried again every day.
        releases.Add(server.Offer(Package(id, "1.4.0", texts: new Dictionary<string, string> { ["fail:check"] = "yes" })));
        server.Publish([.. releases]);
        await server.Source.RefreshAsync(Now);
        Assert.Equal(0, await server.Desk.UpdateAutomaticallyAsync(Now));
        var failed = await server.LastAsync(id);
        Assert.Equal((UpdateStatus.Recovered, "1.1.0 true - -, runs 1.1.0"), (failed.Status, await StateAsync(id)));
        Assert.Equal(0, await server.Desk.UpdateAutomaticallyAsync(Now));
        Assert.Equal(failed.Id, (await server.LastAsync(id)).Id);

        // The publisher takes the installed version back.
        server.Publish(releases[0] with { Withdrawn = new("خطأ في الحساب", "It counts wrongly") });
        await server.Source.RefreshAsync(Now);
        Assert.Equal("It counts wrongly", (await server.Desk.WithdrawnAsync(Now))[id].En);
    }

    [Fact]
    public async Task Lists_and_files_that_somebody_changed_on_the_way_are_not_taken()
    {
        const string id = "test.attack";
        await InstallAsync(Package(id, "1.0.0"));
        var good = server.Offer(Package(id, "1.1.0"));
        server.Publish(good);
        var older = server.Files["modules.json"];
        server.Publish(good, server.Offer(Package(id, "1.2.0")));
        await server.Source.RefreshAsync(Now);
        async Task<string?> ProblemAsync() => (await server.Source.ReadAsync(Now)).Single(one => one.Name == "Test publisher").Problem;
        async Task<int> KnownAsync() => (await server.Source.ReadAsync(Now)).Single(one => one.Name == "Test publisher").List!.Releases.Count;
        Assert.Null(await ProblemAsync());

        server.Files["modules.json"] = older;
        await server.Source.RefreshAsync(Now);
        Assert.Contains("older", await ProblemAsync(), StringComparison.Ordinal);
        server.Files["modules.json"] = new ReleaseList(DateTimeOffset.UtcNow, [good]).ToArray(PublisherKey.Create().Private);
        await server.Source.RefreshAsync(Now);
        Assert.Contains("not signed", await ProblemAsync(), StringComparison.Ordinal);
        server.Files["modules.json"] = Encoding.UTF8.GetBytes("<html>");
        await server.Source.RefreshAsync(Now);
        Assert.Contains("not a list", await ProblemAsync(), StringComparison.Ordinal);
        server.Files.TryRemove("modules.json", out _);
        await server.Source.RefreshAsync(Now);
        Assert.Contains("404", await ProblemAsync(), StringComparison.Ordinal);
        // The last good list is still there.
        Assert.Equal(2, await KnownAsync());

        var file = $"{id}-1.2.0.lzmod";
        var whole = server.Files[file];
        server.Files[file] = [.. whole, 0];
        Assert.Contains("larger", (await RefusedAsync(ModuleObstacles.NotFetched, () => server.Desk.UpdateAsync(id, new(1, 2, 0), null, null, false, Now))).Values[0], StringComparison.Ordinal);
        server.Files[file] = [.. whole[..^1], (byte)(whole[^1] ^ 1)];
        Assert.Contains("differs", (await RefusedAsync(ModuleObstacles.NotFetched, () => server.Desk.UpdateAsync(id, new(1, 2, 0), null, null, false, Now))).Values[0], StringComparison.Ordinal);
        // The right checksum on the package of another module.
        server.Publish(server.Offer(Package("test.trojan", "1.2.0")) with { Id = id });
        await server.Source.RefreshAsync(Now);
        Assert.Contains("another package", (await RefusedAsync(ModuleObstacles.NotFetched, () => server.Desk.UpdateAsync(id, new(1, 2, 0), null, null, false, Now))).Values[0], StringComparison.Ordinal);
        Assert.Equal("1.0.0 true - -, runs 1.0.0", await StateAsync(id));
    }

    [Fact]
    public async Task A_newer_version_of_the_application_is_found_fetched_and_checked_by_the_running_one()
    {
        var file = RandomNumberGenerator.GetBytes(300_000);
        server.Files["lozema-0.2.0.tar.gz"] = file;
        var release = new Release
        {
            Id = Release.CoreId, Version = new(0, 2, 0), Channel = ReleaseChannel.Stable, Date = new(2026, 12, 23), File = new("lozema-0.2.0.tar.gz", UriKind.Relative), Size = file.Length,
            Checksum = Convert.ToHexStringLower(SHA256.HashData(file)), Commit = new string('a', 40),
        };
        server.PublishCore(release, release with { Version = new(0, 3, 0, "beta.1"), Channel = ReleaseChannel.Beta });
        const string id = "test.old";
        await InstallAsync(Package(id, "1.0.0", core: ">=0.1.0 <0.2.0"));
        await server.Source.RefreshAsync(Now);
        var core = await server.Desk.CoreAsync(Now);
        Assert.Equal(("0.2.0", id), (core!.Release.Version.ToString(), core.Unfit.Single().Id));

        var folder = Directory.CreateTempSubdirectory("lozema-core-").FullName;
        Assert.Equal(1, await AdminCommands.FetchUpdateAsync(server.App.Services, folder));
        await server.Manager.DeactivateAsync(id, Now);
        Assert.Equal(0, await AdminCommands.FetchUpdateAsync(server.App.Services, folder));
        Assert.Equal(file, await File.ReadAllBytesAsync(Path.Combine(folder, "lozema-0.2.0.tar.gz"), Now));
        server.Files["lozema-0.2.0.tar.gz"] = RandomNumberGenerator.GetBytes(300_000);
        Assert.Equal(1, await AdminCommands.FetchUpdateAsync(server.App.Services, folder));
        Assert.Empty(Directory.GetFiles(folder));

        // The history knows which version ran when, whoever changed it.
        var first = await server.LastAsync(Release.CoreId);
        Assert.Equal((null, "0.1.0", UpdateStatus.Done), (first.From, first.To.ToString(), first.Status));
        await server.Desk.NoteCoreAsync(Now);
        Assert.Equal(first.Id, (await server.LastAsync(Release.CoreId)).Id);
        Directory.Delete(folder, true);
    }
}
