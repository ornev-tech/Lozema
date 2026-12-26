using System.Text.RegularExpressions;
using Xunit;

namespace Lozema.AspNetCore.Tests;

public sealed partial class LozemaThemesTests
{
    [Fact]
    public void Server_and_browser_know_the_same_themes()
    {
        using var stream = typeof(LozemaThemesTests).Assembly.GetManifestResourceStream("themes.ts")!;
        using var reader = new StreamReader(stream);
        var text = reader.ReadToEnd();

        Assert.Equal(ThemeId().Matches(text).Select(m => m.Groups[1].Value), LozemaThemes.All);
        Assert.Contains($"defaultTheme: ThemeId = '{LozemaThemes.Default}'", text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("azure-dark", "azure-dark")]
    [InlineData(null, "azure-accessible")]
    [InlineData("", "azure-accessible")]
    [InlineData("AZURE-DARK", "azure-accessible")]
    [InlineData("\"><script>", "azure-accessible")]
    public void An_unknown_stored_theme_becomes_the_default(string? stored, string expected) =>
        Assert.Equal(expected, LozemaThemes.Resolve(stored));

    [GeneratedRegex(@"\{ id: '([\w-]+)'")]
    private static partial Regex ThemeId();
}
