using System.Text.Json;

namespace Lozema.Modules;

/// <summary>The texts in <c>texts/ar.json</c> and <c>texts/en.json</c>: one flat list of key and text in each, with the same keys.</summary>
public sealed class ModuleTexts
{
    private static readonly string[] Languages = ["ar", "en"];

    private readonly Dictionary<string, Dictionary<string, string>> languages;

    /// <summary>The texts of each language, by key.</summary>
    public ModuleTexts(IReadOnlyDictionary<string, string> arabic, IReadOnlyDictionary<string, string> english) =>
        languages = new() { ["ar"] = new(arabic), ["en"] = new(english) };

    /// <summary>The text of a key in the language of a reader, then in Arabic, and at last the key itself.</summary>
    public string Get(string language, string key) =>
        (languages.TryGetValue(language, out var texts) && texts.TryGetValue(key, out var text)) || languages["ar"].TryGetValue(key, out text) ? text : key;

    /// <summary>All texts of a language.</summary>
    public IReadOnlyDictionary<string, string> Of(string language) => languages[language];

    /// <summary>Reads both files, and says which texts miss a language.</summary>
    public static ModuleTexts From(IReadOnlyDictionary<string, byte[]> files, ICollection<string> problems)
    {
        ArgumentNullException.ThrowIfNull(files);
        ArgumentNullException.ThrowIfNull(problems);
        var read = Languages.ToDictionary(language => language, language => Read($"texts/{language}.json"));
        foreach (var (one, other) in new[] { ("ar", "en"), ("en", "ar") })
            foreach (var key in read[one].Keys.Except(read[other].Keys))
                problems.Add($"texts/{other}.json: \"{key}\" is missing.");
        return new(read["ar"], read["en"]);

        Dictionary<string, string> Read(string path)
        {
            try
            {
                return files.TryGetValue(path, out var json) ? JsonSerializer.Deserialize<Dictionary<string, string>>(json, ModuleJson.Strict) ?? [] : [];
            }
            catch (JsonException error)
            {
                problems.Add($"{path}: {error.Message}");
                return [];
            }
        }
    }
}
