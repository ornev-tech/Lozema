using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Lozema.Admin.AddOns;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Lozema.Modules.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity;
using Serenity.Abstractions;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>A server that trusts one publisher. Its database is its own, because modules change what every page shows.</summary>
public sealed class ModuleServer : IAsyncLifetime
{
    public static readonly (string Private, string Public) Key = PublisherKey.Create();

    public static IReadOnlyDictionary<string, string?> Settings { get; } = new Dictionary<string, string?>
    {
        ["Modules:TrustedPublishers:Test publisher"] = Key.Public,
        ["Modules:CallSeconds"] = "2",
        // The tests look for events themselves.
        ["Modules:LookSeconds"] = "100000",
    };

    public AdminServer App { get; } = new() { Settings = Settings };
    public ModuleManager Manager => App.Services.GetRequiredService<ModuleManager>();
    public ModuleRuntime Runtime => App.Services.GetRequiredService<ModuleRuntime>();

    public ValueTask InitializeAsync() => App.InitializeAsync();
    public ValueTask DisposeAsync() => App.DisposeAsync();

    public async Task AddAsync(Dictionary<string, byte[]> files)
    {
        var package = ModulePackage.Create(files, Key.Private);
        await Manager.AddAsync(package.ToArray(), null, CancellationToken.None);
    }

    public async Task InstallAsync(Dictionary<string, byte[]> files, bool activate = true)
    {
        var package = ModulePackage.Create(files, Key.Private);
        await Manager.AddAsync(package.ToArray(), null, CancellationToken.None);
        await Manager.InstallAsync(package.Manifest.Id, package.Manifest.Version, (await Manager.NeedsAsync(package, CancellationToken.None)).ToText(), null, CancellationToken.None);
        if (activate)
            await Manager.ActivateAsync(package.Manifest.Id, CancellationToken.None);
    }

    /// <summary>What a probe wrote down.</summary>
    public async Task<string> StepsAsync(string id) => await App.Database.ReadAsync<string>($"SELECT string_agg(step, ', ' ORDER BY step_id) FROM {ModuleSchema.NameOf(id)}.steps") ?? "";
}

/// <summary>Modules in the application: installing, rights, pages, events, and everything that can go wrong.</summary>
public sealed class ModuleTests(ModuleServer server) : IClassFixture<ModuleServer>
{
    private static CancellationToken Now => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_module_lives_from_the_upload_to_its_removal()
    {
        const string id = "test.life";
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        var files = ProbePackage.Files(id);
        Assert.Contains("\"NotSigned\"", await UploadAsync(admin, ModulePackage.Create(files)), StringComparison.Ordinal);
        Assert.Contains("\"UnknownPublisher\"", await UploadAsync(admin, ModulePackage.Create(files, PublisherKey.Create().Private)), StringComparison.Ordinal);
        Assert.DoesNotContain("Error", await UploadAsync(admin, ModulePackage.Create(files, ModuleServer.Key.Private)), StringComparison.Ordinal);
        files["web/probe.js"] = [32];
        Assert.Contains("\"OtherContent\"", await UploadAsync(admin, ModulePackage.Create(files, ModuleServer.Key.Private)), StringComparison.Ordinal);

        var waiting = (await ListAsync(admin)).GetProperty("Waiting").EnumerateArray().Single(one => one.GetProperty("Id").GetString() == id);
        Assert.Equal(("مسبار", "Test publisher", 0), (waiting.GetProperty("Name").GetString(), waiting.GetProperty("SignedBy").GetString(), waiting.GetProperty("Obstacles").GetArrayLength()));
        Assert.False(await SchemaExistsAsync(id));

        // It says what it can reach, and nobody installs it without agreeing to exactly that.
        Assert.True(waiting.GetProperty("Access").GetProperty("IsInside").GetBoolean());
        Assert.Contains("\"NotApproved\"", await SaidAsync(admin, "Install", new { Id = id, Version = "1.0.0" }), StringComparison.Ordinal);
        await DoneAsync(admin, "Install", new { Id = id, Version = "1.0.0", Approval = waiting.GetProperty("Access").GetProperty("Approval").GetString() });
        Assert.Equal("installed", await server.StepsAsync(id));
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(admin, $"/m/{id}"));
        await DoneAsync(admin, "TurnOn", new { Id = id });
        Assert.Contains($"href=\"/m/{id}\"", await admin.GetStringAsync(new Uri("/account/profile", UriKind.Relative), Now), StringComparison.Ordinal);

