using System.Text;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Lozema.Modules.Testing;
using Xunit;

namespace Example.Announcements.Tests;

/// <summary>Each test runs the module inside the application, and once more in a process of its own, because every server decides that itself.</summary>
public sealed class AnnouncementsTests
{
    private static readonly TestPerson Reader = new("View") { UserId = 2 };
    private static readonly TestPerson Writer = new("Manage");

    [Theory, InlineData(false), InlineData(true)]
    public async Task Somebody_writes_and_everybody_with_the_right_reads(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        Assert.Contains("There are no announcements.", (await host.PageAsync(person: Reader with { Language = "en" })).Html, StringComparison.Ordinal);

        var id = (await host.ActionAsync("save", new { title = "العيد <b>قريب</b>", text = "إجازة", pinned = true }, Writer)).GetProperty("id").GetInt32();
        var page = await host.PageAsync(person: Reader);
        Assert.Contains("العيد &lt;b&gt;قريب&lt;/b&gt;", page.Html, StringComparison.Ordinal);
        Assert.Contains("مثبت", page.Html, StringComparison.Ordinal);
        Assert.DoesNotContain("/edit", page.Html, StringComparison.Ordinal);
        Assert.Contains("العيد", (await host.PartAsync(ModulePlaces.Dashboard, "latest", Reader)).Html, StringComparison.Ordinal);
        Assert.Equal((1, "example.announcements/announced"), Assert.Single(await host.PublishedAsync()) is var (company, name, _) ? (company, name) : default);

        await host.ActionAsync("save", new { id = $"{id}", title = "انتهى", text = "شكرًا" }, Writer);
        Assert.Contains("value=\"انتهى\"", (await host.PageAsync("edit", Writer, new { id })).Html, StringComparison.Ordinal);
        await host.ActionAsync("delete", new { id }, Writer);
        await Assert.ThrowsAsync<ModuleProblem>(() => host.PageAsync("edit", Writer, new { id }));
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task The_list_is_searched_sorted_and_cut_into_pages(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        foreach (var title in new[] { "أحمد ينضم إلينا", "Zoo trip", "إجازة 50%" })
            await host.ActionAsync("save", new { title, text = "نص" }, Writer);
        await host.ActionAsync("save", new { title = "عند غيرنا", text = "نص" }, Writer with { CompanyId = 2 });

        Assert.Equal("3: Zoo trip, أحمد ينضم إلينا", await FindAsync(new { sort = "title", isDown = false, page = 1, pageSize = 2 }));
        Assert.Equal("3: Zoo trip", await FindAsync(new { sort = "title", isDown = true, page = 2, pageSize = 2 }));
        Assert.Equal("1: أحمد ينضم إلينا", await FindAsync(new { search = " احمد " }));
        Assert.Equal("1: إجازة 50%", await FindAsync(new { search = "%" }));
        // A name that is not a column of the list is never part of the command.
        Assert.Equal("3: إجازة 50%", await FindAsync(new { sort = "title; DROP TABLE announcements", isDown = true, pageSize = 1 }));
        await Assert.ThrowsAsync<ModuleAccessException>(() => host.ActionAsync("find", new { }, Reader));

        async Task<string> FindAsync(object asked)
        {
            var found = await host.ActionAsync("find", asked, Writer);
            return $"{found.GetProperty("total")}: {string.Join(", ", found.GetProperty("rows").EnumerateArray().Select(row => row.GetProperty("title").GetString()))}";
        }
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task A_reader_cannot_write_and_a_stranger_sees_nothing(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        await Assert.ThrowsAsync<ModuleAccessException>(() => host.ActionAsync("save", new { title = "a", text = "b" }, Reader));
        await Assert.ThrowsAsync<ModuleAccessException>(() => host.PageAsync("edit", Reader));
        await Assert.ThrowsAsync<ModuleAccessException>(() => host.PageAsync(person: new TestPerson()));
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task The_features_change_what_people_see(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        foreach (var title in new[] { "أول", "ثان", "ثالث", "رابع" })
            await host.ActionAsync("save", new { title, text = "نص" }, Writer);
        Assert.Contains(Writer.Name, (await host.PageAsync(person: Reader)).Html, StringComparison.Ordinal);
        Assert.DoesNotContain("أول", (await host.PartAsync(ModulePlaces.Dashboard, "latest", Reader)).Html, StringComparison.Ordinal);

        host.SetFeatures(new() { ["writer-names"] = false, ["on-dashboard"] = 4 });
        Assert.DoesNotContain(Writer.Name, (await host.PageAsync(person: Reader)).Html, StringComparison.Ordinal);
        Assert.Contains("أول", (await host.PartAsync(ModulePlaces.Dashboard, "latest", Reader)).Html, StringComparison.Ordinal);
        Assert.Throws<ArgumentException>(() => host.SetFeatures(new() { ["on-dashboard"] = 11 }));
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task A_missing_title_is_named_with_its_field(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        var problem = await Assert.ThrowsAsync<ModuleProblem>(() => host.ActionAsync("save", new { title = " ", text = "b" }, Writer with { Language = "en" }));
        Assert.Equal(("title", "Write a title of 1 to 120 characters."), (problem.Field, problem.Message));
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task A_company_never_sees_the_announcements_of_another(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        var id = (await host.ActionAsync("save", new { title = "سر", text = "داخلي" }, Writer)).GetProperty("id").GetInt32();
        var other = Writer with { CompanyId = 2 };
        Assert.DoesNotContain("سر", (await host.PageAsync(person: other)).Html, StringComparison.Ordinal);
        await Assert.ThrowsAsync<ModuleProblem>(() => host.PageAsync("edit", other, new { id }));
        await host.ActionAsync("delete", new { id }, other);
        Assert.Contains("سر", (await host.PageAsync(person: Reader)).Html, StringComparison.Ordinal);
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task Changed_orders_are_counted_also_after_a_restart(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        await host.RaiseAsync("core/sales.order/update", new CoreRecordEvent("Sales.Order", "7", "Update", 1));
        await host.RestartAsync();
        Assert.Contains("التثبيت: 1", (await host.PartAsync(ModulePlaces.Dashboard, "latest", Reader)).Html, StringComparison.Ordinal);
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task An_update_keeps_the_rows_of_every_company_and_the_way_back_loses_nothing(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        var before = ModuleTestHost.PackageOf(ModuleFolder.Find(AppContext.BaseDirectory)!);
        await host.ActionAsync("save", new { title = "أول", text = "نص" }, Writer);
        await host.ActionAsync("save", new { title = "ثان", text = "نص" }, Writer with { CompanyId = 2 });

        var files = before.Files.ToDictionary();
        files[ModuleManifest.FileName] = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(files[ModuleManifest.FileName]).Replace($"\"version\": \"{before.Manifest.Version}\"", "\"version\": \"1.9.0\"", StringComparison.Ordinal));
        files[$"migrations/{before.Migrations.Count + 1:0000}_color.up.sql"] = "ALTER TABLE announcements ADD COLUMN color text NOT NULL DEFAULT 'red';"u8.ToArray();
        files[$"migrations/{before.Migrations.Count + 1:0000}_color.down.sql"] = "ALTER TABLE announcements DROP COLUMN color;"u8.ToArray();
        await host.UpdateAsync(ModulePackage.Create(files));
        Assert.Equal("1.9.0", host.Manifest.Version.ToString());
        await EverybodySeesTheirOwnAsync();

        // One company used the new column, so nobody can go back without losing it.
        await host.Database(2).ExecuteAsync("UPDATE announcements SET color = 'blue'", cancellationToken: TestContext.Current.CancellationToken);
        Assert.Equal(ModuleObstacles.WouldLoseData, (await Assert.ThrowsAsync<ModuleRefusalException>(() => host.RollBackAsync(before))).Code);
        await EverybodySeesTheirOwnAsync();
        await host.Database(2).ExecuteAsync("UPDATE announcements SET color = 'red'", cancellationToken: TestContext.Current.CancellationToken);
        await host.RollBackAsync(before);
        await EverybodySeesTheirOwnAsync();

        async Task EverybodySeesTheirOwnAsync()
        {
            var (one, two) = ((await host.PageAsync(person: Reader)).Html!, (await host.PageAsync(person: Reader with { CompanyId = 2 })).Html!);
            Assert.Equal((true, false, false, true), (one.Contains("أول", StringComparison.Ordinal), one.Contains("ثان", StringComparison.Ordinal), two.Contains("أول", StringComparison.Ordinal), two.Contains("ثان", StringComparison.Ordinal)));
        }
    }

    [Theory, InlineData(false), InlineData(true)]
    public async Task Every_change_of_the_tables_has_a_way_back(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        await host.CheckMigrationsAsync();
    }
}
