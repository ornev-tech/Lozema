using System.Text.RegularExpressions;
using Lozema.Admin.Settings;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Host;

public static partial class ShellLook
{
    /// <summary>A whole number in the digits that the person reads. English always shows Latin ones.</summary>
    public static string Number(int value, string? digits)
    {
        var latin = value.ToString("N0", CultureInfo.InvariantCulture);
        return digits == Appearance.ArabicDigits && CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar"
            ? string.Concat(latin.Select(one => char.IsAsciiDigit(one) ? (char)('\u0660' + (one - '0')) : one == ',' ? '\u066C' : one))
            : latin;
    }

    /// <summary>The theme as the script of the frame keeps it on the device: the id, and what takes its place.</summary>
    public static string ThemeChoice(Appearance look)
    {
        ArgumentNullException.ThrowIfNull(look);
        return look.Theme + (look.HighContrast ? ".contrast" : look.DarkWithDevice ? ".device" : "");
    }

    /// <summary>Two letters for a person without a picture, as <c>initials</c> of the design does it.</summary>
    public static string Initials(string? name) => string.Join(' ',
        Other().Replace(name ?? "", "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Take(2)
            .Select(word => System.Globalization.StringInfo.GetNextTextElement(word.Length > 3 && word.StartsWith("ال", StringComparison.Ordinal) ? word[2..] : word)));

    /// <summary>The same text in the language that the page is not in, so that the quick search finds a page in both.</summary>
    public static string? InOtherLanguage(ILocalTextRegistry registry, LocalText text)
    {
        ArgumentNullException.ThrowIfNull(registry);
        ArgumentNullException.ThrowIfNull(text);
        var other = System.Globalization.CultureInfo.CurrentUICulture.Name == LozemaCultures.Arabic ? LozemaCultures.English : LozemaCultures.Arabic;
        return registry.TryGet(other, text.Key, false);
    }

    [GeneratedRegex(@"[^\p{L}\p{N}\s]")]
    private static partial Regex Other();
}
