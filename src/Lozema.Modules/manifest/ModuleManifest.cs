using System.Text.Json;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>A text in both languages of Lozema. Arabic is the first one.</summary>
public sealed record ModuleText(string Ar, string En)
{
    /// <summary>The text for a language of a reader: English for <c>en</c>, and Arabic for everything else.</summary>
    public string In(string language) => language is "en" ? En : Ar;
}

/// <summary>A right that people can get. In the application its name is <c>Module:&lt;id&gt;:&lt;key&gt;</c>.</summary>
/// <param name="Key">Begins with a capital letter, such as <c>Edit</c>.</param>
/// <param name="Implies">Rights of the same module that come with it.</param>
public sealed record ModuleRight(string Key, ModuleText Name, IReadOnlyList<string>? Implies = null);

/// <summary>A line in the side menu.</summary>
/// <param name="Page">The page of the module that it opens. Empty for its first page.</param>
/// <param name="Icon">A name from the icons of Lozema, or the path of an own drawing on a grid of 24, such as <c>M4 12h16</c>.</param>
/// <param name="Right">The key of the right that a person needs to see it. Everyone sees it without one.</param>
public sealed record ModuleMenuLine(string Page, ModuleText Name, string Icon, string? Right = null);

/// <summary>What <c>module.json</c> says: everything the application must know before it runs a single line of the module.</summary>
public sealed partial record ModuleManifest
{
    /// <summary>The name of the file.</summary>
    public const string FileName = "module.json";
    /// <summary>The form of the file that this version writes and reads.</summary>
    public const int CurrentSchema = 1;
    private const int LongestId = 40;

    /// <summary>The form of this file. Always 1 so far.</summary>
    public required int Schema { get; init; }
    /// <summary>Publisher and name in small letters, such as <c>example.announcements</c>. It never changes.</summary>
    public required string Id { get; init; }
    /// <summary>The version of the module.</summary>
    public required SemanticVersion Version { get; init; }
    /// <summary>What people call it.</summary>
    public required ModuleText Name { get; init; }
    /// <summary>One or two sentences for whoever decides about installing it.</summary>
    public required ModuleText Description { get; init; }
    /// <summary>Who made it.</summary>
    public required string Publisher { get; init; }
    /// <summary>The short name of the license, such as <c>MIT</c>.</summary>
    public required string License { get; init; }
    /// <summary>Where to read more.</summary>
    public Uri? Homepage { get; init; }
    /// <summary>The versions of Lozema that it works with.</summary>
    public required VersionRange Core { get; init; }
    /// <summary>The other modules that it needs, each with the versions that fit.</summary>
    public IReadOnlyDictionary<string, VersionRange> Dependencies { get; init; } = new Dictionary<string, VersionRange>();
    /// <summary>The file in <c>lib/</c> that holds the module class.</summary>
    public required string Assembly { get; init; }
    /// <summary>The rights it brings for people.</summary>
    public IReadOnlyList<ModuleRight> Rights { get; init; } = [];
    /// <summary>Its lines in the side menu.</summary>
    public IReadOnlyList<ModuleMenuLine> Menu { get; init; } = [];
    /// <summary>What it needs beside its own tables, pages and settings.</summary>
    public ModuleAccess Access { get; init; } = ModuleAccess.None;
    /// <summary>What its publisher can switch without a new version. Most modules have none.</summary>
    public IReadOnlyList<ModuleFeature> Features { get; init; } = [];

    /// <summary>The name of a right in the application.</summary>
    public string RightName(string key) => RightName(Id, key);

    /// <summary>The name of a right in the application.</summary>
    public static string RightName(string moduleId, string key) => $"Module:{moduleId}:{key}";

    /// <summary>These rights with all that they imply. Keys that the module does not have are left out.</summary>
    public IReadOnlyList<string> RightsWith(IEnumerable<string> keys)
    {
        ArgumentNullException.ThrowIfNull(keys);
        var found = Rights.Where(right => keys.Contains(right.Key)).ToList();
        for (var i = 0; i < found.Count; i++)
            found.AddRange(Rights.Where(right => (found[i].Implies ?? []).Contains(right.Key) && !found.Contains(right)));
        return [.. found.Select(right => right.Key)];
    }

