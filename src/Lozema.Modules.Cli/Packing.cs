using System.Diagnostics;
using System.Runtime.Loader;

namespace Lozema.Modules.Cli;

internal static class Packing
{
    public static void Pack(Arguments given)
    {
        var folder = Path.GetFullPath(given.Named);
        folder = File.Exists(Path.Combine(folder, ModuleManifest.FileName)) ? folder : Path.Combine(folder, "src");
        if (!File.Exists(Path.Combine(folder, ModuleManifest.FileName)))
            throw new CommandException($"There is no {ModuleManifest.FileName} in {given.Named} or in its src/.");
        // Before the build, because a mistake here is found much faster.
        ModuleManifest.Read(File.ReadAllBytes(Path.Combine(folder, ModuleManifest.FileName)));

        var built = Directory.CreateTempSubdirectory("lozema-module-");
        try
        {
            Build(folder, built.FullName);
            if (built.GetDirectories().FirstOrDefault() is { } other)
                throw new CommandException($"The build made a folder {other.Name}/. A module can hold assemblies of .NET only: no native files, and texts belong into texts/.");
            var package = ModulePackage.Create(ModuleFolder.Read(folder, built.GetFiles().Where(file => file.Extension is ".dll" or ".pdb").Select(file => file.FullName)),
                given["key"] is { } key ? Signing.KeyIn(key, isPrivate: true) : null);
            EnsureStarts(package);
            var path = Path.Combine(given.Out, package.FileName);
            File.WriteAllBytes(path, package.ToArray());
            Describe(package);
            Console.WriteLine(path);
        }
        finally
        {
            built.Delete(recursive: true);
        }
    }

    public static void Check(Arguments given)
    {
        var package = ModulePackage.Read(File.ReadAllBytes(given.Named));
        if (given["key"] is { } key && !package.IsSignedBy(Signing.KeyIn(key, isPrivate: false)))
            throw new CommandException(package.Signature is null ? "Nobody signed this package." : $"The signature is not from the holder of {key}, or the content was changed. It names the key {package.Signature.KeyId}.");
        EnsureStarts(package);
        Describe(package);
    }

    private static void Describe(ModulePackage package)
    {
        var module = package.Manifest;
        Console.WriteLine($"{module.Id} {module.Version}: {module.Name.En}, {module.Name.Ar}");
        Console.WriteLine($"  publisher   {module.Publisher}, {module.License}");
        Console.WriteLine($"  needs       Lozema {module.Core}{string.Concat(module.Dependencies.Select(one => $", {one.Key} {one.Value}"))}");
        Console.WriteLine($"  rights      {(module.Rights.Count == 0 ? "none" : string.Join(", ", module.Rights.Select(right => right.Key)))}");
        Console.WriteLine($"  migrations  {package.Migrations.Count}");
        Console.WriteLine($"  files       {package.Files.Count}, {package.Files.Values.Sum(file => (long)file.Length) / 1000} KB");
        Console.WriteLine($"  signature   {(package.Signature is null ? "none" : "key " + package.Signature.KeyId)}");
    }

    /// <summary>Loads the module and lets it name its pages, as the application does. This runs its code, so check only packages that you would run.</summary>
    private static void EnsureStarts(ModulePackage package)
    {
        var context = new AssemblyLoadContext(package.FileName, isCollectible: true);
        context.Resolving += (_, name) => package.Files.TryGetValue($"lib/{name.Name}.dll", out var file) ? context.LoadFromStream(new MemoryStream(file)) : null;
        try
        {
            _ = new ModuleApplication(ModuleApplication.Make(context.LoadFromStream(new MemoryStream(package.Files["lib/" + package.Manifest.Assembly]))), package.Manifest);
        }
        finally
        {
            context.Unload();
        }
    }

    private static void Build(string folder, string output)
    {
        using var build = Process.Start(new ProcessStartInfo("dotnet", ["publish", folder, "-c", "Release", "-o", output, "--nologo", "-v", "quiet"]) { UseShellExecute = false })!;
        build.WaitForExit();
        if (build.ExitCode != 0)
            throw new CommandException("The module does not build.");
    }
}
