using System.Collections.Concurrent;
using System.Net;
using System.Runtime.ExceptionServices;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Serenity.Data;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>Rules for every page and every service at once. A new one is part of these tests without anyone adding it.</summary>
public sealed partial class SecurityTests(AdminServer server)
{
    /// <summary>Open to everyone who is signed in: the first page, what belongs to the person, and the search and the parts of modules, which look for rights themselves.</summary>
    private static readonly string[] ForEveryone = ["/", "/account/", "/search", "/m/parts/"];

    /// <summary>Forms that a visitor sends before signing in. The page of an invitation answers "not found" without a valid link (InvitationTests).</summary>
    private static readonly string[] ForVisitors = ["/account/sign-in", "/account/second-step", "/account/language", "/account/invitation"];

    /// <summary>Scripts and styles of modules, which hold nothing secret. Without a module there is none; ModuleTests asks for real ones, and for those that must not come.</summary>
    private const string FilesOfModules = "/m/1/files/1/1";
    /// <summary>Pages of a module that is not installed. The rights are tried with real modules in ModuleTests and ModuleApprovalTests.</summary>
    private static readonly string[] PagesOfModule = ["/m/1/1", "/m/1/frame/1/1"];

    /// <summary>SEC-05 for pages. AccessTests does the same for services.</summary>
    [Fact]
    public async Task Every_page_refuses_visitors_and_people_without_rights()
    {
        var pages = Endpoints("GET").Where(path => !ForVisitors.Contains(path) && path != FilesOfModules).ToList();
        Assert.Contains("/people", pages);
        using var visitor = server.Browser();
        using var person = await server.SignedInAsync(AdminServer.WithoutRights);
        foreach (var path in pages)
        {
            using var refused = await visitor.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.True(refused.StatusCode == HttpStatusCode.Unauthorized || (refused.StatusCode == HttpStatusCode.Redirect && refused.Headers.Location!.ToString().Contains("/account/sign-in", StringComparison.Ordinal)),
                $"{path} for a visitor: {refused.StatusCode}");
            if (path == "/" || ForEveryone.Skip(1).Any(start => path.StartsWith(start, StringComparison.Ordinal)))
                continue;
            using var answer = await person.GetAsync(new Uri(path, UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.True(answer.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.Redirect || (PagesOfModule.Contains(path) && answer.StatusCode == HttpStatusCode.NotFound), $"{path} without rights: {answer.StatusCode}");
        }
    }

    /// <summary>SEC-08. Another site can send a form with the cookies of the person, but cannot know the token.</summary>
    [Fact]
    public async Task Every_form_and_service_refuses_a_request_without_the_token()
    {
        var paths = Endpoints("POST").ToList();
        Assert.Contains("/account/sign-out", paths);
        using var person = await server.SignedInAsync(AdminServer.Administrator);
        foreach (var path in paths)
        {
            using HttpContent body = path.StartsWith("/Services/", StringComparison.Ordinal)
                ? new StringContent("{}", System.Text.Encoding.UTF8, "application/json") : new FormUrlEncodedContent([]);
            using var answer = await person.PostAsync(new Uri(path, UriKind.Relative), body, TestContext.Current.CancellationToken);
            Assert.True(answer.StatusCode == HttpStatusCode.BadRequest, $"{path}: {answer.StatusCode}");
        }
        using var still = await person.GetAsync(new Uri("/account/profile", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, still.StatusCode);
    }

    /// <summary>
    /// SEC-11. Whatever a list is asked to search, sort or filter by reaches the database as a value or as a known field, or not at all.
    /// If a sample became part of a statement, PostgreSQL would complain about the statement, so every complaint is collected.
    /// </summary>
    [Fact]
    public async Task Every_list_treats_hostile_input_as_text()
    {
        string[] samples = ["'", "\"", "x'; DROP TABLE \"Products\"; --", "\" OR 1=1 --", "' UNION SELECT \"PasswordHash\" FROM \"Users\" --", "(SELECT pg_sleep(5))", "\\", "%", "[UserId]) OR (1=1"];
        var lists = Endpoints("POST").Where(path => ListService().IsMatch(path)).ToList();
        Assert.True(lists.Count >= 6, string.Join(", ", lists));
        using var person = await server.SignedInAsync(AdminServer.Administrator);
        var complaints = new ConcurrentQueue<string>();
        void Collect(object? sender, FirstChanceExceptionEventArgs e)
        {
            // 42601 syntax, 42703 unknown column, 42883 unknown function, 42804 wrong type.
            if (e.Exception is PostgresException { SqlState: "42601" or "42703" or "42883" or "42804" } complaint)
                complaints.Enqueue(complaint.MessageText);
        }
        AppDomain.CurrentDomain.FirstChanceException += Collect;
        try
        {
            using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default"))
                Assert.Throws<PostgresException>(() => connection.Query<string>("SELECT 'x"));
            Assert.NotEmpty(complaints);
            complaints.Clear();
            await AskAsync(person, lists, samples);
        }
        finally
        {
            AppDomain.CurrentDomain.FirstChanceException -= Collect;
        }
        Assert.Empty(complaints);
        using var after = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        Assert.True(after.Query<bool>("""SELECT to_regclass('"Products"') IS NOT NULL""").Single());
    }

    private static async Task AskAsync(HttpClient person, List<string> lists, string[] samples)
    {
        foreach (var path in lists)
            foreach (var sample in samples)
                foreach (var request in new object[]
                {
                    new { ContainsText = sample },
                    new { ContainsText = "a", ContainsField = sample },
                    new { Sort = new[] { sample } },
                    new { Sort = new[] { sample + " DESC" } },
                    new { EqualityFilter = new Dictionary<string, object> { [sample] = 1 } },
                    new { Criteria = new object[] { new[] { sample }, "=", 1 } },
                    new { Criteria = new object[] { new[] { "x" }, sample, 1 } },
                    new { IncludeColumns = new[] { sample } },
                    new { DistinctFields = new[] { sample } },
                })
                {
                    var json = JsonSerializer.Serialize(request);
                    using var answer = await AdminServer.CallAsync(person, path, json);
                    var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
                    Assert.DoesNotContain("PasswordHash\":", text, StringComparison.Ordinal);
                }
    }

    /// <summary>SEC-19. Browsers remember to use HTTPS alone. The framework leaves localhost out, so this asks as a real address.</summary>
    [Fact]
    public async Task A_real_address_is_only_served_over_https()
    {
        await using var other = AdminServer.For(server.Database.ConnectionString, migrate: false);
        using var secure = other.CreateClient(new() { BaseAddress = new Uri("https://admin.example.test"), AllowAutoRedirect = false });
        using var answer = await secure.GetAsync(new Uri("/account/sign-in", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Contains("max-age=", Assert.Single(answer.Headers.GetValues("Strict-Transport-Security")), StringComparison.Ordinal);
    }

    private IEnumerable<string> Endpoints(string method) => server.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
        .Where(e => e.Metadata.GetMetadata<ControllerActionDescriptor>() is { } action && action.ControllerTypeInfo.Assembly == typeof(Program).Assembly
            && action.MethodInfo.Name != nameof(IDisposable.Dispose)
            && e.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods.Contains(method) == true)
        .Select(e => Parameter().Replace("/" + e.RoutePattern.RawText!.TrimStart('~', '/'), "1")).Distinct();

    [GeneratedRegex(@"\{[^}]+\}")]
    private static partial Regex Parameter();

    [GeneratedRegex("/(List|Sum|Export|Lookup|ByDay|Search)$")]
    private static partial Regex ListService();
}
