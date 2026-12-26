namespace Lozema.Modules;

/// <summary>
/// The releases of one publisher, as a signed file that any web server can deliver. A server takes a list only from a key that it trusts, and
/// never one that is older than the list it has, so nobody on the way can hide a repair by sending an old list again.
/// </summary>
/// <param name="Created">When the list was signed.</param>
public sealed record ReleaseList(DateTimeOffset Created, IReadOnlyList<Release> Releases)
{
    /// <summary>The usual name of the file.</summary>
    public const string FileName = "releases.json";
    /// <summary>The largest list that is read, in bytes.</summary>
    public const int LargestFile = 5_000_000;

    /// <summary>Signs the list.</summary>
    public byte[] ToArray(string privatePem)
    {
        if (Problems() is { Count: > 0 } problems)
            throw new ModulePackageException(problems);
        return SignedFile.Write(this, privatePem);
    }

    /// <summary>Reads a list that the holder of this key signed. Throws <see cref="ModulePackageException"/> for any other.</summary>
    public static ReleaseList Read(ReadOnlySpan<byte> file, string publicPem)
    {
        var list = SignedFile.Read<ReleaseList>(file, publicPem, "list of releases", LargestFile);
        return list.Problems() is { Count: > 0 } problems ? throw new ModulePackageException(problems) : list;
    }

    /// <summary>The newest version of something that a channel brings and that nobody withdrew. Null when there is none.</summary>
    public Release? Newest(string id, ReleaseChannel channel) => Releases.Where(one => one.Id == id && one.IsFor(channel) && one.Withdrawn is null).MaxBy(one => one.Version);

    private List<string> Problems()
    {
        var problems = (Releases ?? []).SelectMany(one => one.Problems()).ToList();
        problems.AddRange((Releases ?? []).GroupBy(one => (one.Id, one.Version)).Where(same => same.Count() > 1).Select(same => $"{same.Key.Id} {same.Key.Version} stands in the list twice."));
        if (Releases is null)
            problems.Add("The list has no releases.");
        return problems;
    }
}
