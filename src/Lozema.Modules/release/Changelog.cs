using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>
/// Reads <c>CHANGELOG.md</c> (English) and <c>CHANGELOG.ar.md</c>: one heading of the second level for each version, such as
/// <c>## 1.2.0 (2026-12-23)</c>, and under it what changed.
/// </summary>
public static partial class Changelog
{
    /// <summary>The English file of a package.</summary>
    public const string English = "CHANGELOG.md";
    /// <summary>The Arabic file of a package.</summary>
    public const string Arabic = "CHANGELOG.ar.md";

    /// <summary>What a package says about its changes after a version and up to another one, the newest first. Null when it says nothing.</summary>
    /// <param name="after">The installed version, or null for everything.</param>
    public static ModuleText? Of(IReadOnlyDictionary<string, byte[]> files, SemanticVersion? after, SemanticVersion upTo)
    {
        ArgumentNullException.ThrowIfNull(files);
        var (ar, en) = (Said(Arabic), Said(English));
        return ar is null && en is null ? null : new(ar ?? en!, en ?? ar!);

        string? Said(string file) => files.TryGetValue(file, out var content) ? Between(System.Text.Encoding.UTF8.GetString(content), after, upTo) : null;
    }

    private static string? Between(string text, SemanticVersion? after, SemanticVersion upTo)
    {
        var said = new List<string>();
        var headings = Heading().Matches(text);
        for (var i = 0; i < headings.Count; i++)
            if (SemanticVersion.TryParse(headings[i].Groups[1].Value, out var version) && version.CompareTo(upTo) <= 0 && version.CompareTo(after) > 0)
            {
                var from = headings[i].Index;
                said.Add(text[from..(i + 1 < headings.Count ? headings[i + 1].Index : text.Length)].Trim());
            }
        return said.Count == 0 ? null : string.Join("\n\n", said);
    }

    [GeneratedRegex(@"^##[ \t]+\[?v?([0-9][^\s\]]*)\]?.*$", RegexOptions.Multiline)]
    private static partial Regex Heading();
}
