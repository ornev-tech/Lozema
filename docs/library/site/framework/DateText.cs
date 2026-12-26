using System.Globalization;
using Lozema.AspNetCore.Culture;

namespace Shop;

public static class InvoiceText
{
    /// <summary>For a mail or a PDF, where no component writes the date. The day stands first in both languages, and the calendar is the Gregorian one.</summary>
    public static string Due(DateTime day, string language)
    {
        var culture = LozemaCultures.All.Single(known => known.Name == language);
        return day.ToString("d", culture);
    }
}
