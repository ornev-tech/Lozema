using System.Text.Json;
using Lozema.Modules;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.FileProviders;

namespace Lozema.Admin.AddOns;

/// <summary>
/// The React components and the data grid of the application, for the scripts of modules. A script imports them from the folder <c>kit</c> beside it,
/// as in <c>import { Button } from './kit/@lozema/react.js'</c>. The folder is not in the package: the application answers in its place.
/// So nobody brings a copy, and it works in a closed frame too, where the browser reads no other list of names. See docs/modules/react.md.
/// </summary>
public sealed class ModuleKit(IWebHostEnvironment environment)
{
    /// <summary>The place of the files below <c>wwwroot</c>. build/build.mjs makes them.</summary>
    public const string Folder = "host/kit/";
    private readonly Lazy<Listed> listed = new(() => Read(environment.WebRootFileProvider));

    private sealed record Entry(string File, bool HasDefault = false);
    private sealed record Listed(IReadOnlyDictionary<string, Entry> Files);

    /// <summary>The style sheet with this name, below <c>wwwroot</c>. Null when there is none.</summary>
    public string? StyleOf(string name) => Find(name, ".css") is { } entry ? Folder + entry.File : null;

    /// <summary>
    /// A script that hands on everything of the real one. The browser keeps one copy for each address, so with this one all modules on a page, and all
    /// their files, share one React. Null when there is no script with this name.
    /// </summary>
    /// <param name="name">Such as <c>@lozema/react.js</c>.</param>
    /// <param name="root">The address of <c>wwwroot</c>, with a slash at its end.</param>
    public string? ScriptOf(string name, string root) => Find(name, ".js") is { } entry
        ? $"export * from {Quoted(root + Folder + entry.File)};" + (entry.HasDefault ? $"export {{ default }} from {Quoted(root + Folder + entry.File)};" : "")
        : null;

    private Entry? Find(string name, string ending) => name.EndsWith(ending, StringComparison.Ordinal) ? listed.Value.Files.GetValueOrDefault(name) : null;

    private static string Quoted(string address) => JsonSerializer.Serialize(address);

    private static Listed Read(IFileProvider files)
    {
        var file = files.GetFileInfo(Folder + "kit.json");
        // Built without the scripts, as for the tests of the server alone.
        if (!file.Exists)
            return new(new Dictionary<string, Entry>());
        using var content = file.CreateReadStream();
        return JsonSerializer.Deserialize<Listed>(content, ModuleJson.Options)!;
    }
}
