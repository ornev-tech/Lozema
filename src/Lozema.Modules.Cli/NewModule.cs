using System.Reflection;
using System.Security;
using System.Text.Json;

namespace Lozema.Modules.Cli;

/// <summary>Writes the files of a new module. They stand in the folder <c>template</c> of this project, and a test builds and installs them.</summary>
internal static class NewModule
{
    private const string Template = "template/";

    public static void Make(Arguments given)
    {
        var id = given.Named;
        if (!ModuleManifest.IsId(id))
            throw new CommandException($"\"{id}\" cannot be the id of a module. It needs a publisher and a name in small letters, such as acme.tasks, with at most 40 letters.");
        if (Path.Exists(id))
            throw new CommandException($"There is already something with the name {id} here.");
        var parts = id.Split('.');
        var space = string.Join('.', parts.Select(Capital));
        var own = Capital(parts[^1]);
        var version = Assembly.GetExecutingAssembly().GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion.Split('+')[0];
        var core = SemanticVersion.Parse(version);
        var texts = new Dictionary<string, string>
        {
            ["__ID__"] = id,
            ["__SPACE__"] = space,
            ["__NAME__"] = own,
            ["__NAME_AR__"] = Json(given["name-ar"] ?? own),
            ["__NAME_EN__"] = Json(given["name-en"] ?? own),
            ["__PUBLISHER__"] = Json(given["publisher"] ?? Capital(parts[0])),
            ["__SDK__"] = version,
            // Until 1.0.0 every minor version may change something.
            ["__CORE__"] = $">={version} <{(core.Major > 0 ? $"{core.Major + 1}.0.0" : $"0.{core.Minor + 1}.0")}",
            ["__PACKAGES__"] = given["packages"] is { } folder ? $"\n    <add key=\"lozema\" value=\"{SecurityElement.Escape(Path.GetFullPath(folder))}\" />" : "",
        };

        var assembly = Assembly.GetExecutingAssembly();
        foreach (var name in assembly.GetManifestResourceNames().Where(name => name.StartsWith(Template, StringComparison.Ordinal)))
        {
            using var reader = new StreamReader(assembly.GetManifestResourceStream(name)!);
            var file = name[Template.Length..].Replace('\\', '/');
            // Under its real name it would hide files of this repository from git.
            var path = Path.Combine(id, file is "gitignore" ? ".gitignore" : Filled(file));
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.WriteAllText(path, Filled(reader.ReadToEnd()));
        }
        Console.WriteLine($"""
            {id}/ is ready.
              src/     the module: module.json, the class, texts, migrations and files for the browser
              tests/   its tests; they need the variable LOZEMA_TEST_DATABASE
            Next: dotnet run --project {id}/tests, then lozema-module pack {id}
            """);

        string Filled(string text) => texts.Aggregate(text, (now, one) => now.Replace(one.Key, one.Value, StringComparison.Ordinal));
    }

    private static string Capital(string word) => char.ToUpperInvariant(word[0]) + word[1..];

    /// <summary>For a place between quotes in a JSON file.</summary>
    private static string Json(string text) => JsonSerializer.Serialize(text, ModuleJson.Options)[1..^1];
}
