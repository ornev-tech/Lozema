using System.Collections;
using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Encodings.Web;

namespace Lozema.Modules;

/// <summary>
/// A piece of a page. Write it as an interpolated string: <c>Html title = $"&lt;h1&gt;{name}&lt;/h1&gt;";</c>. Every value in braces is encoded, so a name
/// that somebody typed can never become markup. Another <see cref="Html"/> in braces stays as it is, and so does each of a list of them.
/// </summary>
[InterpolatedStringHandler]
public sealed class Html
{
    // Arabic letters stay as they are.
    private static readonly HtmlEncoder Encoder = HtmlEncoder.Create(System.Text.Unicode.UnicodeRanges.All);
    private readonly StringBuilder text;

    /// <summary>Called by the compiler.</summary>
    public Html(int literalLength, int formattedCount) => text = new(literalLength + (formattedCount * 16));

    /// <summary>Nothing.</summary>
    public static Html Empty => new(0, 0);

    /// <summary>Takes an interpolated string where the compiler does not know that one is meant.</summary>
    public static Html Of(Html html) => html;

    /// <summary>Several pieces after each other.</summary>
    public static Html Join(IEnumerable<Html> parts)
    {
        ArgumentNullException.ThrowIfNull(parts);
        var all = Empty;
        foreach (var part in parts)
            all.text.Append(part.text);
        return all;
    }

    /// <summary>Called by the compiler for what stands outside the braces.</summary>
    public void AppendLiteral(string value) => text.Append(value);

    /// <summary>Called by the compiler for a value in braces.</summary>
    public void AppendFormatted<T>(T value) => AppendFormatted(value, null);

    /// <summary>Called by the compiler for a value in braces with a format. Numbers and dates are written with the digits 0 to 9.</summary>
    public void AppendFormatted<T>(T value, string? format)
    {
        switch (value)
        {
            case null:
                break;
            case Html html:
                text.Append(html.text);
                break;
            case string word:
                text.Append(Encoder.Encode(word));
                break;
            case IEnumerable list:
                foreach (var one in list)
                    AppendFormatted(one, format);
                break;
            case IFormattable number:
                text.Append(Encoder.Encode(number.ToString(format, CultureInfo.InvariantCulture)));
                break;
            default:
                text.Append(Encoder.Encode(value.ToString() ?? ""));
                break;
        }
    }

    /// <summary>The markup.</summary>
    public override string ToString() => text.ToString();
}
