namespace Lozema.Admin.Settings;

/// <summary>
/// Whether this server may write to customers: only the live one, whatever is set up on its pages. Every other server, such as staging,
/// keeps what is meant for a customer as held. There is no setting that opens it, so nobody opens it by accident. .NET takes a server
/// without an environment for the live one, so somebody has to have named it.
/// </summary>
public sealed class CustomerReach(IHostEnvironment environment, IConfiguration configuration)
{
    public bool IsOpen { get; } = environment.IsProduction() && !string.IsNullOrWhiteSpace(configuration[HostDefaults.EnvironmentKey]);
}
