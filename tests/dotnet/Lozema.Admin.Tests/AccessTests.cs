using System.Net;
using System.Text.Json;
using Lozema.Admin.Inventory;
using Lozema.Admin.Sales;
using Lozema.Admin.Tasks;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

public sealed class AccessTests(AdminServer server)
{
    private const string Users = "/Services/Administration/User/List";

    [Fact]
    public async Task A_visitor_is_sent_to_the_sign_in_page()
    {
        using var browser = server.Browser();
        using var answer = await browser.GetAsync(new Uri("/", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
        Assert.Equal("/account/sign-in", answer.Headers.Location!.AbsolutePath);
    }

    /// <summary>The dashboard, or the first page of the menu that the person may open.</summary>
    [Theory]
    [InlineData("/dashboard", OrderPermissions.View)]
    [InlineData("/dashboard", ProductPermissions.View, TaskPermissions.View)]
    [InlineData("/tasks", TaskPermissions.View)]
    [InlineData("/stock-movements", InventoryPermissions.View)]
    [InlineData("/account/profile")]
    public async Task Sign_in_opens_the_first_page_that_the_person_may_open(string page, params string[] rights)
    {
        var name = $"test-first-{page.Length}-{rights.Length}";
        using var browser = await server.WithRightsAsync(name, rights);
        using var first = await browser.GetAsync(new Uri("/", UriKind.Relative), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Redirect, first.StatusCode);
        Assert.Equal(page, first.Headers.Location!.OriginalString);
        Assert.Contains(name, await browser.GetStringAsync(first.Headers.Location, TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    /// <summary>Only the private staging server delivers it.</summary>
    [Fact]
    public async Task The_component_library_is_in_no_menu_in_production()
    {
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        Assert.DoesNotContain("href=\"/library", await browser.GetStringAsync(new Uri("/dashboard", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_wrong_name_and_a_wrong_password_get_the_same_answer()
    {
        using var browser = server.Browser();
        using var name = await AdminServer.SignInAsync(browser, "test-unknown", AdminServer.Password);
        using var password = await AdminServer.SignInAsync(browser, AdminServer.WithoutRights, "wrong");
        Assert.Equal(HttpStatusCode.Unauthorized, name.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, password.StatusCode);
        Assert.Equal(await AlertAsync(name), await AlertAsync(password));

        static async Task<string> AlertAsync(HttpResponseMessage answer) =>
            (await answer.Content.ReadAsStringAsync()).Split("role=\"alert\">")[1].Split('<')[0];
    }

    [Fact]
    public async Task Too_many_wrong_tries_block_the_right_password_too()
    {
        server.AddPerson("test-guessed");
        using var browser = server.Browser();
        for (var i = 0; i < 10; i++)
            (await AdminServer.SignInAsync(browser, "test-guessed", "wrong")).Dispose();
        using var answer = await AdminServer.SignInAsync(browser, "test-guessed", AdminServer.Password);
        Assert.False(answer.StatusCode == HttpStatusCode.Redirect);
    }

    [Theory]
    [InlineData("https://example.com/")]
    [InlineData("//example.com/")]
    public async Task Sign_in_never_leads_to_another_site(string returnUrl)
    {
        using var browser = server.Browser();
        using var answer = await AdminServer.SignInAsync(browser, AdminServer.Administrator, AdminServer.Password, returnUrl);
        Assert.Equal("/", answer.Headers.Location!.OriginalString);
    }

    [Fact]
    public async Task A_request_without_the_token_of_the_page_is_refused()
    {
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        using var body = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        using var answer = await browser.PostAsync(new Uri(Users, UriKind.Relative), body, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
    }

    /// <summary>SEC-05. A new endpoint is part of this test without anyone adding it.</summary>
    [Theory]
    [InlineData(null)]
    [InlineData(AdminServer.WithoutRights)]
    public async Task Every_service_refuses_people_without_rights(string? username)
    {
        var paths = server.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<ControllerActionDescriptor>() is { } action && action.ControllerTypeInfo.IsAssignableTo(typeof(ServiceEndpoint))
                && action.ControllerTypeInfo.Assembly == typeof(Program).Assembly)
            .Select(e => "/" + e.RoutePattern.RawText!.TrimStart('/')).Distinct().ToList();
        Assert.Contains(Users, paths);

        // The services for everyone who is signed in: their own choices, their own notices, and their own password again.
        if (username is not null)
            paths.RemoveAll(path => path.StartsWith("/Services/Settings/Preference/", StringComparison.Ordinal) || path.StartsWith("/Services/Notices/Notice/", StringComparison.Ordinal)
                || path.StartsWith("/Services/Administration/PasswordAgain/", StringComparison.Ordinal));

        // The framework counts this method of every controller as a service. It does nothing, and these two have no right of their own for it to ask for.
        paths.RemoveAll(path => path is "/Services/Settings/SavedView/Dispose" or "/Services/Marks/RecordMark/Dispose" or "/Services/Inventory/Stock/Dispose");

        using var browser = username is null ? server.Browser() : await server.SignedInAsync(username);
        foreach (var path in paths)
        {
            using var answer = await AdminServer.CallAsync(browser, path);
            Assert.True(answer.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, $"{path}: {answer.StatusCode}");
            Assert.Contains(username is null ? "NotLoggedIn" : "AccessDenied",
                await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task The_list_of_people_holds_no_secrets()
    {
        using var browser = await server.SignedInAsync(AdminServer.Administrator);
        using var answer = await AdminServer.CallAsync(browser, Users, """{"IncludeColumns":["PasswordHash","PasswordSalt","NormalizedUsername"]}""");
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        var people = JsonDocument.Parse(text).RootElement.GetProperty("Entities").EnumerateArray().ToList();
        Assert.Contains(people, p => p.GetProperty("Username").GetString() == AdminServer.Administrator);
        Assert.DoesNotContain("Password", text, StringComparison.OrdinalIgnoreCase);
    }
}
