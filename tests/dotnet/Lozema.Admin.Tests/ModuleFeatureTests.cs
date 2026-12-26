using System.Net;
using System.Text.Json;
using Lozema.Admin.AddOns;
using Lozema.Admin.Host.Commands;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Probe;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;
using static Lozema.Admin.Tests.ModuleTests;

namespace Lozema.Admin.Tests;

/// <summary>What a publisher can set from outside: the features of its own modules, and nothing else.</summary>
public sealed class ModuleFeatureTests(UpdateServer server) : IClassFixture<UpdateServer>
{
    private const string FileName = UpdateServer.Installation + ".json";
    private const string Trusted = "Test publisher";
    private static long version;
    private static CancellationToken Now => TestContext.Current.CancellationToken;
    private ModuleConfigurations Configurations => server.App.Services.GetRequiredService<ModuleConfigurations>();

    private static readonly object[] Features =
    [
        new { key = "new-board", kind = "switch", name = new { ar = "اللوحة الجديدة", en = "New board" }, @default = false },
        new { key = "most-rows", kind = "number", name = new { ar = "أكثر الصفوف", en = "Most rows" }, @default = 20, least = 1, most = 100 },
        new { key = "look", kind = "choice", name = new { ar = "الشكل", en = "Look" }, @default = "list", choices = new[] { "list", "cards" } },
    ];

    [Theory]
    [InlineData(false), InlineData(true)]
    public async Task A_publisher_sets_the_features_of_its_modules_wherever_they_run(bool isIsolated)
    {
        var id = isIsolated ? "guest.features" : "test.features";
        await StartAsync(id, isIsolated);
        Assert.Equal((false, 20, "list"), await SeenAsync(id, 1));

        await GiveAsync(isIsolated, new ManagedFeature(id, "new-board") { Rules = [new(Json(true)) { Companies = [2] }] }, new ManagedFeature(id, "most-rows") { Value = Json(50) }, new ManagedFeature(id, "look") { Value = Json("<script>") });
        Assert.Equal((false, 50, "list"), await SeenAsync(id, 1));
        Assert.Equal((true, 50, "list"), await SeenAsync(id, 2));

        // In an emergency everybody loses it with the next call. Nothing is restarted.
        var running = server.Runtime.Current.Running[id];
        await GiveAsync(isIsolated, new ManagedFeature(id, "new-board") { Value = Json(true), IsDisabled = true });
        Assert.Equal((false, 20, "list"), await SeenAsync(id, 2));
        Assert.Same(running, server.Runtime.Current.Running[id]);
    }

    /// <summary>The core reads no feature at all, and a file has no way to name it. This tries what a publisher with bad intentions could still write.</summary>
    [Fact]
    public async Task A_configuration_reaches_neither_the_core_nor_the_modules_of_others()
    {
        await StartAsync("test.mine", false);
        await StartAsync("guest.mine", true);
        await GiveAsync(isGuest: true, new ManagedFeature("test.mine", "new-board") { Value = Json(true) }, new ManagedFeature("guest.mine", "new-board") { Value = Json(true) }, new ManagedFeature("example.unknown", "all") { IsDisabled = true });
        Assert.Equal((false, 20, "list"), await SeenAsync("test.mine", 1));
        Assert.Equal((true, 20, "list"), await SeenAsync("guest.mine", 1));

        // Everything of it is off, and expired as well. The pages of the core work as before, and so does the module.
        await GiveAsync(false, new ManagedFeature("test.mine", "new-board") { IsDisabled = true }, new ManagedFeature("test.mine", "most-rows") { IsDisabled = true });
        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        foreach (var page in new[] { "/dashboard", "/orders", "/products", "/people", "/modules", "/m/test.mine" })
            Assert.Equal(HttpStatusCode.OK, await StatusAsync(admin, page));
        Assert.True((await ListAsync(admin)).GetProperty("Installed").EnumerateArray().Single(one => one.GetProperty("Id").GetString() == "test.mine").GetProperty("IsActive").GetBoolean());
    }

