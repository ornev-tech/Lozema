using System.Globalization;

namespace Lozema.AspNetCore.Culture;

/// <summary>
/// The two languages, and how each writes numbers and dates. Everything is stated here and nothing is left to the country data of
/// the server: "ar-SA", for example, would silently change every date to the Hijri calendar.
/// </summary>
public static class LozemaCultures
{
    public const string Arabic = "ar";
    public const string English = "en";

    /// <summary>Shown when nobody chose a language. The language of the browser is not used.</summary>
    public const string Default = Arabic;

    public static IReadOnlyList<CultureInfo> All { get; } = [Create(Arabic), Create(English)];

    /// <summary>Returns the language when it is one of the two, otherwise null. The text may come from a cookie or a form.</summary>
    public static string? Known(string? language) => All.FirstOrDefault(c => c.Name == language)?.Name;

    public static string Direction(CultureInfo culture)
    {
        ArgumentNullException.ThrowIfNull(culture);
        return culture.TextInfo.IsRightToLeft ? "rtl" : "ltr";
    }

    private static CultureInfo Create(string name)
    {
        // The second argument leaves out settings that a person made on a Windows server.
        var culture = new CultureInfo(name, useUserOverride: false);
        var dates = culture.DateTimeFormat;
        dates.Calendar = new GregorianCalendar();
        dates.DateSeparator = "/";
        // Day first in both languages, and without the hidden direction marks that .NET puts between the parts in Arabic.
        dates.ShortDatePattern = "dd/MM/yyyy";
        dates.FirstDayOfWeek = DayOfWeek.Sunday;
        culture.NumberFormat.DigitSubstitution = DigitShapes.None;
        return CultureInfo.ReadOnly(culture);
    }
}
