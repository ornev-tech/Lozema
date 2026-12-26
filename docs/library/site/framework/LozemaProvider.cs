using System.Globalization;
using Lozema.AspNetCore;
using Lozema.AspNetCore.Culture;
using Microsoft.Extensions.Options;

namespace Shop;

/// <summary>What the first line of the page says, so that language and theme are right before any script runs. The provider reads them from there.</summary>
public sealed class PageLook(IOptions<LozemaThemeSettings> themes)
{
    public string Root
    {
        get
        {
            var culture = CultureInfo.CurrentUICulture;
            return $"""<html lang="{culture.Name}" dir="{LozemaCultures.Direction(culture)}" data-lz-theme="{themes.Value.DefaultTheme}">""";
        }
    }
}
