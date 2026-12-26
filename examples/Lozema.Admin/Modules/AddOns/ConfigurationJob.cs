using Lozema.Admin.Host.Jobs;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.AddOns;

/// <summary>Asks the publishers that manage this installation for the values of the features of their modules. Often, because a feature can be switched off in an emergency.</summary>
public sealed class ConfigurationJob(ModuleConfigurations configurations, IOptions<ModuleOptions> options) : IJob
{
    public string Key => "module-configuration";
    public LocalText Name => AddOnTexts.ConfigurationJob;
    public LocalText About => AddOnTexts.ConfigurationJobAbout;
    public LocalText Result => AddOnTexts.ConfigurationJobResult;
    public TimeSpan Every => TimeSpan.FromMinutes(15);
    public bool IsOn => options.Value.Enabled && configurations.HasAddress;

    public Task<int> RunAsync(CancellationToken cancellationToken) => configurations.RefreshAsync(cancellationToken);
}
