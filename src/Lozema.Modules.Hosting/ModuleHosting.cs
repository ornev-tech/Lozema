using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Lozema.Modules.Hosting;

public static class ModuleHosting
{
    /// <summary>
    /// Adds modules to an application. <typeparamref name="THost"/> connects them with its audit log and its rights. Call
    /// <see cref="ModuleRuntime.RefreshAsync(CancellationToken)"/> before the server takes requests.
    /// </summary>
    public static IServiceCollection AddLozemaModules<THost>(this IServiceCollection services, IConfiguration configuration, Action<ModuleOptions> connect) where THost : class, IModuleHost
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.AddOptions<ModuleOptions>().Bind(configuration.GetSection(ModuleOptions.Section)).Configure(connect);
        services.AddOptions<UpdateOptions>().Bind(configuration.GetSection(UpdateOptions.Section));
        services.AddOptions<ManagementOptions>().Bind(configuration.GetSection(ManagementOptions.Section));
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<IModuleHost, THost>();
        services.AddSingleton<ModuleStore>();
        services.AddSingleton<ModuleRoles>();
        services.AddSingleton<ModuleNetwork>();
        services.AddSingleton<ModuleActivity>();
        services.AddSingleton<ModuleProcesses>();
        services.AddSingleton<ModuleServices>();
        services.AddSingleton<ModuleRuntime>();
        services.AddSingleton<ModuleManager>();
        services.AddSingleton<ReleaseSource>();
        services.AddSingleton<ModuleConfigurations>();
        services.AddSingleton<UpdateDesk>();
        services.AddHttpClient(ReleaseSource.ClientName, client => client.Timeout = TimeSpan.FromMinutes(5));
        services.AddSingleton<ModuleEventPump>();
        services.AddHostedService(provider => provider.GetRequiredService<ModuleEventPump>());
        return services;
    }
}
