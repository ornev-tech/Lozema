using System.Text;
using Xunit;

namespace Lozema.Modules.Tests;

public sealed class ReleaseTests
{
    private static readonly (string Private, string Public) Key = PublisherKey.Create();

    [Fact]
    public void A_list_comes_back_only_with_the_key_that_signed_it()
    {
        var list = new ReleaseList(DateTimeOffset.UtcNow, [One("1.0.0") with { Notes = new("جديد", "New") }]);
        var file = list.ToArray(Key.Private);
        var read = ReleaseList.Read(file, Key.Public);
        Assert.Equal((list.Created, "New"), (read.Created, Assert.Single(read.Releases).Notes!.En));
        Assert.Contains("not signed with the key", Assert.Throws<ModulePackageException>(() => ReleaseList.Read(file, PublisherKey.Create().Public)).Message, StringComparison.Ordinal);

        var changed = Encoding.UTF8.GetString(file);
        var start = changed.IndexOf("\"content\":\"", StringComparison.OrdinalIgnoreCase) + 20;
        var other = changed[..start] + (changed[start] == 'A' ? 'B' : 'A') + changed[(start + 1)..];
        Assert.Throws<ModulePackageException>(() => ReleaseList.Read(Encoding.UTF8.GetBytes(other), Key.Public));
        Assert.Throws<ModulePackageException>(() => ReleaseList.Read("[]"u8, Key.Public));
    }

    [Theory]
    [InlineData(ReleaseChannel.Stable, "1.1.0")]
    [InlineData(ReleaseChannel.Beta, "1.2.0-beta.2")]
    [InlineData(ReleaseChannel.Development, "1.3.0-dev.1")]
    public void A_channel_brings_its_own_releases_and_the_more_finished_ones(ReleaseChannel channel, string expected)
    {
        var list = new ReleaseList(DateTimeOffset.UtcNow, [One("1.0.0"), One("1.1.0"), One("1.1.1") with { Withdrawn = new("خطأ", "A mistake") }, One("1.2.0-beta.2"), One("1.3.0-dev.1"), One("9.0.0") with { Id = "test.other" }]);
        Assert.Equal(expected, list.Newest("test.probe", channel)!.Version.ToString());
        Assert.Null(list.Newest("test.missing", channel));
    }

    [Fact]
    public void A_wrong_release_is_never_signed()
    {
        Refused("https://", One("1.0.0") with { File = new("http://example.com/a.lzmod") });
        Refused("SHA-256", One("1.0.0") with { Checksum = "x" });
        Refused("size", One("1.0.0") with { Size = 0 });
        Refused("cannot be stable", One("1.0.0-beta.1") with { Channel = ReleaseChannel.Stable });
        Refused("not the id", One("1.0.0") with { Id = "../x" });
        Refused("commit", One("1.0.0") with { Id = Release.CoreId });
        Refused("twice", One("1.0.0"), One("1.0.0"));
    }

    [Fact]
    public void Notes_are_those_between_two_versions()
    {
        var files = new Dictionary<string, byte[]>
        {
            [Changelog.English] = Encoding.UTF8.GetBytes("# Changes\n\n## 1.2.0 (2026-12-23)\n\n- Third\n\n## [1.1.0]\n\n- Second\n\n## 1.0.0\n\n- First\n"),
        };
        Assert.Equal("## [1.1.0]\n\n- Second", Said("1.0.0", "1.1.0"));
        Assert.Equal("## 1.2.0 (2026-12-23)\n\n- Third\n\n## [1.1.0]\n\n- Second", Said("1.0.0", "1.2.0"));
        Assert.Null(Said("1.2.0", "1.3.0"));
        Assert.EndsWith("- First", Said(null, "1.0.0"), StringComparison.Ordinal);

        // Without an Arabic file the English one is shown, and the other way round.
        string? Said(string? after, string upTo)
        {
            var text = Changelog.Of(files, after is null ? null : SemanticVersion.Parse(after), SemanticVersion.Parse(upTo));
            Assert.Equal(text?.En, text?.Ar);
            return text?.En;
        }
    }

    private static void Refused(string expected, params Release[] releases) =>
        Assert.Contains(Assert.Throws<ModulePackageException>(() => new ReleaseList(DateTimeOffset.UtcNow, releases).ToArray(Key.Private)).Problems, problem => problem.Contains(expected, StringComparison.Ordinal));

    private static Release One(string version) => new()
    {
        Id = "test.probe",
        Version = SemanticVersion.Parse(version),
        Channel = Release.ChannelOf(SemanticVersion.Parse(version)),
        Date = new(2026, 12, 23),
        File = new("probe.lzmod", UriKind.Relative),
        Checksum = new('a', 64),
        Size = 1,
    };
}
