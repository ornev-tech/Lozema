using System.Reflection;
using System.Runtime.Loader;

namespace Lozema.Modules;

/// <summary>
/// The programs of one package. They have their own copy of what the package brings, so two modules can use different versions of one library, and
/// they leave the memory after <see cref="AssemblyLoadContext.Unload"/>. The application uses it; a module never needs it.
/// </summary>
public sealed class ModuleAssemblies(ModulePackage package) : AssemblyLoadContext(package.FileName, isCollectible: true)
{
    /// <summary>Makes the module class of the package and asks it what it offers.</summary>
    public ModuleApplication Start() => new(ModuleApplication.Make(LoadOwn(package.Manifest.Assembly)), package.Manifest);

    private Assembly LoadOwn(string file) => LoadFromStream(new MemoryStream(package.Files["lib/" + file], writable: false),
        package.Files.TryGetValue("lib/" + Path.ChangeExtension(file, ".pdb"), out var symbols) ? new MemoryStream(symbols, writable: false) : null);

    /// <inheritdoc/>
    protected override Assembly? Load(AssemblyName assemblyName)
    {
        ArgumentNullException.ThrowIfNull(assemblyName);
        // Null means the copy of the application, which must be the same one for the types of the SDK.
        return assemblyName.Name is { } name && name != typeof(LozemaModule).Assembly.GetName().Name && package.Files.ContainsKey($"lib/{name}.dll") ? LoadOwn(name + ".dll") : null;
    }
}
