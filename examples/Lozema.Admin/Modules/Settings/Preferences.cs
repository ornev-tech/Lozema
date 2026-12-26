using Lozema.Admin.Host.Identity;
using Lozema.AspNetCore;
using Microsoft.Extensions.Options;

namespace Lozema.Admin.Settings;

/// <summary>What a person chose. A value that is null is the default.</summary>
public sealed class PreferenceChoices
{
    public string? Theme { get; set; }
    /// <summary>The dark theme while the device is dark.</summary>
    public bool? DarkWithDevice { get; set; }
    /// <summary>Takes the place of the theme while it is on.</summary>
    public bool? HighContrast { get; set; }
    public string? GridDensity { get; set; }
    public string? RecordLayout { get; set; }
    public bool? MenuCollapsed { get; set; }
    /// <summary>Latin digits or Arabic ones, in Arabic. English always shows Latin digits.</summary>
    public string? Digits { get; set; }
}

/// <summary>What the page shows: the choice, or the default where there is none.</summary>
public sealed record Appearance(string Theme, bool DarkWithDevice, bool HighContrast, string GridDensity, string RecordLayout, bool MenuCollapsed, string Digits)
{
    public const string Compact = "compact";
    public const string Comfortable = "comfortable";
    public const string Tabbed = "tabbed";
    public const string Classic = "classic";
    public const string LatinDigits = "latn";
    public const string ArabicDigits = "arab";
    private const string ContrastTheme = "contrast";

    /// <summary>What a person without any choice sees. The theme comes from the setting <c>Appearance:DefaultTheme</c>.</summary>
    public static Appearance DefaultWith(string theme) => new(theme, false, false, Compact, Tabbed, false, LatinDigits);

    /// <summary>The value of data-lz-theme. The page itself turns to the dark theme when the device is dark.</summary>
    public string ShownTheme => HighContrast ? ContrastTheme : Theme;
    public bool FollowsDevice => DarkWithDevice && !HighContrast;

    /// <summary>A stored value that is no longer known counts as no choice.</summary>
    public Appearance With(PreferenceChoices? chosen) => chosen is null ? this : new(
        LozemaThemes.Resolve(chosen.Theme, Theme),
        chosen.DarkWithDevice ?? DarkWithDevice,
        chosen.HighContrast ?? HighContrast,
        chosen.GridDensity ?? GridDensity,
        chosen.RecordLayout ?? RecordLayout,
        chosen.MenuCollapsed ?? MenuCollapsed,
        chosen.Digits ?? Digits);
}

/// <summary>
/// Keeps the choices with the account, so they follow the person to another device. Only the choices that are sent are written, so
/// changing the theme never touches the density or the layout, also when two pages save at once.
/// </summary>
public sealed class Preferences(ISqlConnections connections, IOptions<LozemaThemeSettings> themes, IHttpContextAccessor http)
{
    public Appearance Defaults { get; } = Appearance.DefaultWith(themes.Value.DefaultTheme);

    /// <summary>What this person sees, or somebody who is not signed in.</summary>
    public Appearance ShownTo(System.Security.Claims.ClaimsPrincipal person) => Defaults.With(Find(person));

    public static readonly string[] Names = [nameof(PreferenceChoices.Theme), nameof(PreferenceChoices.DarkWithDevice), nameof(PreferenceChoices.HighContrast),
        nameof(PreferenceChoices.GridDensity), nameof(PreferenceChoices.RecordLayout), nameof(PreferenceChoices.MenuCollapsed), nameof(PreferenceChoices.Digits)];

    public PreferenceChoices? Find(System.Security.Claims.ClaimsPrincipal person)
    {
        if (IdOf(person) is not int userId)
            return null;
        if (RequestKnown.Of(http.HttpContext, person) is { } known)
            return known.Choices;
        using var connection = connections.NewByKey("Default");
        return connection.Query<PreferenceChoices>("""
            SELECT "Theme", "DarkWithDevice", "HighContrast", "GridDensity", "RecordLayout", "MenuCollapsed", "Digits" FROM "Preferences" WHERE "UserId" = @userId
            """, new { userId }).FirstOrDefault();
    }

    /// <summary>Writes what is not null in <paramref name="chosen"/>, and puts back the default of each name in <paramref name="reset"/>.</summary>
    public void Save(System.Security.Claims.ClaimsPrincipal person, PreferenceChoices? chosen, IReadOnlyCollection<string>? reset = null)
    {
        var userId = IdOf(person) ?? throw new ValidationError("NotLoggedIn", "Nobody is signed in.");
        chosen ??= new();
        reset ??= [];
        if (chosen.Theme is not null && !LozemaThemes.IsKnown(chosen.Theme))
            throw Unknown(nameof(chosen.Theme));
        if (chosen.GridDensity is not (null or Appearance.Compact or Appearance.Comfortable))
            throw Unknown(nameof(chosen.GridDensity));
        if (chosen.RecordLayout is not (null or Appearance.Tabbed or Appearance.Classic))
            throw Unknown(nameof(chosen.RecordLayout));
        if (chosen.Digits is not (null or Appearance.LatinDigits or Appearance.ArabicDigits))
            throw Unknown(nameof(chosen.Digits));
        if (reset.FirstOrDefault(name => !Names.Contains(name, StringComparer.Ordinal)) is not null)
            throw Unknown("Reset");

        var values = new Dictionary<string, object?>
        {
            [nameof(chosen.Theme)] = chosen.Theme,
            [nameof(chosen.DarkWithDevice)] = chosen.DarkWithDevice,
            [nameof(chosen.HighContrast)] = chosen.HighContrast,
            [nameof(chosen.GridDensity)] = chosen.GridDensity,
            [nameof(chosen.RecordLayout)] = chosen.RecordLayout,
            [nameof(chosen.MenuCollapsed)] = chosen.MenuCollapsed,
            [nameof(chosen.Digits)] = chosen.Digits,
        };
        // The names are those of this class and never come from the request.
        var written = Names.Where(name => values[name] is not null || reset.Contains(name)).ToList();
        if (written.Count == 0)
            return;
        using var connection = connections.NewByKey("Default");
        connection.Execute($"""
            INSERT INTO "Preferences" ("UserId", {string.Join(", ", written.Select(name => $"\"{name}\""))})
            VALUES (@userId, {string.Join(", ", written.Select(name => values[name] is null ? "NULL" : "@" + name))})
            ON CONFLICT ("UserId") DO UPDATE SET {string.Join(", ", written.Select(name => $"\"{name}\" = excluded.\"{name}\""))}
            """, new { userId, chosen.Theme, chosen.DarkWithDevice, chosen.HighContrast, chosen.GridDensity, chosen.RecordLayout, chosen.MenuCollapsed, chosen.Digits });
        RequestKnown.Forget(http.HttpContext);
    }

    private static int? IdOf(System.Security.Claims.ClaimsPrincipal person) => int.TryParse(person.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id : null;

    private static ValidationError Unknown(string field) => new("InvalidChoice", field, "The choice is unknown.");
}