        // Somebody with the smaller right, somebody with the right that implies it, and somebody without.
        using var reader = await server.App.WithRightsAsync("life-reader", $"Module:{id}:See");
        using var worker = await server.App.WithRightsAsync("life-worker", $"Module:{id}:Do");
        using var nobody = await server.App.SignedInAsync(AdminServer.WithoutRights);
        foreach (var person in new[] { reader, worker })
        {
            var page = WebUtility.HtmlDecode(await person.GetStringAsync(new Uri($"/m/{id}?say=<b>", UriKind.Relative), Now));
            Assert.Contains("صفحة المسبار", page, StringComparison.Ordinal);
            Assert.Contains("aria-current=\"page\"", page, StringComparison.Ordinal);
        }
        Assert.Contains("life-worker: &lt;b&gt;", await worker.GetStringAsync(new Uri($"/m/{id}?say=<b>", UriKind.Relative), Now), StringComparison.Ordinal);
        Assert.Contains("<p>Do,See</p>", await worker.GetStringAsync(new Uri($"/m/{id}/open", UriKind.Relative), Now), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(nobody, $"/m/{id}"));
        Assert.DoesNotContain("صفحة المسبار", WebUtility.HtmlDecode(await nobody.GetStringAsync(new Uri("/account/profile", UriKind.Relative), Now)), StringComparison.Ordinal);
        using (var refused = await AdminServer.CallAsync(reader, $"/m/{id}/echo"))
            Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        using (var stranger = server.App.Browser())
            Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(stranger, $"/m/{id}"));

        Assert.Contains("\"StillActive\"", await SaidAsync(admin, "Remove", new { Id = id }), StringComparison.Ordinal);
        await DoneAsync(admin, "TurnOff", new { Id = id });
        Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(reader, $"/m/{id}"));

        // The tables stay, and the rights do not.
        await DoneAsync(admin, "Remove", new { Id = id });
        Assert.Equal("installed, activated, deactivated, removing", await server.StepsAsync(id));
        Assert.Equal(0, await server.App.Database.ReadAsync<long>($"""SELECT count(*) FROM "UserPermissions" WHERE "PermissionKey" LIKE 'Module:{id}:%'"""));
        await server.InstallAsync(ProbePackage.Files(id), activate: false);
        Assert.StartsWith("installed, activated, deactivated, removing, installed", await server.StepsAsync(id), StringComparison.Ordinal);
        await DoneAsync(admin, "Remove", new { Id = id, EraseData = true });
        Assert.False(await SchemaExistsAsync(id));
        Assert.Equal("ModuleInstall, ModuleActivate, ModuleDeactivate, ModuleRemove, ModuleInstall, ModuleErase",
            await server.App.Database.ReadAsync<string>($"""SELECT string_agg("Action", ', ' ORDER BY "AuditEntryId") FROM "AuditEntries" WHERE "RecordType" = 'Module' AND "RecordId" = '{id}'"""));
    }

    [Fact]
    public async Task Only_the_right_to_manage_modules_opens_them_and_with_a_recent_password()
    {
        using var other = await server.App.WithRightsAsync("module-other", "Administration:Security");
        Assert.Equal(HttpStatusCode.Forbidden, await StatusAsync(other, "/modules"));
        Assert.Contains("Error", await SaidAsync(other, "List", new { }), StringComparison.Ordinal);
        Assert.Contains("Error", await SaidAsync(other, "Install", new { Id = "test.none", Version = "1.0.0" }), StringComparison.Ordinal);

        using var manager = await server.App.WithRightsAsync("module-manager", AddOnPermissions.Manage);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(manager, "/modules"));
        Assert.Contains("\"NotFound\"", await SaidAsync(manager, "TurnOn", new { Id = "test.none" }), StringComparison.Ordinal);
        await server.App.Database.ReadAsync<int>("""UPDATE "Sessions" SET "CreatedDate" = now() - interval '1 hour', "ConfirmedDate" = NULL WHERE "UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = 'module-manager')""");
        foreach (var step in new[] { "Install", "TurnOn", "TurnOff", "Remove", "Discard", "Access", "Approve" })
            Assert.Contains("\"RequiresElevation\"", await SaidAsync(manager, step, new { Id = "test.none", Version = "1.0.0" }), StringComparison.Ordinal);
        Assert.Contains("\"RequiresElevation\"", await UploadAsync(manager, ModulePackage.Create(ProbePackage.Files())), StringComparison.Ordinal);
        // The emergency stop does not wait for a password. It still needs the right.
        Assert.Contains("\"NotFound\"", await SaidAsync(manager, "StopNow", new { Id = "test.none" }), StringComparison.Ordinal);
        Assert.Contains("Error", await SaidAsync(other, "StopNow", new { Id = "test.none" }), StringComparison.Ordinal);
        Assert.Contains("Error", await SaidAsync(other, "Activity", new { Id = "test.none" }), StringComparison.Ordinal);
    }

    [Fact]
    public async Task What_a_module_does_wrong_stays_in_the_module()
    {
        const string id = "test.wrong";
        await server.InstallAsync(ProbePackage.Files(id));
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);

        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/echo", """{"a":[1,"ب"]}"""))
            Assert.Equal((HttpStatusCode.OK, """{"data":{"a":[1,"ب"]}}"""), (answer.StatusCode, await answer.Content.ReadAsStringAsync(Now)));
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/problem"))
            Assert.Equal((HttpStatusCode.BadRequest, """{"problem":"The name is missing.","field":"name"}"""), (answer.StatusCode, await answer.Content.ReadAsStringAsync(Now)));
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/broken"))
        {
            Assert.Equal(HttpStatusCode.BadGateway, answer.StatusCode);
            Assert.DoesNotContain("inner detail", await answer.Content.ReadAsStringAsync(Now), StringComparison.Ordinal);
        }
        var started = DateTime.UtcNow;
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/slow"))
            Assert.Equal(HttpStatusCode.BadGateway, answer.StatusCode);
        Assert.True(DateTime.UtcNow - started < TimeSpan.FromSeconds(10));
        using (var answer = await AdminServer.CallAsync(admin, $"/m/{id}/missing"))
            Assert.Equal(HttpStatusCode.NotFound, answer.StatusCode);
        // Another website cannot send an action in the name of the person.
        using (var body = new StringContent("{}", System.Text.Encoding.UTF8, "application/json"))
        using (var answer = await admin.PostAsync(new Uri($"/m/{id}/echo", UriKind.Relative), body, Now))
            Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);

        using (var page = await admin.GetAsync(new Uri($"/m/{id}/broken", UriKind.Relative), Now))
        {
            var text = await page.Content.ReadAsStringAsync(Now);
            Assert.Equal(HttpStatusCode.BadGateway, page.StatusCode);
            Assert.DoesNotContain("inner detail", text, StringComparison.Ordinal);
            Assert.Contains("lz-shell", text, StringComparison.Ordinal);
        }
        var parts = await admin.GetStringAsync(new Uri("/m/parts/home", UriKind.Relative), Now);
        Assert.Contains("from the module", parts, StringComparison.Ordinal);
        Assert.DoesNotContain("inner detail", parts, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Files_come_with_their_type_and_only_those_a_page_needs()
    {
        const string id = "test.files";
        await server.InstallAsync(ProbePackage.Files(id));
        using var anybody = server.App.Browser();
        using (var script = await anybody.GetAsync(new Uri($"/m/{id}/files/1.0.0/probe.js", UriKind.Relative), Now))
            Assert.Equal((HttpStatusCode.OK, "text/javascript", true), (script.StatusCode, script.Content.Headers.ContentType!.MediaType, script.Headers.CacheControl!.Public));
        foreach (var path in new[] { "1.0.0/page.html", "2.0.0/probe.js", "1.0.0/../lib/Lozema.Modules.Probe.dll", "1.0.0/..%2Fmodule.json", "1.0.0/missing.js" })
            Assert.Equal(HttpStatusCode.NotFound, await StatusAsync(anybody, $"/m/{id}/files/{path}"));
    }

    [Fact]
    public async Task A_failed_installation_leaves_nothing_behind()
    {
        const string id = "test.fails";
        async Task RefusedAsync(string code, Dictionary<string, byte[]> files, bool isInstalled = false)
        {
            await server.AddAsync(files);
            Assert.Equal(code, (await Assert.ThrowsAsync<ModuleRefusalException>(() => server.InstallAsync(files))).Code);
            Assert.Equal((isInstalled, isInstalled ? 1 : 0), (await SchemaExistsAsync(id), await server.App.Database.ReadAsync<long>($"""SELECT count(*) FROM "Modules" WHERE "ModuleId" = '{id}' """)));
        }
        await RefusedAsync(ModuleObstacles.Migration, ProbePackage.Files(id, "1.0.1").With("0002_wrong", "CREATE TABLE other (a int); SELECT 1 FROM missing;", "DROP TABLE other;"));
        // A module does not find the tables of the application by accident.
        await RefusedAsync(ModuleObstacles.Migration, ProbePackage.Files(id, "1.0.2").With("0002_wrong", "ALTER TABLE \"Users\" ADD COLUMN x int;", ""));
        await RefusedAsync(ModuleObstacles.DoesNotStart, ProbePackage.Files(id, "1.0.3", texts: new Dictionary<string, string> { ["fail:installed"] = "yes" }));
        await RefusedAsync(ModuleObstacles.Core, ProbePackage.Files(id, "1.0.4", core: ">=99.0.0"));
        await RefusedAsync(ModuleObstacles.MissingDependency, ProbePackage.Files(id, "1.0.5", dependencies: new Dictionary<string, string> { ["test.nothing"] = "*" }));
        // Installed, and it does not switch on.
        await RefusedAsync(ModuleObstacles.DoesNotStart, ProbePackage.Files(id, "1.0.6", texts: new Dictionary<string, string> { ["fail:activated"] = "yes" }), isInstalled: true);
        Assert.False(server.Runtime.Current.Running.ContainsKey(id));
        Assert.False(await server.App.Database.ReadAsync<bool>($"""SELECT "IsActive" FROM "Modules" WHERE "ModuleId" = '{id}'"""));
    }

    [Fact]
    public async Task Modules_that_need_each_other_stay_together()
    {
        await server.InstallAsync(ProbePackage.Files("test.base"), activate: false);
        await server.InstallAsync(ProbePackage.Files("test.above", dependencies: new Dictionary<string, string> { ["test.base"] = "^1.0.0" }), activate: false);
        await RefusedAsync(ModuleObstacles.InactiveDependency, () => server.Manager.ActivateAsync("test.above", Now));
        await server.Manager.ActivateAsync("test.base", Now);
        await server.Manager.ActivateAsync("test.above", Now);
        await RefusedAsync(ModuleObstacles.NeededBy, () => server.Manager.DeactivateAsync("test.base", Now));
        await server.Manager.DeactivateAsync("test.above", Now);
        await server.Manager.DeactivateAsync("test.base", Now);
        await RefusedAsync(ModuleObstacles.NeededBy, () => server.Manager.RemoveAsync("test.base", false, Now));

        static async Task RefusedAsync(string code, Func<Task> work) => Assert.Equal(code, (await Assert.ThrowsAsync<ModuleRefusalException>(work)).Code);
    }

    [Fact]
    public async Task Events_of_the_core_and_of_modules_arrive_and_a_failing_listener_does_not_block()
    {
        const string id = "test.hears";
        await server.InstallAsync(ProbePackage.Files(id, texts: new Dictionary<string, string> { ["fail:heard"] = "yes" }));
        await server.InstallAsync(ProbePackage.Files("test.other"));
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        var pump = server.App.Services.GetRequiredService<ModuleEventPump>();
        async Task DeliverAsync()
        {
            // Entries become visible to modules a moment after their transaction.
            await Task.Delay(300, Now);
            await pump.DeliverAsync(Now);
        }

        using (var told = await AdminServer.CallAsync(admin, "/m/test.other/tell", """{"x":1}"""))
            Assert.Equal(HttpStatusCode.OK, told.StatusCode);
        await server.App.Database.ReadAsync<int>("""INSERT INTO "AuditEntries" ("Action", "RecordType", "RecordId", "Changes") VALUES ('Insert', 'Administration.Role', '77', '[]'), ('Insert', 'Administration.User', '78', '[]')""");
        for (var i = 0; i < ModuleEventPump.MostTries + 1; i++)
            await DeliverAsync();
        var steps = await server.StepsAsync(id);
        Assert.Contains("core/administration.role/insert 77", steps, StringComparison.Ordinal);
        Assert.DoesNotContain("78", steps, StringComparison.Ordinal);
        Assert.Equal(ModuleEventPump.MostTries, steps.Split(", ").Count(step => step == "heard"));
        // Nothing comes twice after it was heard.
        await DeliverAsync();
        Assert.Equal(steps, await server.StepsAsync(id));
    }

    [Fact]
    public async Task Another_server_follows_and_a_damaged_package_does_not_stop_the_application()
    {
        const string id = "test.second";
        await server.InstallAsync(ProbePackage.Files(id), activate: false);
        using var second = AdminServer.For(server.App.Database.ConnectionString, migrate: false, ModuleServer.Settings);
        var there = second.Services.GetRequiredService<ModuleRuntime>();
        Assert.False(there.Current.Running.ContainsKey(id));
        await server.Manager.ActivateAsync(id, Now);
        await there.RefreshAsync(Now);
        Assert.True(there.Current.Running.ContainsKey(id));
        await server.Manager.DeactivateAsync(id, Now);
        await there.RefreshAsync(Now);
        Assert.False(there.Current.Running.ContainsKey(id));

        await server.Manager.ActivateAsync(id, Now);
        var kept = await server.App.Database.ReadAsync<byte[]>($"""SELECT "Content" FROM "ModulePackages" WHERE "ModuleId" = '{id}'""");
        await server.App.Database.ReadAsync<int>($"""UPDATE "ModulePackages" SET "Content" = 'x' WHERE "ModuleId" = '{id}'""");
        using (var third = AdminServer.For(server.App.Database.ConnectionString, migrate: false, ModuleServer.Settings))
        {
            using var browser = third.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
            Assert.Equal(HttpStatusCode.OK, await StatusAsync(browser, "/health/ready"));
            Assert.False(third.Services.GetRequiredService<ModuleRuntime>().Current.Running.ContainsKey(id));
        }
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        var shown = (await ListAsync(admin)).GetProperty("Installed").EnumerateArray().Single(one => one.GetProperty("Id").GetString() == id);
        Assert.Contains("الحزمة غير صالحة", shown.GetProperty("Problem").GetString(), StringComparison.Ordinal);
        await server.App.Database.ReadAsync<int>($"""UPDATE "ModulePackages" SET "Content" = decode('{Convert.ToHexString(kept!)}', 'hex') WHERE "ModuleId" = '{id}'""");
        await server.Runtime.RefreshAsync(Now);
        Assert.Null(await server.App.Database.ReadAsync<string>($"""SELECT "Problem" FROM "Modules" WHERE "ModuleId" = '{id}'"""));
    }

    [Fact]
    public async Task A_publisher_that_is_no_longer_trusted_stops_running()
    {
        const string id = "test.untrusted";
        await server.InstallAsync(ProbePackage.Files(id));
        using var other = AdminServer.For(server.App.Database.ConnectionString, migrate: false, new Dictionary<string, string?>(ModuleServer.Settings) { ["Modules:TrustedPublishers:Test publisher"] = PublisherKey.Create().Public });
        Assert.Empty(other.Services.GetRequiredService<ModuleRuntime>().Current.Running);
        await server.Runtime.RefreshAsync(Now);
    }

    [Fact]
    public async Task The_user_of_the_running_application_needs_no_right_to_make_tables()
    {
        await using var database = await TestDatabase.CreateAsync();
        var user = $"lozema_limited_{Guid.NewGuid():N}";
        var limited = new NpgsqlConnectionStringBuilder(database.ConnectionString) { Username = user, Password = "only-for-this-test" }.ConnectionString;
        await database.ReadAsync<int>($"CREATE ROLE {user} LOGIN PASSWORD 'only-for-this-test'; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {user}; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO {user}");
        try
        {
            using var app = AdminServer.For(database.ConnectionString, migrate: true, new Dictionary<string, string?>(ModuleServer.Settings) { ["Data:Default:ConnectionString"] = limited });
            var manager = app.Services.GetRequiredService<ModuleManager>();
            var package = ModulePackage.Create(ProbePackage.Files("test.limited"), ModuleServer.Key.Private);
            await manager.AddAsync(package.ToArray(), null, Now);
            await manager.InstallAsync("test.limited", package.Manifest.Version, (await manager.NeedsAsync(package, Now)).ToText(), null, Now);
            await manager.ActivateAsync("test.limited", Now);
            await manager.DeactivateAsync("test.limited", Now);
            Assert.Equal("installed, activated, deactivated", await database.ReadAsync<string>("SELECT string_agg(step, ', ' ORDER BY step_id) FROM mod_test_limited.steps"));
            await manager.RemoveAsync("test.limited", true, Now);
            Assert.True(await database.ReadAsync<bool>("SELECT to_regnamespace('mod_test_limited') IS NULL"));
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await database.ReadAsync<int>($"DROP OWNED BY {user}; DROP ROLE {user}");
        }
    }

    [Fact]
    public async Task Without_modules_the_application_is_complete()
    {
        using var app = AdminServer.For(server.App.Database.ConnectionString, migrate: false, new Dictionary<string, string?>(ModuleServer.Settings) { ["Modules:Enabled"] = "false" });
        Assert.Empty(app.Services.GetRequiredService<ModuleRuntime>().Current.Installed);
        Assert.Equal(ModuleObstacles.SwitchedOff, (await Assert.ThrowsAsync<ModuleRefusalException>(() => app.Services.GetRequiredService<ModuleManager>().AddAsync([], null, Now))).Code);
        using var browser = app.CreateClient(new() { BaseAddress = new Uri("https://localhost") });
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(browser, "/account/sign-in"));
    }

    [Fact]
    public void Every_obstacle_has_words_in_both_languages()
    {
        var registry = server.App.Services.GetRequiredService<ILocalTextRegistry>();
        foreach (var code in typeof(ModuleObstacles).GetFields().Select(field => field.Name))
            foreach (var language in new[] { "ar", "en" })
                Assert.False(string.IsNullOrEmpty(registry.TryGet(language, "Site.AddOnObstacles." + code, false)), $"{language} {code}");
    }

    /// <summary>With two database users, as on a server: the owner makes the backup, and may not be stopped by what separates companies.</summary>
    [Fact]
    public async Task The_usual_backup_holds_the_rows_of_every_company()
    {
        var files = ProbePackage.Files("test.backup").With("0002_notes", "CREATE TABLE notes (company_id integer NOT NULL DEFAULT lozema_company(), note text NOT NULL); CREATE VIEW all_notes AS SELECT note FROM notes;", "DROP VIEW all_notes; DROP TABLE notes;");
        await using var kit = await ModuleTestHost.StartAsync(ModulePackage.Create(files), null, false, Now);
        foreach (var company in new[] { 1, 2 })
            await kit.Database(company).ExecuteAsync("INSERT INTO notes (note) VALUES (@note)", new { note = $"of {company}" }, Now);
        // A view does not go around the separation either.
        foreach (var table in new[] { "notes", "all_notes" })
            Assert.Single(await kit.Database(1).QueryAsync<JsonElement>($"SELECT note FROM {table}", null, Now));

        await using var fresh = await TestDatabase.CreateAsync();
        var folder = Directory.CreateTempSubdirectory("lozema-backup-");
        try
        {
            var file = Path.Combine(folder.FullName, "all.dump");
            await RunAsync("pg_dump", kit.OwnerConnectionString, "-Fc", "-f", file);
            await RunAsync("pg_restore", fresh.ConnectionString, "--exit-on-error", "-d", new NpgsqlConnectionStringBuilder(fresh.ConnectionString).Database!, file);
        }
        finally
        {
            folder.Delete(recursive: true);
        }
        Assert.Equal("of 1, of 2", await fresh.ReadAsync<string>("SELECT string_agg(note, ', ' ORDER BY note) FROM mod_test_backup.notes"));
    }

    /// <summary>Runs a program of PostgreSQL as the user of a connection.</summary>
    internal static async Task RunAsync(string program, string connection, params string[] arguments)
    {
        var to = new NpgsqlConnectionStringBuilder(connection);
        using var process = Process.Start(new ProcessStartInfo(program, arguments)
        {
            RedirectStandardError = true,
            Environment = { ["PGHOST"] = to.Host, ["PGPORT"] = $"{to.Port}", ["PGUSER"] = to.Username, ["PGPASSWORD"] = to.Password, ["PGDATABASE"] = to.Database },
        })!;
        var said = await process.StandardError.ReadToEndAsync(Now);
        await process.WaitForExitAsync(Now);
        Assert.True(process.ExitCode == 0, $"{program}: {said}");
    }

    [Fact]
    public async Task The_test_kit_has_the_same_tables_as_the_application()
    {
        const string columns = """
            SELECT string_agg(concat_ws(' ', table_name, column_name, data_type, character_maximum_length, is_nullable), E'\n' ORDER BY table_name, column_name) FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name IN ('Modules', 'ModulePackages', 'ModuleMigrations', 'ModuleSettings', 'ModuleEvents', 'Updates', 'ReleaseLists', 'ModuleHosts', 'ModuleRoles', 'ModuleActivity')
            """;
        await using var kit = await TestDatabase.CreateAsync();
        await kit.ReadAsync<int>(ModuleTestDatabase.Tables);
        Assert.Equal(await server.App.Database.ReadAsync<string>(columns), await kit.ReadAsync<string>(columns));
        const string views = "SELECT string_agg(viewname || definition, E'\n' ORDER BY viewname) FROM pg_views WHERE schemaname = 'lozema_own'";
        Assert.Contains("SESSION_USER", await kit.ReadAsync<string>(views), StringComparison.Ordinal);
        Assert.Equal(await server.App.Database.ReadAsync<string>(views), await kit.ReadAsync<string>(views));
    }

    private Task<bool> SchemaExistsAsync(string id) => server.App.Database.ReadAsync<bool>($"SELECT to_regnamespace('{ModuleSchema.NameOf(id)}') IS NOT NULL");

    internal static async Task<HttpStatusCode> StatusAsync(HttpClient browser, string path)
    {
        using var answer = await browser.GetAsync(new Uri(path, UriKind.Relative), Now);
        return answer.StatusCode;
    }

    internal static async Task<string> SaidAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, "/Services/AddOns/" + service, JsonSerializer.Serialize(request));
        return await answer.Content.ReadAsStringAsync(Now);
    }

    internal static async Task DoneAsync(HttpClient browser, string service, object request) => Assert.Equal("{}", await SaidAsync(browser, service, request));

    internal static async Task<JsonElement> ListAsync(HttpClient browser) => JsonDocument.Parse(await SaidAsync(browser, "List", new { })).RootElement;

    internal static async Task<string> UploadAsync(HttpClient browser, ModulePackage package)
    {
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative), Now);
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(package.ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", package.FileName);
        using var request = new HttpRequestMessage(HttpMethod.Post, "/Services/AddOns/Upload") { Content = form };
        request.Headers.Add("X-CSRF-TOKEN", AdminServer.TokenIn(page));
        using var answer = await browser.SendAsync(request, Now);
        return await answer.Content.ReadAsStringAsync(Now);
    }
}
