using Microsoft.Extensions.DependencyInjection;

namespace Lozema.AspNetCore;

/// <summary>
/// The six themes, by the id that is stored for a person and written to <c>data-lz-theme</c>.
/// The same list is in <c>src/Lozema.Core/themes/themes.ts</c>; a test compares the two.
/// </summary>
public static class LozemaThemes
{
    /// <summary>Haly Blue, the default of the design. An application may state another one in <see cref="LozemaThemeSettings"/>.</summary>
    public const string Default = "azure-accessible";

    public static IReadOnlyList<string> All { get; } =
        ["azure-accessible", "haly", "haly-red", "lozema-white", "azure-classic", "azure-dark"];

    public static bool IsKnown(string? theme) => theme is not null && All.Contains(theme, StringComparer.Ordinal);

    /// <summary>Returns the stored theme when it is known, otherwise the default. A stored value is never trusted as markup.</summary>
    public static string Resolve(string? stored, string defaultTheme = Default) => IsKnown(stored) ? stored! : defaultTheme;
}

/// <summary>The one setting that changes the default theme of an application: <c>Appearance:DefaultTheme</c>.</summary>
public sealed class LozemaThemeSettings
{
    public const string Section = "Appearance";

    /// <summary>Shown to everyone who has not chosen a theme. It is never stored for a person, so putting the old value back brings the old look back.</summary>
    public string DefaultTheme { get; set; } = LozemaThemes.Default;
}

public static class LozemaThemeServices
{
    /// <summary>Reads the default theme from the configuration. An unknown theme stops the start, because its pages would have no colors of their own.</summary>
    public static IServiceCollection AddLozemaThemes(this IServiceCollection services)
    {
        services.AddOptions<LozemaThemeSettings>().BindConfiguration(LozemaThemeSettings.Section)
            .Validate(settings => LozemaThemes.IsKnown(settings.DefaultTheme),
                $"{LozemaThemeSettings.Section}:{nameof(LozemaThemeSettings.DefaultTheme)} must be one of: {string.Join(", ", LozemaThemes.All)}.")
            .ValidateOnStart();
        return services;
    }
}
