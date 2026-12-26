using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>
/// A module in one file, <c>&lt;id&gt;-&lt;version&gt;.lzmod</c>. It is a ZIP with <c>module.json</c>, <c>lib/</c>, <c>web/</c>, <c>texts/</c>,
/// <c>migrations/</c>, and <c>files.json</c> with the SHA-256 of each. The signature covers <c>files.json</c>, so it covers every file.
/// </summary>
public sealed partial class ModulePackage
{
    /// <summary>The ending of the file.</summary>
    public const string Extension = ".lzmod";
    /// <summary>The largest file that is read, in bytes.</summary>
    public const int LargestFile = 30_000_000;
    /// <summary>The largest size of everything in it together.</summary>
    public const int LargestContent = 120_000_000;
    private const int MostFiles = 2000;
    private const string List = "files.json";
    private const string SignatureFile = "signature.json";
    /// <summary>The application gives this one, so a copy in the package would never be used.</summary>
    private const string OwnAssembly = "lib/Lozema.Modules.dll";

    /// <summary>The folder in <c>web/</c> from which scripts take what the application gives them. Nothing of it is in a package.</summary>
    private const string Kit = "kit/";

    private readonly byte[] list;

    private ModulePackage(IReadOnlyDictionary<string, byte[]> files, byte[] list, ModuleSignature? signature)
    {
        var problems = new List<string>();
        (Files, this.list, Signature) = (files, list, signature);
        if (!files.TryGetValue(ModuleManifest.FileName, out var manifest))
            throw new ModulePackageException($"{ModuleManifest.FileName} is missing.");
        Manifest = ModuleManifest.Read(manifest);
        Checksum = Convert.ToHexStringLower(SHA256.HashData(list));
        if (!files.ContainsKey("lib/" + Manifest.Assembly))
            problems.Add($"lib/{Manifest.Assembly} is missing.");
        if (files.Keys.Contains(OwnAssembly, StringComparer.OrdinalIgnoreCase))
            problems.Add($"{OwnAssembly} must not be in the package. The application has it.");
        foreach (var path in files.Keys.Where(path => !Allowed().IsMatch(path)))
            problems.Add($"{path}: this name or folder is not allowed.");
        foreach (var path in files.Keys.Where(path => path.StartsWith("web/", StringComparison.OrdinalIgnoreCase) && KitName(path["web/".Length..]) is not null))
            problems.Add($"{path}: a folder {Kit} in web/ belongs to the application, which gives the components from there. Choose another name.");
        Migrations = ModuleMigration.From(files, problems);
        Texts = ModuleTexts.From(files, problems);
        if (problems.Count > 0)
            throw new ModulePackageException(problems);
    }

    /// <summary>What the module says about itself.</summary>
    public ModuleManifest Manifest { get; }
    /// <summary>Every file, by its path with forward slashes.</summary>
    public IReadOnlyDictionary<string, byte[]> Files { get; }
    /// <summary>In the order of their numbers.</summary>
    public IReadOnlyList<ModuleMigration> Migrations { get; }
    /// <summary>The texts of the module in both languages.</summary>
    public ModuleTexts Texts { get; }
    /// <summary>One value for the whole content. Two packages with the same one are the same.</summary>
    public string Checksum { get; }
    /// <summary>Null when nobody signed it.</summary>
    public ModuleSignature? Signature { get; }
    /// <summary>The name of the file.</summary>
    public string FileName => $"{Manifest.Id}-{Manifest.Version}{Extension}";

    /// <summary>
    /// Whether the holder of this key signed exactly this content. Says nothing about whether the module is harmless.
    /// </summary>
    public bool IsSignedBy(string publicPem) => Signature is not null && PublisherKey.Verify(list, Signature, publicPem);

    /// <summary>
    /// A name for whoever signed exactly this content, made from the key that the package brings itself. Two packages with the same name have the same signer.
    /// It says nothing about who that is. Null without such a key.
    /// </summary>
    public string? Signer() => Signature?.SignerOf(list);

    /// <summary>
    /// The name behind the folder <c>kit</c> of a path in <c>web/</c>: <c>@lozema/react.js</c> for <c>kit/@lozema/react.js</c> and for
    /// <c>pages/kit/@lozema/react.js</c>. Null for a file of the module itself.
    /// </summary>
    public static string? KitName(string path)
    {
        ArgumentNullException.ThrowIfNull(path);
        if (path.StartsWith(Kit, StringComparison.OrdinalIgnoreCase))
            return path[Kit.Length..];
        var place = path.IndexOf('/' + Kit, StringComparison.OrdinalIgnoreCase);
        return place < 0 ? null : path[(place + 1 + Kit.Length)..];
    }

