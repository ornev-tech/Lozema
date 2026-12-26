using System.Collections.Concurrent;
using System.Collections.Frozen;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Html;

namespace Lozema.AspNetCore;

/// <summary>The icons of the design for Razor pages: <c>@LozemaIcons.Of("menu")</c>, and those of the library such as <c>@LozemaIcons.Of("truck")</c>.
/// An icon is decoration; the button or the text beside it carries the name.</summary>
public static partial class LozemaIcons
{
    private static readonly FrozenDictionary<string, HtmlString> all = Load();
    private static readonly ConcurrentDictionary<string, HtmlString> own = new(StringComparer.Ordinal);

    public static IEnumerable<string> Names => all.Keys.Concat(own.Keys);

    /// <summary>For a name that does not come from the own code.</summary>
    public static bool Has(string? name) => name is not null && (all.ContainsKey(name) || own.ContainsKey(name));

    /// <summary>The markup of an icon of <c>src/Lozema.Core/icons</c>, of one that was added, or of a drawing (<see cref="IsDrawing"/>). An unknown name is a mistake in the page and throws.</summary>
    public static IHtmlContent Of(string name) => all.TryGetValue(name, out var icon) || own.TryGetValue(name, out icon) ? icon : IsDrawing(name) ? Drawn(name, false) : throw new KeyNotFoundException($"There is no icon named \"{name}\".");

    /// <summary>Adds an own icon, drawn as one path on a grid of 24. The same name again replaces it. A name of Lozema is refused.</summary>
    /// <param name="name">Best with the name of the module in front, such as <c>farm.tractor</c>.</param>
    /// <param name="path">What stands in <c>d</c> of the path.</param>
    /// <param name="turns">It points along the line of reading, so it turns around in Arabic.</param>
    public static void Add(string name, string path, bool turns = false)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        if (all.ContainsKey(name)) throw new ArgumentException($"Lozema has an icon named \"{name}\" already.", nameof(name));
        if (!IsDrawing(path)) throw new ArgumentException("The path holds more than the commands and numbers of a drawing.", nameof(path));
        own[name] = Drawn(path, turns);
    }

    private static HtmlString Drawn(string path, bool turns) => new($"""<svg class="lz-icon{(turns ? " lz-flip" : "")}" viewBox="0 0 24 24" aria-hidden="true"><path d="{path}"/></svg>""");

    /// <summary>Whether a text from elsewhere is the path of a drawing and nothing else.</summary>
    public static bool IsDrawing(string? path) => path is { Length: <= 4000 } && Drawing().IsMatch(path);

    [GeneratedRegex(@"\A[Mm][ \d.,+\-MmLlHhVvCcSsQqTtAaZze]+\z", RegexOptions.ECMAScript)]
    private static partial Regex Drawing();

    /* "node build/build.mjs" writes the file from the icons of the design, so there is one list and not two. */
    private static FrozenDictionary<string, HtmlString> Load()
    {
        using var file = typeof(LozemaIcons).Assembly.GetManifestResourceStream("Lozema.icons.json")!;
        return JsonSerializer.Deserialize<Dictionary<string, string>>(file)!.ToFrozenDictionary(icon => icon.Key, icon => new HtmlString(icon.Value), StringComparer.Ordinal);
    }
}