    [Fact]
    public async Task Only_newer_files_with_the_right_signature_are_taken()
    {
        await StartAsync("test.taken", false);
        await GiveAsync(false, new ManagedFeature("test.taken", "most-rows") { Value = Json(30) });
        var here = server.Files[FileName];
        Assert.Equal(0, await Configurations.RefreshAsync(Now));
        Assert.Null((await StateAsync()).Problem);

        var next = ManagedConfiguration.For(UpdateServer.Installation, version + 1, DateTimeOffset.UtcNow) with { Features = [new("test.taken", "most-rows") { Value = Json(99) }] };
        await RefusedAsync("not signed", next.ToArray(PublisherKey.Create().Private));
        await RefusedAsync("not signed", next.ToArray(ModuleServer.Key.Private));
        await RefusedAsync("another installation", (next with { Installation = "somebody-else" }).ToArray(UpdateServer.ConfigurationKey.Private));
        await RefusedAsync("is not newer", (next with { Version = version }).ToArray(UpdateServer.ConfigurationKey.Private));
        await RefusedAsync("is not newer", (next with { Version = 1 }).ToArray(UpdateServer.ConfigurationKey.Private));
        await RefusedAsync("larger", new byte[ManagedConfiguration.LargestFile + 1]);

        // Without an answer the last good one stays, also after a new start of the server.
        server.Files.TryRemove(FileName, out _);
        Assert.Equal(0, await Configurations.RefreshAsync(Now));
        Assert.Contains("404", (await StateAsync()).Problem, StringComparison.Ordinal);
        Assert.Equal(30, (await SeenAsync("test.taken", 1)).Rows);
        var again = new ModuleConfigurations(server.App.Services.GetRequiredService<ModuleStore>(), server.Source, server.App.Services.GetRequiredService<IModuleHost>(), TimeProvider.System,
            server.App.Services.GetRequiredService<IOptions<ManagementOptions>>(), Microsoft.Extensions.Logging.Abstractions.NullLogger<ModuleConfigurations>.Instance);
        var module = server.Runtime.Current.Running["test.taken"].Manifest;
        Assert.Equal(20, again.Values(module, Trusted, 1)[1].Value.GetInt32());
        await again.LoadAsync(Now);
        Assert.Equal(30, again.Values(module, Trusted, 1)[1].Value.GetInt32());

        // Whoever can write into the database still cannot change a value.
        await server.App.Database.ReadAsync<int>($"""INSERT INTO "ModuleConfigurations" SELECT "Publisher", "KeyId", "Installation", 900000000, convert_to(replace(convert_from("Content", 'UTF8'), 'content":"e', 'content":"f'), 'UTF8'), now() FROM "ModuleConfigurations" WHERE "Version" = {version} RETURNING 1""");
        await again.LoadAsync(Now);
        Assert.Equal(30, again.Values(module, Trusted, 1)[1].Value.GetInt32());
        await server.App.Database.ReadAsync<int>("""DELETE FROM "ModuleConfigurations" WHERE "Version" = 900000000 RETURNING 1""");
        server.Files[FileName] = here;
    }

