using System.Reflection;
using System.Text.Json;

namespace Lozema.Admin.Host;

/// <summary>
/// The files in texts/resources can also replace a text of a package, such as the line below a list. The framework reads the files
/// of all assemblies in an order that changes with the references of the project, so the own ones are read once more at the end.
/// </summary>
public static class OwnTexts
{
    private const string Folder = "Lozema.Admin.texts.resources.site.texts.";

    public static void Load(ILocalTextRegistry registry)
    {
        ArgumentNullException.ThrowIfNull(registry);
        var assembly = Assembly.GetExecutingAssembly();
        foreach (var file in assembly.GetManifestResourceNames().Where(name => name.StartsWith(Folder, StringComparison.Ordinal)))
        {
            using var texts = JsonDocument.Parse(assembly.GetManifestResourceStream(file)!);
            Add(texts.RootElement, "", Path.GetFileNameWithoutExtension(file[Folder.Length..]));
        }

        void Add(JsonElement part, string key, string language)
        {
            if (part.ValueKind == JsonValueKind.String)
                registry.Add(language, key, part.GetString());
            else
                foreach (var one in part.EnumerateObject())
                    Add(one.Value, key.Length == 0 ? one.Name : $"{key}.{one.Name}", language);
        }
    }
}
