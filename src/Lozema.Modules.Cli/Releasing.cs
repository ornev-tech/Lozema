using System.Globalization;
using System.Security.Cryptography;

namespace Lozema.Modules.Cli;

/// <summary>Keeps the signed list of releases that servers ask for. The list and the files belong into the same folder of any web server.</summary>
internal static class Releasing
{
    public static void Add(Arguments given)
    {
        var content = File.ReadAllBytes(given.Named);
        var release = given["version"] is null && given["commit"] is null ? OfModule(content) : OfCore(given, content);
        release = release with
        {
            Channel = given["channel"] is not { } channel ? Release.ChannelOf(release.Version)
                : Enum.TryParse<ReleaseChannel>(channel, ignoreCase: true, out var known) && !char.IsAsciiDigit(channel[0]) ? known : throw new CommandException($"\"{channel}\" is none of stable, beta and development."),
            File = new(Uri.EscapeDataString(Path.GetFileName(given.Named)), UriKind.Relative),
            Size = content.Length,
            Checksum = Convert.ToHexStringLower(SHA256.HashData(content)),
        };
        Change(given, releases =>
        {
            // What somebody installed already must never change under the same version.
            if (releases.FirstOrDefault(one => one.Id == release.Id && one.Version == release.Version) is { } same && same.Checksum != release.Checksum)
                throw new CommandException($"{release.Id} {release.Version} stands in the list with another content. Give the new one a new version.");
            return releases.Where(one => one.Id != release.Id || one.Version != release.Version).Append(release);
        });
        Console.WriteLine($"{release.Id} {release.Version}, {release.Channel.ToString().ToLowerInvariant()}");
        if (release.Notes is null)
            Console.WriteLine($"Nobody will read what changed. Write \"## {release.Version}\" into {Changelog.English} and {Changelog.Arabic}, and release it again.");
    }

    public static void Withdraw(Arguments given)
    {
        if (given.Named.Split('@') is not [var id, var text] || !SemanticVersion.TryParse(text, out var version))
            throw new CommandException("Write what to withdraw as example.announcements@1.2.0.");
        if (given["ar"] is not { Length: > 0 } ar || given["en"] is not { Length: > 0 } en)
            throw new CommandException("\"withdraw\" needs the reason in both languages: --ar and --en.");
        Change(given, releases => releases.Exists(one => one.Id == id && one.Version == version)
            ? releases.Select(one => one.Id == id && one.Version == version ? one with { Withdrawn = new(ar, en) } : one)
            : throw new CommandException($"{id} {version} does not stand in the list."));
        Console.WriteLine($"{id} {version} is withdrawn. Servers that have it say so.");
    }

    private static void Change(Arguments given, Func<List<Release>, IEnumerable<Release>> change)
    {
        var path = given["list"] ?? Path.Combine(given.Command == "release" ? Path.GetDirectoryName(Path.GetFullPath(given.Named))! : ".", ReleaseList.FileName);
        var key = Signing.KeyIn(given["key"] ?? throw new CommandException($"\"{given.Command}\" needs --key with the file of the private key."), isPrivate: true);
        var before = File.Exists(path) ? ReleaseList.Read(File.ReadAllBytes(path), PublisherKey.PublicOf(key)).Releases : [];
        var after = change([.. before]).OrderBy(one => one.Id, StringComparer.Ordinal).ThenByDescending(one => one.Version).ToList();
        var file = new ReleaseList(DateTimeOffset.UtcNow, after).ToArray(key);
        // Whole or not at all, because a server may read it at this moment.
        File.WriteAllBytes(path + ".new", file);
        File.Move(path + ".new", path, overwrite: true);
        Console.WriteLine($"{path}: {after.Count} releases");
    }

    private static Release OfModule(byte[] content)
    {
        var package = ModulePackage.Read(content);
        if (package.Signature is null)
            throw new CommandException("Nobody signed this package, so no server would take it. Sign it first.");
        var module = package.Manifest;
        return Empty(module.Id, module.Version) with { Core = module.Core, Dependencies = module.Dependencies, Notes = Changelog.Of(package.Files, null, module.Version) };
    }

    /// <summary>The application itself, for whoever publishes a build of it.</summary>
    private static Release OfCore(Arguments given, byte[] content)
    {
        if (!SemanticVersion.TryParse(given["version"], out var version) || given["commit"] is not { Length: 40 } commit || content is not [0x1f, 0x8b, ..])
            throw new CommandException("A release of Lozema itself is a .tar.gz with --version and --commit (all 40 signs).");
        var folder = given["changes"] ?? ".";
        var files = new[] { Changelog.English, Changelog.Arabic }.Where(name => File.Exists(Path.Combine(folder, name))).ToDictionary(name => name, name => File.ReadAllBytes(Path.Combine(folder, name)));
        return Empty(Release.CoreId, version) with { Commit = commit, Notes = Changelog.Of(files, null, version) };
    }

    private static Release Empty(string id, SemanticVersion version) => new()
    {
        Id = id, Version = version, Channel = ReleaseChannel.Stable, Date = DateOnly.Parse(DateTime.UtcNow.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), CultureInfo.InvariantCulture), File = new("-", UriKind.Relative), Checksum = "", Size = 0,
    };
}
