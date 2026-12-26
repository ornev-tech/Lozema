using Xunit;

namespace Lozema.Modules.Tests;

public sealed class VersionTests
{
    [Fact]
    public void Versions_follow_the_order_of_semver_org()
    {
        string[] order = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0", "1.0.1", "1.2.0", "1.10.0", "2.0.0"];
        Assert.Equal(order, order.Reverse().Select(SemanticVersion.Parse).Order().Select(version => version.ToString()));
    }

    [Theory]
    [InlineData("1.2")]
    [InlineData("01.2.3")]
    [InlineData("1.2.3-01")]
    [InlineData("1.2.3-")]
    [InlineData("v1.2.3")]
    [InlineData(" 1.2.3")]
    [InlineData("1.2.99999999999")]
    [InlineData("")]
    public void Other_texts_are_no_versions(string text) => Assert.False(SemanticVersion.TryParse(text, out _));

    [Theory]
    [InlineData("^1.2.3", "1.2.3 1.9.0", "1.2.2 2.0.0 2.0.0-beta 1.3.0-beta")]
    [InlineData("^0.2.3", "0.2.3 0.2.9", "0.3.0 0.2.2")]
    [InlineData("~1.2.3", "1.2.3 1.2.9", "1.3.0")]
    [InlineData(">=1.0.0 <2.0.0", "1.0.0 1.99.0", "0.9.0 2.0.0")]
    [InlineData("1.2.3", "1.2.3", "1.2.4")]
    [InlineData("*", "0.0.1 9.0.0", "1.0.0-beta")]
    [InlineData("^1.0.0-beta.1", "1.0.0-beta.2 1.0.0 1.5.0", "1.0.0-alpha 1.5.0-beta")]
    public void A_range_holds_what_it_says(string range, string inside, string outside)
    {
        ArgumentNullException.ThrowIfNull(inside);
        ArgumentNullException.ThrowIfNull(outside);
        Assert.All(inside.Split(' '), version => Assert.True(VersionRange.Parse(range).Contains(SemanticVersion.Parse(version)), version));
        Assert.All(outside.Split(' '), version => Assert.False(VersionRange.Parse(range).Contains(SemanticVersion.Parse(version)), version));
    }

    [Theory]
    [InlineData("")]
    [InlineData("^")]
    [InlineData("latest")]
    [InlineData(">= 1")]
    public void Other_texts_are_no_ranges(string text) => Assert.False(VersionRange.TryParse(text, out _));
}
