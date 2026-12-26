using System.Text.RegularExpressions;
using AngleSharp.Dom;
using AngleSharp.Html.Parser;
using Ganss.Xss;

namespace Lozema.Admin.Host.Services;

/// <summary>
/// SEC-09. Formatted text from people, cleaned before it is stored. It keeps what the editor writes, the list "allowedHtml" of
/// <c>src/Lozema.React/rich-text/allowed.ts</c>, and drops everything else. A test compares both lists.
/// </summary>
public static partial class RichText
{
    public static IReadOnlyDictionary<string, string[]> Allowed { get; } = new Dictionary<string, string[]>
    {
        ["p"] = ["dir"], ["br"] = [], ["h2"] = ["dir"], ["h3"] = ["dir"], ["strong"] = [], ["em"] = [], ["a"] = ["href", "rel", "target"],
        ["ul"] = ["dir"], ["ol"] = ["dir", "start", "type"], ["li"] = [], ["table"] = ["dir"], ["tbody"] = [], ["tr"] = [], ["th"] = ["colspan", "rowspan"], ["td"] = ["colspan", "rowspan"],
    };

    private static readonly HashSet<string> NoWords = new(["script", "style", "iframe", "object", "embed", "noscript", "template", "title", "textarea", "select", "svg", "math", "head", "xmp", "noembed", "noframes"], StringComparer.OrdinalIgnoreCase);

    private static readonly HtmlSanitizer Cleaner = Make();

    /// <summary>Null when nothing readable is left.</summary>
    public static string? Clean(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
            return null;
        var clean = Cleaner.Sanitize(html).Trim();
        return TextOf(clean) is null ? null : clean;
    }

    /// <summary>The words alone, for a search or a line of a list. Parts of the text do not run into each other.</summary>
    public static string? TextOf(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
            return null;
        var text = string.Join(' ', new HtmlParser().ParseDocument(html).Body!.Descendants<IText>().Select(part => part.Data));
        return Spaces().Replace(text, " ").Trim() is { Length: > 0 } words ? words : null;
    }

    private static HtmlSanitizer Make()
    {
        var cleaner = new HtmlSanitizer(new HtmlSanitizerOptions
        {
            AllowedTags = Allowed.Keys.ToHashSet(StringComparer.OrdinalIgnoreCase),
            AllowedAttributes = Allowed.Values.SelectMany(names => names).ToHashSet(StringComparer.OrdinalIgnoreCase),
            AllowedSchemes = new HashSet<string>(["http", "https", "mailto", "tel"], StringComparer.OrdinalIgnoreCase),
            UriAttributes = new HashSet<string>(["href"], StringComparer.OrdinalIgnoreCase),
        });
        // The words of a heading or a frame that is not allowed stay as words. What a browser would not show as words goes with its tag.
        cleaner.KeepChildNodes = true;
        cleaner.RemovingTag += (_, e) =>
        {
            if (NoWords.Contains(e.Tag.LocalName))
                e.Tag.TextContent = "";
        };
        cleaner.PostProcessNode += (_, e) =>
        {
            if (e.Node is not IElement element)
                return;
            var known = Allowed.GetValueOrDefault(element.LocalName) ?? [];
            foreach (var name in element.Attributes.Select(one => one.Name).Where(name => !known.Contains(name)).ToList())
                element.RemoveAttribute(name);
            if (element.LocalName == "a")
            {
                // As the editor writes them, whatever the request said.
                element.SetAttribute("rel", "noopener noreferrer nofollow");
                element.SetAttribute("target", "_blank");
            }
        };
        return cleaner;
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
