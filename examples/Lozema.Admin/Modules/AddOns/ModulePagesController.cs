using System.Globalization;
using System.Text.Json;
using Lozema.Admin.Settings;
using Lozema.AspNetCore.Hosting;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.StaticFiles;

namespace Lozema.Admin.AddOns;

/// <param name="Problem">Shown in place of the page.</param>
/// <param name="Frame">The address of the closed frame that shows the page. Null when it stands in the page itself.</param>
public sealed record ModulePageModel(ModuleManifest Module, ModuleReply? Reply, string? Problem, string? Frame = null);

/// <param name="Reply">Null for a part that could not be drawn, or that a frame shows.</param>
/// <param name="Frame">The address of the closed frame that shows the part.</param>
public sealed record ModulePart(ModuleManifest Module, ModuleReply? Reply, string? Frame = null);

/// <summary>Everything that modules show and answer, below <c>/m/&lt;id&gt;</c>.</summary>
[Authorize]
public sealed class ModulePagesController(ModuleRuntime modules, IPermissionService permissions, ITextLocalizer texts, ModuleKit kit) : Controller
{
    private const string Folder = "~/Modules/AddOns/";
    private const int LargestRequest = 1_000_000;
    private const int LongestQuery = 2000;
    private static readonly FileExtensionContentTypeProvider Types = new(new Dictionary<string, string>
    {
        [".js"] = "text/javascript; charset=utf-8",
        [".css"] = "text/css; charset=utf-8",
        [".json"] = "application/json; charset=utf-8",
        [".svg"] = "image/svg+xml",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".woff2"] = "font/woff2",
    });

    [HttpGet("~/m/{module}/{page?}"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Page(string module, string? page, CancellationToken cancellationToken)
    {
        if (!modules.Current.Running.TryGetValue(module, out var running))
            return NotFound();
        if (running.IsIsolated)
        {
            if (running.Runner.Registration.Find(ModuleCallKind.Page, page ?? "") is not { } entry)
                return NotFound();
            // The frame asks for the page. The right is checked again there.
            return entry.Right is null || ModulePermissionKeys.Of(running.Manifest, permissions).Contains(entry.Right)
                ? View(Folder + "ModulePage.cshtml", new ModulePageModel(running.Manifest, null, null, FrameOf(module, "page", page) + Request.QueryString))
                : Forbid();
        }
        try
        {
            var reply = await modules.RunAsync(module, Call(running.Manifest, ModuleCallKind.Page, page ?? "", Asked()), cancellationToken);
            return reply is null ? NotFound() : View(Folder + "ModulePage.cshtml", new ModulePageModel(running.Manifest, reply, null));
        }
        catch (ModuleAccessException)
        {
            return Forbid();
        }
        catch (Exception error) when (error is ModuleProblem or ModuleFailedException)
        {
            Response.StatusCode = error is ModuleProblem ? StatusCodes.Status400BadRequest : StatusCodes.Status502BadGateway;
            return View(Folder + "ModulePage.cshtml", new ModulePageModel(running.Manifest, null, ShownOf(error)));
        }
    }

    /// <summary>
    /// A page or a part of a module that nobody trusts, for a frame. The policy takes everything from it that the browser can take: it has no origin, so
    /// neither cookies nor the page around it; it reaches no server, this one included; and it loads only its own files and the styles of the application.
    /// </summary>
    [HttpGet("~/m/{module}/frame/{kind}/{**name}"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Frame(string module, string kind, string? name, CancellationToken cancellationToken)
    {
        if (kind is not ("page" or "part") || !modules.Current.Running.TryGetValue(module, out var running) || !running.IsIsolated)
            return NotFound();
        // In a window of its own it would look like a page of the application.
        if (Request.Headers["Sec-Fetch-Dest"].ToString() is not ("" or "iframe"))
            return kind == "page" ? LocalRedirect($"~/m/{module}/{name}{Request.QueryString}") : NotFound();
        ModulePageModel model;
        try
        {
            if (await modules.RunAsync(module, Call(running.Manifest, kind == "page" ? ModuleCallKind.Page : ModuleCallKind.Part, name ?? "", Asked()), cancellationToken) is not { } reply)
                return NotFound();
            model = new(running.Manifest, reply, null);
        }
        catch (Exception error) when (error is ModuleProblem or ModuleFailedException or ModuleAccessException)
        {
            // Browsers show the answer in the frame whatever its status is.
            Response.StatusCode = error switch { ModuleProblem => StatusCodes.Status400BadRequest, ModuleAccessException => StatusCodes.Status403Forbidden, _ => StatusCodes.Status502BadGateway };
            model = new(running.Manifest, null, error is ModuleAccessException ? AddOnTexts.NotAllowed.ToString(texts) : ShownOf(error));
        }
        // Without "self", which some browsers do not match in a page without an origin.
        var site = Request.Host.ToUriComponent() + Request.PathBase.ToUriComponent();
        var own = $"{site}/m/{module}/files/{running.Manifest.Version}/";
        HttpContext.SetContentSecurityPolicy($"sandbox allow-scripts allow-forms; default-src 'none'; script-src {site}/host/modules.js {site}/{ModuleKit.Folder} {own}; style-src {site}/_content/Lozema/ {site}/host/ {own} 'unsafe-inline'; "
            + $"font-src {site}/_content/Lozema/ {own}; img-src {site}/_content/Lozema/ {own} data:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'");
        Response.Headers["X-DNS-Prefetch-Control"] = "off";
        return View(Folder + "ModuleFrame.cshtml", model);
    }

    /// <summary>The filter for all requests of this kind has checked the token before.</summary>
    [HttpPost("~/m/{module}/{name}"), RequestSizeLimit(LargestRequest)]
    public async Task<IActionResult> Run(string module, string name, [FromBody] JsonElement body, CancellationToken cancellationToken)
    {
        if (!modules.Current.Running.TryGetValue(module, out var running))
            return NotFound();
        try
        {
            var reply = await modules.RunAsync(module, Call(running.Manifest, ModuleCallKind.Action, name, ModuleRequest.Empty with { Body = body }), cancellationToken);
            return reply is null ? NotFound() : new JsonResult(new { data = reply.Data }, ModuleJson.Options);
        }
        catch (ModuleAccessException)
        {
            return Answer(StatusCodes.Status403Forbidden, AddOnTexts.NotAllowed.ToString(texts), null);
        }
        catch (Exception error) when (error is ModuleProblem or ModuleFailedException)
        {
            return Answer(error is ModuleProblem ? StatusCodes.Status400BadRequest : StatusCodes.Status502BadGateway, ShownOf(error), (error as ModuleProblem)?.Field);
        }

        static JsonResult Answer(int status, string problem, string? field) => new(new { problem, field }, ModuleJson.Options) { StatusCode = status };
    }

    /// <summary>The parts of all modules at one place of a page, after the page itself was shown. A part that fails says so and leaves the others alone.</summary>
    [HttpGet("~/m/parts/{place}"), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Parts(string place, CancellationToken cancellationToken)
    {
        var asked = Asked();
        var drawn = await Task.WhenAll(ModuleParts.At(modules, permissions, place).Select(async part =>
        {
            if (part.IsIsolated)
                return new ModulePart(part.Module, null, FrameOf(part.Module.Id, "part", part.Name) + Request.QueryString);
            try
            {
                return new ModulePart(part.Module, await modules.RunAsync(part.Module.Id, Call(part.Module, ModuleCallKind.Part, part.Name, asked), cancellationToken));
            }
            catch (Exception error) when (error is ModuleProblem or ModuleFailedException or ModuleAccessException)
            {
                return new ModulePart(part.Module, null);
            }
        }));
        return PartialView(Folder + "ModuleParts.cshtml", drawn);
    }

    /// <summary>
    /// Scripts, styles and pictures of a module. They hold nothing secret, and the version in the address lets the browser keep them.
    /// </summary>
    [HttpGet("~/m/{module}/files/{version}/{**path}"), AllowAnonymous]
    public IActionResult Asset(string module, string version, string path)
    {
        if (!modules.Current.Running.TryGetValue(module, out var running) || running.Manifest.Version.ToString() != version)
            return NotFound();
        if (FromKit(path) is { } shared)
            return shared;
        if (!running.Package.Files.TryGetValue("web/" + path, out var content) || !Types.TryGetContentType(path, out var type))
            return NotFound();
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        // A closed frame has no origin of its own, and gets scripts and fonts only this way.
        Response.Headers.AccessControlAllowOrigin = "*";
        // A picture can hold scripts. Opened by its own address, it would run them as the application.
        HttpContext.SetContentSecurityPolicy("default-src 'none'; style-src 'unsafe-inline'; sandbox");
        return File(content, type);
    }

    /// <summary>
    /// What stands in the folder <c>kit</c> beside the files of a module: the parts of the application that its scripts may use.
    /// The browser asks again each time, because a new version of the application has other files while that of the module stays.
    /// </summary>
    private IActionResult? FromKit(string path)
    {
        // It can stand beside a script in a folder of its own too.
        if (ModulePackage.KitName(path) is not { } name)
            return null;
        Response.Headers.CacheControl = "no-cache";
        Response.Headers.AccessControlAllowOrigin = "*";
        if (kit.StyleOf(name) is { } style)
            return LocalRedirect("~/" + style);
        return kit.ScriptOf(name, $"{Request.PathBase.ToUriComponent()}/") is { } script ? Content(script, Types.Mappings[".js"]) : NotFound();
    }

    private ModuleCall Call(ModuleManifest module, ModuleCallKind kind, string name, ModuleRequest request) => new(kind, name,
        new(int.Parse(User.GetIdentifier()!, CultureInfo.InvariantCulture), User.Identity!.Name!, CultureInfo.CurrentUICulture.TwoLetterISOLanguageName, ModulePermissionKeys.Of(module, permissions)),
        CompanyRow.FirstId, request);

    private ModuleRequest Asked() => Request.QueryString.Value is { Length: > LongestQuery }
        ? throw new BadHttpRequestException("The address is too long.", StatusCodes.Status414UriTooLong)
        : ModuleRequest.Empty with { Query = Request.Query.ToDictionary(one => one.Key, one => one.Value.ToString()) };

    private static string FrameOf(string module, string kind, string? name) => $"~/m/{module}/frame/{kind}/{name}";

    private string ShownOf(Exception error) => error is ModuleProblem ? error.Message : AddOnTexts.Failed.ToString(texts);
}

public static class ModuleParts
{
    /// <summary>The parts at a place that this person may see. The right is checked again when one is drawn.</summary>
    public static IEnumerable<(ModuleManifest Module, string Name, bool IsIsolated)> At(ModuleRuntime modules, IPermissionService permissions, string place)
    {
        ArgumentNullException.ThrowIfNull(modules);
        return modules.Current.Running.Values.OrderBy(module => module.Manifest.Id, StringComparer.Ordinal).SelectMany(module => module.Runner.Registration.Parts
            .Where(part => part.Name.StartsWith(place + "/", StringComparison.Ordinal) && (part.Right is null || ModulePermissionKeys.Of(module.Manifest, permissions).Contains(part.Right)))
            .Select(part => (module.Manifest, part.Name, module.IsIsolated)));
    }
}
