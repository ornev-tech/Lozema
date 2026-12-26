using System.Net;
using System.Text.RegularExpressions;
using Lozema.Admin.AddOns;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;
using Serenity.Data;
using Serenity.Extensions;
using Xunit;

[assembly: AssemblyFixture(typeof(Lozema.Admin.Tests.AdminServer))]

namespace Lozema.Admin.Tests;

/// <summary>The real application, set up as in production, on a real database that starts empty.</summary>
public sealed partial class AdminServer : IAsyncLifetime
{
    public const string Administrator = "test-admin";
    public const string WithoutRights = "test-nobody";
    public const string OtherRight = "Test:Other";
    public static readonly string Password = $"Aa1-{Guid.NewGuid():N}";

    /// <summary>
    /// The framework keeps the fields of rows once for the whole process, from the server that started last. A test that stops its
    /// own server would leave the others without them, so all use those of the first, which runs until the end.
    /// </summary>
    private static IRowFieldsProvider? rowFields;

    private WebApplicationFactory<Program>? factory;

    /// <summary>More settings, for a server of its own. The shared one has none.</summary>
    internal IReadOnlyDictionary<string, string?> Settings { get; init; } = new Dictionary<string, string?>();
    public TestDatabase Database { get; private set; } = null!;
    public IServiceProvider Services => factory!.Services;

    /// <summary>The settings are added last, so they win over a developer's own Lozema_ variables. Tests must never reach that database.</summary>
    public static WebApplicationFactory<Program> For(string connectionString, bool migrate, IReadOnlyDictionary<string, string?>? more = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host => host
            .UseEnvironment("Production")
            .ConfigureTestServices(services =>
            {
                services.AddSingleton<IPermissionKeyLister, WithTestRight>();
                if (rowFields is not null)
                    services.AddSingleton(rowFields);
            })
            .ConfigureAppConfiguration(settings => settings.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Data:Default:ConnectionString"] = connectionString,
                ["Data:Migrations:ConnectionString"] = connectionString,
                // Every test comes from one address. AccountTests turns the limit on for its own server.
                ["AccountRateLimit:Enabled"] = "false",
                // SystemSettingsTests turns it on for its own server. The other administrators here sign in with a password alone.
                ["SecondStep:RequiredForAdministrators"] = "false",
                // Tests start jobs themselves, also the archive of the audit log.
                ["Jobs:Enabled"] = "false",
                ["Files:Scanner"] = TestScanner.Address,
                ["Database:MigrateOnStart"] = migrate ? "true" : "false",
            }).AddInMemoryCollection(more ?? new Dictionary<string, string?>())));

    public async ValueTask InitializeAsync()
    {
        Database = await TestDatabase.CreateAsync();
        factory = For(Database.ConnectionString, migrate: true, Settings);
        rowFields ??= Services.GetRequiredService<IRowFieldsProvider>();
        Services.GetRequiredService<FirstAdministrator>().Create(Administrator, Password);
        AddPerson(WithoutRights);
    }

    public void AddPerson(string username)
    {
        var (hash, salt) = Services.GetRequiredService<IPasswordHashService>().Hash(Password);
        using var connection = Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>();
        connection.Insert(new UserRow
        {
            Username = username,
            NormalizedUsername = BaseUserRetrieveService.NormalizeUsername(username),
            DisplayName = username,
            Source = UserRow.OwnSource,
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = 1,
            InsertDate = DateTime.UtcNow,
            InsertUserId = UserRow.SystemUserId,
        });
    }

    public HttpClient Browser()
    {
        var client = factory!.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("Accept", "text/html");
        return client;
    }

    public async Task<HttpClient> SignedInAsync(string username)
    {
        var browser = Browser();
        using var answer = await SignInAsync(browser, username, Password);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        return browser;
    }

    /// <summary>A new person with these rights, signed in.</summary>
    public async Task<HttpClient> WithRightsAsync(string username, params string[] rights)
    {
        ArgumentNullException.ThrowIfNull(rights);
        AddPerson(username);
        using (var connection = Services.GetRequiredService<ISqlConnections>().NewFor<UserRow>())
        {
            var id = connection.First<UserRow>(q => q.Select(UserRow.Fields.UserId).Where(UserRow.Fields.Username == username)).UserId;
            foreach (var right in rights)
                connection.Insert(new UserPermissionRow { UserId = id, PermissionKey = right, Granted = true });
        }
        return await SignedInAsync(username);
    }

    public static async Task<HttpResponseMessage> SignInAsync(HttpClient browser, string username, string password, string returnUrl = "/")
    {
        ArgumentNullException.ThrowIfNull(browser);
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative));
        using var form = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["username"] = username,
            ["password"] = password,
            ["returnUrl"] = returnUrl,
            ["__RequestVerificationToken"] = TokenIn(page),
        });
        return await browser.PostAsync(new Uri("/account/sign-in", UriKind.Relative), form);
    }

    /// <summary>Sends a form, with the token of a page.</summary>
    public static async Task<HttpResponseMessage> PostAsync(HttpClient browser, string path, params (string Name, string Value)[] fields)
    {
        ArgumentNullException.ThrowIfNull(browser);
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative));
        using var form = new FormUrlEncodedContent(fields.Append(("__RequestVerificationToken", TokenIn(page)))
            .Select(f => KeyValuePair.Create(f.Item1, f.Item2)));
        return await browser.PostAsync(new Uri(path, UriKind.Relative), form);
    }

    /// <summary>Calls a service the way the screens do: JSON, with the token of the session in a header.</summary>
    public static async Task<HttpResponseMessage> CallAsync(HttpClient browser, string path, string json = "{}")
    {
        ArgumentNullException.ThrowIfNull(browser);
        var page = await browser.GetStringAsync(new Uri("/account/sign-in", UriKind.Relative));
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json") };
        request.Headers.Add("X-CSRF-TOKEN", TokenIn(page));
        return await browser.SendAsync(request);
    }

    public async ValueTask DisposeAsync()
    {
        if (factory is not null)
            await factory.DisposeAsync();
        if (Database is not null)
            await Database.DisposeAsync();
    }

    public static string TokenIn(string page) => Token().Match(page).Groups[1].Value;

    [GeneratedRegex("name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"")]
    private static partial Regex Token();

    /// <summary>The application has one right so far. The rules about giving rights need a second one.</summary>
    private sealed class WithTestRight(ModulePermissionKeys own) : IPermissionKeyLister
    {
        public IEnumerable<string> ListPermissionKeys(bool includeRoles) => own.ListPermissionKeys(includeRoles).Append(OtherRight);
    }
}
