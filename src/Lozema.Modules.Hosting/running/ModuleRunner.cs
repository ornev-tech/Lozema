namespace Lozema.Modules.Hosting;

/// <summary>A module that is loaded and answers calls.</summary>
public interface IModuleRunner : IAsyncDisposable
{
    ModuleRegistration Registration { get; }
    Task<ModuleReply> RunAsync(ModuleCall call, CancellationToken cancellationToken);
}

/// <summary>
/// Runs a module inside the application, for publishers that the server trusts. The module has the rights of the application, and nothing here limits it. It has its own copy of
/// the packages it brings, so two modules can use different versions of one, and its code leaves the memory after it was stopped.
/// </summary>
public sealed class TrustedRunner : IModuleRunner
{
    private readonly ModuleManifest manifest;
    private readonly ModuleServices services;
    private readonly ModuleTexts texts;
    private readonly ModuleAssemblies assemblies;
    private readonly ModuleApplication application;

    public TrustedRunner(ModulePackage package, ModuleServices services)
    {
        ArgumentNullException.ThrowIfNull(package);
        (manifest, texts, this.services) = (package.Manifest, package.Texts, services);
        assemblies = new(package);
        try
        {
            application = assemblies.Start();
        }
        catch
        {
            assemblies.Unload();
            throw;
        }
    }

    public ModuleRegistration Registration => application.Registration;

    public Task<ModuleReply> RunAsync(ModuleCall call, CancellationToken cancellationToken) => application.RunAsync(call, services.ContextFor(manifest, texts, call, false), cancellationToken);

    public ValueTask DisposeAsync()
    {
        assemblies.Unload();
        return ValueTask.CompletedTask;
    }
}