    [Fact]
    public async Task Administrators_see_every_value_where_it_comes_from_and_what_came_before()
    {
        const string id = "test.shown";
        await StartAsync(id, false);
        await GiveAsync(false, new ManagedFeature(id, "new-board") { Value = Json(true) });
        var first = version;
        await GiveAsync(false, new ManagedFeature(id, "new-board") { IsDisabled = true });
        await GiveAsync(false, change => change with { Restores = first, Notes = new("عادت اللوحة", "The board is back") }, new ManagedFeature(id, "new-board") { Value = Json(true) });

        using var admin = await server.App.SignedInAsync(AdminServer.Administrator);
        var shown = JsonDocument.Parse(await SaidAsync(admin, "Features", new { Id = id })).RootElement;
        Assert.Equal(["اللوحة الجديدة: مفعّلة, من الناشر لهذا الخادم كله", "أكثر الصفوف: 20, القيمة الأصلية", "الشكل: list, القيمة الأصلية"],
            shown.GetProperty("Lines").EnumerateArray().Select(one => $"{one.GetProperty("Name")}: {one.GetProperty("Value")}, {one.GetProperty("Source")}"));
        var newest = shown.GetProperty("Management").GetProperty("History")[0];
        Assert.Equal((version, "عادت اللوحة", first), (newest.GetProperty("Version").GetInt64(), newest.GetProperty("Notes").GetString(), newest.GetProperty("Restores").GetInt64()));
        Assert.Equal(3, await server.App.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "Action" = 'ModuleConfigure' AND "RecordId" = '{id}'"""));
        Assert.Contains("new-board", await server.App.Database.ReadAsync<string>($"""SELECT max("Changes"::text) FROM "AuditEntries" WHERE "Action" = 'ModuleConfigure' AND "RecordId" = '{id}'"""), StringComparison.Ordinal);

        using var other = await server.App.WithRightsAsync("feature-other", "Administration:Security");
        Assert.Contains("Error", await SaidAsync(other, "Features", new { Id = id }), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_file_can_be_brought_by_hand()
    {
        await StartAsync("guest.byhand", true);
        var file = Path.GetTempFileName();
        try
        {
            await File.WriteAllBytesAsync(file, (ManagedConfiguration.For(UpdateServer.Installation, ++version, DateTimeOffset.UtcNow) with { Features = [new("guest.byhand", "look") { Value = Json("cards") }] }).ToArray(GuestServer.Guest.Private), Now);
            Assert.Equal(1, await AdminCommands.TakeConfigurationAsync(server.App.Services, Trusted, file));
            Assert.Equal(1, await AdminCommands.TakeConfigurationAsync(server.App.Services, "Nobody", file));
            Assert.Equal(0, await AdminCommands.TakeConfigurationAsync(server.App.Services, "Guest", file));
            Assert.Equal("cards", (await SeenAsync("guest.byhand", 1)).Look);
        }
        finally
        {
            File.Delete(file);
        }
    }

    [Fact]
    public async Task Without_the_setting_no_publisher_can_set_anything()
    {
        await using var alone = AdminServer.For(server.App.Database.ConnectionString, migrate: false);
        var configurations = alone.Services.GetRequiredService<ModuleConfigurations>();
        Assert.False(configurations.HasAny);
        Assert.False(ActivatorUtilities.CreateInstance<ConfigurationJob>(alone.Services).IsOn);
        Assert.Equal(0, await configurations.RefreshAsync(Now));
        var file = (ManagedConfiguration.For(UpdateServer.Installation, ++version, DateTimeOffset.UtcNow)).ToArray(UpdateServer.ConfigurationKey.Private);
        Assert.Equal(ModuleObstacles.BadConfiguration, (await Assert.ThrowsAsync<ModuleRefusalException>(() => configurations.TakeAsync(Trusted, file, Now))).Code);
    }

    private async Task StartAsync(string id, bool isIsolated)
    {
        var package = isIsolated ? ModulePackage.Create(HostileModule.Files(id, features: Features), GuestServer.Guest.Private) : ModulePackage.Create(ProbePackage.Files(id, features: Features), ModuleServer.Key.Private);
        await server.Manager.AddAsync(package.ToArray(), null, Now);
        await server.Manager.InstallAsync(id, package.Manifest.Version, (await server.Manager.NeedsAsync(package, Now)).ToText(), null, Now);
        await server.Manager.ActivateAsync(id, Now);
        Assert.Equal(isIsolated, server.Runtime.Current.Running[id].IsIsolated);
    }

    private Task GiveAsync(bool isGuest, params ManagedFeature[] features) => GiveAsync(isGuest, change => change, features);

    private async Task GiveAsync(bool isGuest, Func<ManagedConfiguration, ManagedConfiguration> change, params ManagedFeature[] features)
    {
        var next = change(ManagedConfiguration.For(UpdateServer.Installation, ++version, DateTimeOffset.UtcNow) with { Features = features });
        if (isGuest)
        {
            Assert.True(await Configurations.TakeAsync("Guest", next.ToArray(GuestServer.Guest.Private), Now));
            return;
        }
        server.Files[FileName] = next.ToArray(UpdateServer.ConfigurationKey.Private);
        Assert.Equal(1, await Configurations.RefreshAsync(Now));
    }

    private async Task RefusedAsync(string reason, byte[] file)
    {
        server.Files[FileName] = file;
        Assert.Equal(0, await Configurations.RefreshAsync(Now));
        Assert.Contains(reason, (await StateAsync()).Problem, StringComparison.Ordinal);
        Assert.Equal(30, (await SeenAsync("test.taken", 1)).Rows);
    }

    private async Task<ManagementState> StateAsync() => (await Configurations.StatesAsync(Now)).Single(one => one.Publisher == Trusted);

    private async Task<(bool IsOn, int Rows, string Look)> SeenAsync(string id, int company)
    {
        var said = (await server.Runtime.RunAsync(id, new(ModuleCallKind.Action, "features", new(1, "test", "ar", []), company, ModuleRequest.Empty), Now))!.Data!.Value;
        return (said.GetProperty("isOn").GetBoolean(), said.GetProperty("most").GetInt32(), said.GetProperty("look").GetString()!);
    }

    private static JsonElement Json(object value) => JsonSerializer.SerializeToElement(value);
}