    /// <summary>Reads the file. Throws <see cref="ModulePackageException"/> with every problem it finds.</summary>
    public static ModuleManifest Read(ReadOnlySpan<byte> json)
    {
        ModuleManifest manifest;
        try
        {
            manifest = JsonSerializer.Deserialize<ModuleManifest>(json, ModuleJson.Strict) ?? throw new JsonException("The file is empty.");
        }
        catch (JsonException error)
        {
            throw new ModulePackageException([$"{FileName}: {error.Message}"], error);
        }
        var problems = manifest.Problems().Select(problem => $"{FileName}: {problem}").ToList();
        return problems.Count == 0 ? manifest : throw new ModulePackageException(problems);
    }

    /// <summary>What is wrong with it, in English for the developer. Empty when all is well.</summary>
    public IEnumerable<string> Problems()
    {
        if (Schema != CurrentSchema)
            yield return $"schema {Schema} is not known. This version reads {CurrentSchema}.";
        if (!IsId(Id))
            yield return $"id \"{Id}\" must be a publisher and a name in small letters, such as example.announcements, with at most {LongestId} letters.";
        foreach (var (field, text) in new[] { ("name", Name), ("description", Description) })
            if (string.IsNullOrWhiteSpace(text?.Ar) || string.IsNullOrWhiteSpace(text.En))
                yield return $"{field} needs a text in \"ar\" and in \"en\".";
        foreach (var (field, value) in new[] { ("publisher", Publisher), ("license", License) })
            if (string.IsNullOrWhiteSpace(value) || value.Length > 100)
                yield return $"{field} must have 1 to 100 letters.";
        if (Homepage is not null && Homepage is not { IsAbsoluteUri: true, Scheme: "https" })
            yield return "homepage must begin with https://.";
        if (string.IsNullOrEmpty(Assembly) || !FileInLib().IsMatch(Assembly))
            yield return $"assembly \"{Assembly}\" must be the name of a .dll in lib/.";
        foreach (var id in Dependencies.Keys)
            if (!IsId(id) || id == Id)
                yield return $"dependencies: \"{id}\" is not the id of another module.";

        var keys = Rights.Select(right => right.Key).ToList();
        if (keys.Distinct(StringComparer.OrdinalIgnoreCase).Count() != keys.Count)
            yield return "rights: a key stands there twice.";
        foreach (var right in Rights)
        {
            if (!RightKey().IsMatch(right.Key))
                yield return $"rights: \"{right.Key}\" must begin with a capital letter and hold letters and digits only.";
            if (string.IsNullOrWhiteSpace(right.Name?.Ar) || string.IsNullOrWhiteSpace(right.Name.En))
                yield return $"rights: {right.Key} needs a name in \"ar\" and in \"en\".";
            foreach (var other in (right.Implies ?? []).Where(other => !keys.Contains(other)))
                yield return $"rights: {right.Key} implies {other}, which does not exist.";
        }
        foreach (var line in Menu)
        {
            if (!IsPage(line.Page))
                yield return $"menu: \"{line.Page}\" is not the name of a page.";
            if (string.IsNullOrWhiteSpace(line.Name?.Ar) || string.IsNullOrWhiteSpace(line.Name.En))
                yield return $"menu: the line for \"{line.Page}\" needs a name in \"ar\" and in \"en\".";
            if (line.Right is not null && !keys.Contains(line.Right))
                yield return $"menu: the right {line.Right} does not exist.";
        }
        foreach (var problem in Access.Problems().Concat(ModuleFeature.Problems(Features)))
            yield return problem;
    }

    /// <summary>Whether a text can be the id of a module.</summary>
    public static bool IsId(string? id) => id is { Length: <= LongestId } && IdForm().IsMatch(id) && !id.StartsWith("core.", StringComparison.Ordinal);

    /// <summary>Whether a text can be the name of a page, an action or a part. The first page has an empty name.</summary>
    public static bool IsPage(string? name) => name is "" || (name is not null && IsName(name));

    /// <summary>Small letters, digits and single hyphens. <c>files</c> is taken: the files of the module stand below it.</summary>
    public static bool IsName(string name) => NameForm().IsMatch(name) && name != "files";

    // Without hyphens and underscores, so that the name of its place in the database belongs to one id only.
    [GeneratedRegex(@"\A[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+\z")]
    private static partial Regex IdForm();
    [GeneratedRegex(@"\A[A-Z][A-Za-z0-9]{0,39}\z")]
    private static partial Regex RightKey();
    [GeneratedRegex(@"\A[a-z0-9]+(-[a-z0-9]+)*\z")]
    private static partial Regex NameForm();
    [GeneratedRegex(@"\A[A-Za-z0-9_.-]+\.dll\z")]
    private static partial Regex FileInLib();
}
