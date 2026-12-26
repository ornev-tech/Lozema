namespace Lozema.Modules;

/// <summary>The folder in which a module is written: <c>module.json</c> with <c>texts/</c>, <c>migrations/</c> and <c>web/</c> beside it.</summary>
public static class ModuleFolder
{
    private static readonly string[] Folders = ["texts", "migrations", "web"];
    private static readonly string[] Documents = ["README.md", "CHANGELOG.md", "CHANGELOG.ar.md", "LICENSE", "LICENSE.txt", "LICENSE.md", "THIRD-PARTY-NOTICES.md"];

    /// <summary>
    /// The files of a package from such a folder and from the folder with the built assemblies. Documents may also stand one folder above.
    /// </summary>
    /// <param name="folder">Where <c>module.json</c> stands.</param>
    /// <param name="assemblies">The files for <c>lib/</c>. That of this SDK is left out, because the application has it.</param>
    public static Dictionary<string, byte[]> Read(string folder, IEnumerable<string> assemblies)
    {
        ArgumentNullException.ThrowIfNull(folder);
        ArgumentNullException.ThrowIfNull(assemblies);
        var files = new Dictionary<string, byte[]>();
        Add(ModuleManifest.FileName, Path.Combine(folder, ModuleManifest.FileName));
        foreach (var name in Documents)
            Add(name, new[] { folder, Path.GetDirectoryName(Path.GetFullPath(folder)) ?? folder }.Select(one => Path.Combine(one, name)).FirstOrDefault(File.Exists) ?? "");
        foreach (var part in Folders.Where(part => Directory.Exists(Path.Combine(folder, part))))
            foreach (var file in Directory.EnumerateFiles(Path.Combine(folder, part), "*", SearchOption.AllDirectories))
                Add(Path.GetRelativePath(folder, file).Replace('\\', '/'), file);
        foreach (var file in assemblies.Where(file => Path.GetFileNameWithoutExtension(file) != typeof(ModuleFolder).Assembly.GetName().Name))
            Add("lib/" + Path.GetFileName(file), file);
        return files;

        void Add(string path, string file)
        {
            if (File.Exists(file))
                files[path] = File.ReadAllBytes(file);
        }
    }

    /// <summary>The folder of the module around a place on the disk: the next one above with <c>module.json</c> in it or in its <c>src/</c>. Null when there is none.</summary>
    public static string? Find(string from)
    {
        for (var folder = new DirectoryInfo(from); folder is not null; folder = folder.Parent)
            foreach (var candidate in new[] { folder.FullName, Path.Combine(folder.FullName, "src") })
                if (File.Exists(Path.Combine(candidate, ModuleManifest.FileName)))
                    return candidate;
        return null;
    }
}
