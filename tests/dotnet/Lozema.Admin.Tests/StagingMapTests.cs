using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>docs/STAGING-MAP.md leads the owner through every page, so a new page has to be in it.</summary>
public sealed partial class StagingMapTests(AdminServer server)
{
    [Fact]
    public async Task Every_page_is_on_the_map()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder!.FullName, "Lozema.slnx")))
            folder = folder.Parent;
        var map = await File.ReadAllTextAsync(Path.Combine(folder.FullName, "docs", "STAGING-MAP.md"), TestContext.Current.CancellationToken);
        // An example number stands for the parameter: /orders/1 is the page /orders/{id}.
        var known = Address().Matches(map).Select(m => Parameter().Replace(m.Groups[1].Value, "#")).ToHashSet();
        var pages = server.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<ControllerActionDescriptor>() is { } action && action.ControllerTypeInfo.Assembly == typeof(Program).Assembly
                && e.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods.Contains("GET") == true)
            .Select(e => Parameter().Replace("/" + e.RoutePattern.RawText!.TrimStart('~', '/'), "#")).Distinct().ToList();
        Assert.Contains("/orders/#", pages);
        Assert.Empty(pages.Except(known));
        Assert.Empty(known.Except(pages));
    }

    /// <summary>The second column of the table.</summary>
    [GeneratedRegex(@"^\| [^|]+ \| \[?(/[^\]| ]*)", RegexOptions.Multiline)]
    private static partial Regex Address();

    [GeneratedRegex(@"\{[^}]+\}|(?<=/)\d+(?=/|$)")]
    private static partial Regex Parameter();
}
