namespace Lozema.Modules;

/// <summary>How finished a release is. Whoever follows one channel also gets the more finished ones.</summary>
public enum ReleaseChannel
{
    /// <summary>For everybody.</summary>
    Stable,
    /// <summary>Complete, and being tried before it becomes stable.</summary>
    Beta,
    /// <summary>Work in progress. Never for real data.</summary>
    Development,
}

/// <summary>One version of a module, or of Lozema itself, that somebody can get.</summary>
public sealed record Release
{
    /// <summary>What <see cref="Id"/> says for Lozema itself.</summary>
    public const string CoreId = "core";

    /// <summary>The id of the module, or <c>core</c>.</summary>
    public required string Id { get; init; }
    /// <summary>Its version.</summary>
    public required SemanticVersion Version { get; init; }
    /// <summary>How finished it is.</summary>
    public required ReleaseChannel Channel { get; init; }
    /// <summary>The day it came out.</summary>
    public required DateOnly Date { get; init; }
    /// <summary>Where its file is. A name without a host stands beside the list.</summary>
    public required Uri File { get; init; }
    /// <summary>The SHA-256 of the file.</summary>
    public required string Checksum { get; init; }
    /// <summary>The size of the file in bytes.</summary>
    public required long Size { get; init; }
    /// <summary>For a module: the versions of Lozema that it works with.</summary>
    public VersionRange Core { get; init; } = VersionRange.Any;
    /// <summary>The modules that it needs.</summary>
    public IReadOnlyDictionary<string, VersionRange> Dependencies { get; init; } = new Dictionary<string, VersionRange>();
    /// <summary>For Lozema itself: the full commit that the file was built from.</summary>
    public string? Commit { get; init; }
    /// <summary>What changed, for people.</summary>
    public ModuleText? Notes { get; init; }
    /// <summary>Why nobody should install it any more. Null for a good one.</summary>
    public ModuleText? Withdrawn { get; init; }

    /// <summary>Whether somebody who follows this channel gets it.</summary>
    public bool IsFor(ReleaseChannel followed) => Channel <= followed;

    /// <summary>The channel that a version names itself: <c>2.0.0-beta.1</c> and <c>-rc</c> are beta, any other prerelease is development.</summary>
    public static ReleaseChannel ChannelOf(SemanticVersion version)
    {
        ArgumentNullException.ThrowIfNull(version);
        return !version.IsPrerelease ? ReleaseChannel.Stable
            : version.Prerelease.StartsWith("beta", StringComparison.Ordinal) || version.Prerelease.StartsWith("rc", StringComparison.Ordinal) ? ReleaseChannel.Beta
            : ReleaseChannel.Development;
    }

    internal IEnumerable<string> Problems()
    {
        if (Id != CoreId && !ModuleManifest.IsId(Id))
            yield return $"\"{Id}\" is not the id of a module.";
        if (Checksum is not { Length: 64 } || !Checksum.All(char.IsAsciiHexDigitLower))
            yield return $"{Id} {Version}: the checksum is not a SHA-256 in small letters.";
        if (File.IsAbsoluteUri && File.Scheme != Uri.UriSchemeHttps)
            yield return $"{Id} {Version}: the address of the file must begin with https://.";
        if (Size is <= 0)
            yield return $"{Id} {Version}: the size is missing.";
        if (Id == CoreId && (Commit is not { Length: 40 } || !Commit.All(char.IsAsciiHexDigitLower)))
            yield return $"{Id} {Version}: the commit is missing.";
        if (Channel == ReleaseChannel.Stable && Version.IsPrerelease)
            yield return $"{Id} {Version}: a version before its release cannot be stable.";
    }
}
