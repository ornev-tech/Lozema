namespace Lozema.Modules;

/// <summary>
/// A module. Its assembly holds exactly one public class that inherits from this one and has a constructor without arguments.
/// The module meets the application only through what this package offers, so it does not depend on how the application is built.
/// </summary>
public abstract class LozemaModule
{
    /// <summary>
    /// Names the pages, actions, parts and events of the module. Runs at each start, before anything else of the module, and must not do any work itself.
    /// </summary>
    public abstract void Configure(IModuleBuilder module);

    /// <summary>After the module was installed and its tables were made. When it fails, the installation is taken back.</summary>
    public virtual Task InstalledAsync(IModuleContext context, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>After a newer version took the place of an older one, with its tables already changed.</summary>
    public virtual Task UpdatedAsync(IModuleContext context, SemanticVersion previous, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>
    /// Whether the module can work, for example that it can read its tables. Runs after each change of the version, before anybody can use the module.
    /// When it throws, the change is taken back. It must not write anything.
    /// </summary>
    public virtual Task CheckAsync(IModuleContext context, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>After somebody switched the module on. It does not run at each start of the server.</summary>
    public virtual Task ActivatedAsync(IModuleContext context, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>Before the module is switched off. When it fails, the module is switched off all the same.</summary>
    public virtual Task DeactivatedAsync(IModuleContext context, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>Before the module is removed. When it fails, the module is removed all the same.</summary>
    public virtual Task RemovingAsync(IModuleContext context, CancellationToken cancellationToken) => Task.CompletedTask;
}
