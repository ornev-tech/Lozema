using Lozema.Modules;
using Lozema.Modules.Testing;
using Xunit;

namespace __SPACE__.Tests;

public sealed class __NAME__Tests
{
    // Inside the application, and in a process of its own, where servers run modules that they do not trust.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Somebody_adds_a_note_and_others_read_it(bool isolated)
    {
        await using var host = await ModuleTestHost.StartAsync(isolated: isolated, cancellationToken: TestContext.Current.CancellationToken);
        await host.ActionAsync("add", new { text = "<مرحبا>" }, new TestPerson("Edit"));
        Assert.Contains("&lt;مرحبا&gt;", (await host.PageAsync(person: new TestPerson("View"))).Html);
        await Assert.ThrowsAsync<ModuleProblem>(() => host.ActionAsync("add", new { text = "" }));
    }

    [Fact]
    public async Task Every_change_of_the_tables_has_a_way_back()
    {
        await using var host = await ModuleTestHost.StartAsync(cancellationToken: TestContext.Current.CancellationToken);
        await host.CheckMigrationsAsync();
    }
}
