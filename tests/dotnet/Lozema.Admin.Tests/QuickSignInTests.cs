using System.Net;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>The short password of the private staging server, and that it opens nothing anywhere else.</summary>
public sealed class QuickSignInTests : IDisposable
{
    private const string Short = "short-1";
    private readonly DirectoryInfo folder = Directory.CreateTempSubdirectory("lozema-quick");

    public QuickSignInTests() => File.WriteAllText(Path.Combine(folder.FullName, QuickSignIn.FileName), $$"""{ "username": "quick", "password": "{{Short}}" }""");

    public void Dispose() => folder.Delete(true);

    [Fact]
    public async Task It_opens_staging_as_administrator_and_nothing_once_the_file_or_the_environment_is_gone()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using (var staging = Start(database, "Staging", folder.FullName))
        {
            Assert.Equal(HttpStatusCode.Redirect, await AnswerAsync(staging, "quick", Short));
            Assert.Equal(HttpStatusCode.Unauthorized, await AnswerAsync(staging, "quick", "short-2"));
            using var browser = Browser(staging);
            using var signedIn = await AdminServer.SignInAsync(browser, "quick", Short);
            using var people = await browser.GetAsync(new Uri("/people", UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.OK, people.StatusCode);
        }
        // The account is in the database now. It has to stay closed there.
        foreach (var environment in new[] { "Production", "Development", "Test" })
        {
            await using var other = Start(database, environment, folder.FullName);
            Assert.Equal(HttpStatusCode.Unauthorized, await AnswerAsync(other, "quick", Short));
        }
        await using var without = Start(database, "Staging", Path.Combine(folder.FullName, "nothing"));
        Assert.Equal(HttpStatusCode.Unauthorized, await AnswerAsync(without, "quick", Short));
    }

    [Fact]
    public async Task Production_does_not_even_make_the_account()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var production = Start(database, "Production", folder.FullName);
        Assert.Equal(HttpStatusCode.Unauthorized, await AnswerAsync(production, "quick", Short));
        Assert.Equal(0L, await database.ReadAsync<long>("""SELECT count(*) FROM "Users" WHERE "Username" = 'quick'"""));
    }

    [Fact]
    public async Task A_new_start_gives_the_account_back_its_rights_and_changes_nobody_else()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using (var first = Start(database, "Staging", folder.FullName))
        {
            Assert.Equal(HttpStatusCode.Redirect, await AnswerAsync(first, "quick", Short));
            await database.ReadAsync<long>("""WITH gone AS (DELETE FROM "UserRoles" RETURNING 1), off AS (UPDATE "Users" SET "IsActive" = 0 RETURNING 1) SELECT count(*) FROM gone""");
        }
        await using var again = Start(database, "Staging", folder.FullName);
        Assert.Equal(HttpStatusCode.Redirect, await AnswerAsync(again, "quick", Short));
        Assert.Equal(1L, await database.ReadAsync<long>("""SELECT count(*) FROM "Users" """));
        Assert.Equal(1L, await database.ReadAsync<long>("""SELECT count(*) FROM "UserRoles" """));
    }

    [Fact]
    public async Task The_password_rules_stay_the_same_beside_it()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var staging = Start(database, "Staging", folder.FullName);
        Assert.Throws<ValidationError>(() => staging.Services.GetRequiredService<NewPassword>().Validate("password1234", "somebody"));
        Assert.Throws<ValidationError>(() => staging.Services.GetRequiredService<FirstAdministrator>().Create("somebody", "password1234"));
    }

    private static WebApplicationFactory<Program> Start(TestDatabase database, string environment, string folder) =>
        AdminServer.For(database.ConnectionString, migrate: true).WithWebHostBuilder(host => host.UseEnvironment(environment).ConfigureTestServices(services =>
            services.AddSingleton(provider => new QuickSignIn(provider.GetRequiredService<IHostEnvironment>(), folder))));

    private static HttpClient Browser(WebApplicationFactory<Program> app) => app.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

    private static async Task<HttpStatusCode> AnswerAsync(WebApplicationFactory<Program> app, string username, string password)
    {
        using var browser = Browser(app);
        using var answer = await AdminServer.SignInAsync(browser, username, password);
        return answer.StatusCode;
    }
}