    /// <summary>Makes a package of files. Throws <see cref="ModulePackageException"/> when something is missing or wrong.</summary>
    public static ModulePackage Create(IReadOnlyDictionary<string, byte[]> files, string? privatePem = null)
    {
        var list = JsonSerializer.SerializeToUtf8Bytes(files.OrderBy(file => file.Key, StringComparer.Ordinal)
            .ToDictionary(file => file.Key, file => Convert.ToHexStringLower(SHA256.HashData(file.Value))), ModuleJson.Options);
        return new(files, list, privatePem is null ? null : PublisherKey.Sign(list, privatePem));
    }

    /// <summary>The package as a file. The same content always gives the same bytes, apart from the signature.</summary>
    public byte[] ToArray()
    {
        using var stream = new MemoryStream();
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(List, list);
            if (Signature is not null)
                Add(SignatureFile, JsonSerializer.SerializeToUtf8Bytes(Signature, ModuleJson.Options));
            foreach (var (path, content) in Files.OrderBy(file => file.Key, StringComparer.Ordinal))
                Add(path, content);

            void Add(string path, byte[] content)
            {
                var entry = zip.CreateEntry(path, CompressionLevel.SmallestSize);
                entry.LastWriteTime = new DateTimeOffset(2000, 1, 1, 0, 0, 0, TimeSpan.Zero);
                using var target = entry.Open();
                target.Write(content);
            }
        }
        return stream.ToArray();
    }

    /// <summary>
    /// Reads a package and compares every file with its checksum. Throws <see cref="ModulePackageException"/> for one that is damaged, too large
    /// or holds something that is not in its list. It does not say who signed it, see <see cref="IsSignedBy"/>.
    /// </summary>
    public static ModulePackage Read(byte[] content)
    {
        ArgumentNullException.ThrowIfNull(content);
        if (content.Length > LargestFile)
            throw new ModulePackageException($"The package is larger than {LargestFile / 1_000_000} MB.");
        try
        {
            using var zip = new ZipArchive(new MemoryStream(content, writable: false), ZipArchiveMode.Read);
            if (zip.Entries.Count > MostFiles)
                throw new ModulePackageException($"The package holds more than {MostFiles} files.");
            var files = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
            long left = LargestContent;
            foreach (var entry in zip.Entries)
            {
                // The size in the ZIP can lie, so the bytes are counted while they are read.
                using var source = entry.Open();
                using var target = new MemoryStream();
                var part = new byte[81920];
                for (int read; (read = source.Read(part)) > 0;)
                {
                    if ((left -= read) < 0)
                        throw new ModulePackageException($"The content of the package is larger than {LargestContent / 1_000_000} MB.");
                    target.Write(part, 0, read);
                }
                if (!files.TryAdd(entry.FullName, target.ToArray()))
                    throw new ModulePackageException($"{entry.FullName} stands in the package twice.");
            }
            if (!files.Remove(List, out var list))
                throw new ModulePackageException($"{List} is missing. Make the package with \"lozema-module pack\".");
            var signature = files.Remove(SignatureFile, out var signed) ? JsonSerializer.Deserialize<ModuleSignature>(signed, ModuleJson.Strict) : null;
            var expected = JsonSerializer.Deserialize<Dictionary<string, string>>(list, ModuleJson.Strict)!;
            if (expected.Count != files.Count || files.Any(file => !expected.TryGetValue(file.Key, out var hash) || hash != Convert.ToHexStringLower(SHA256.HashData(file.Value))))
                throw new ModulePackageException("The files of the package differ from its list. It is damaged or was changed.");
            return new(new Dictionary<string, byte[]>(files, StringComparer.Ordinal), list, signature);
        }
        catch (Exception error) when (error is InvalidDataException or JsonException or NotSupportedException)
        {
            throw new ModulePackageException("This is not a package of a module, or it is damaged.", error);
        }
    }

    [GeneratedRegex(@"\A(module\.json|README\.md|CHANGELOG(\.ar)?\.md|LICENSE(\.txt|\.md)?|THIRD-PARTY-NOTICES\.md|(lib|web|texts|migrations)(/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+)\z")]
    private static partial Regex Allowed();
}
