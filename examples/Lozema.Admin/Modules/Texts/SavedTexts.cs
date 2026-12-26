using Lozema.AspNetCore.Culture;
using Serenity.Localization;

namespace Lozema.Admin.Texts;

/// <summary>
/// Puts the saved texts over the ones that come with the application, and remembers those, so a saved text can be taken back.
/// The texts are in the memory of this server. Another server shows a change after it restarts.
/// </summary>
public sealed class SavedTexts(ILocalTextRegistry registry, ISqlConnections connections, IDynamicScriptManager scripts)
{
    private readonly Lock gate = new();
    private readonly Dictionary<(string Language, string Key), string?> shipped = [];

    private IDictionary<LanguageIdKeyPair, string?> All => ((IGetAllTexts)registry).GetAllTexts(false);

    /// <summary>Runs once at start, after the texts of the code and the files were read and the database is up to date.</summary>
    public void Load()
    {
        using var connection = connections.NewFor<SavedTextRow>();
        var rows = connection.List<SavedTextRow>(q => q.SelectTableFields());
        lock (gate)
        {
            // A text whose key is no longer in the code stays in the database and does nothing.
            foreach (var row in rows.Where(row => Exists(row.TextKey!)))
                Put(row.LanguageId!, row.TextKey!, row.Text);
        }
    }

    /// <summary>Reads one text again after its change was committed. The last to read sees what both of two people saved.</summary>
    public void Refresh(string key)
    {
        lock (gate)
        {
            using var connection = connections.NewFor<SavedTextRow>();
            var fields = SavedTextRow.Fields;
            var rows = connection.List<SavedTextRow>(q => q.SelectTableFields().Where(fields.TextKey == key));
            foreach (var culture in LozemaCultures.All)
                Put(culture.Name, key, rows.Find(row => row.LanguageId == culture.Name)?.Text);
        }
        scripts.Reset();
    }

    public IEnumerable<string> Keys() => All.Where(pair => pair.Value is not null).Select(pair => pair.Key.Key).Distinct();

    public bool Exists(string key) => LozemaCultures.All.Any(culture => Own(culture.Name, key) is not null);

    /// <summary>The text of a language itself, or null when a page would show the other language.</summary>
    public string? Own(string language, string key) => Find(registry, language, key);

    public bool IsSaved(string language, string key)
    {
        lock (gate)
            return shipped.ContainsKey((language, key));
    }

    /// <summary>The text that comes with the application, whether or not a saved one covers it.</summary>
    public string? Shipped(string language, string key)
    {
        lock (gate)
            return shipped.TryGetValue((language, key), out var text) ? text : Own(language, key);
    }

    internal static string? Find(ILocalTextRegistry registry, string language, string key) =>
        ((IGetAllTexts)registry).GetAllTexts(false).TryGetValue(Place(registry, language, key), out var text) ? text : null;

    /// <summary>The framework keeps the texts of its base language, English, under no language.</summary>
    private static LanguageIdKeyPair Place(ILocalTextRegistry registry, string language, string key) =>
        new(registry is IBaseLanguage { BaseLanguageID: { } id } && id == language ? LocalText.InvariantLanguageID : language, key);

    private void Put(string language, string key, string? text)
    {
        var place = Place(registry, language, key);
        if (text is not null)
        {
            shipped.TryAdd((language, key), All.TryGetValue(place, out var before) ? before : null);
            registry.Add(language, key, text);
        }
        else if (shipped.Remove((language, key), out var before))
        {
            if (before is null)
                All.Remove(place);
            else
                registry.Add(language, key, before);
        }
    }
}
