using Xunit;

namespace Lozema.AspNetCore.Tests;

public class LozemaIconsTests
{
    private static string Html(string name) => LozemaIcons.Of(name).ToString()!;

    [Fact]
    public void The_library_is_there_beside_the_basic_icons()
    {
        Assert.True(LozemaIcons.Names.Count() >= 57 + 283);
        Assert.Contains("lz-flip", Html("truck"), StringComparison.Ordinal);
        Assert.DoesNotContain("lz-flip", Html("alarm"), StringComparison.Ordinal);
        Assert.False(LozemaIcons.Has("nothing"));
        Assert.Throws<KeyNotFoundException>(() => LozemaIcons.Of("nothing"));
    }

    [Fact]
    public void A_module_adds_its_own_icon_or_names_a_drawing()
    {
        LozemaIcons.Add("farm.gate", "M4 6v12M20 6v12M4 9h16M4 15h16", turns: true);
        Assert.True(LozemaIcons.Has("farm.gate"));
        Assert.Equal("""<svg class="lz-icon lz-flip" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6v12M20 6v12M4 9h16M4 15h16"/></svg>""", Html("farm.gate"));
        Assert.Contains("<path d=\"M4 12h16\"/>", Html("M4 12h16"), StringComparison.Ordinal);
        Assert.Throws<ArgumentException>(() => LozemaIcons.Add("menu", "M4 12h16"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("4 12h16")]
    [InlineData("M4 12h16\"/><script>")]
    [InlineData("M4 12h16\n")]
    [InlineData("M4 12&#34;")]
    public void Only_a_drawing_is_a_drawing(string path)
    {
        Assert.False(LozemaIcons.IsDrawing(path));
        Assert.Throws<ArgumentException>(() => LozemaIcons.Add("farm.wrong", path));
    }
}
