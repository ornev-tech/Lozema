namespace Lozema.Modules.Hosting;

/// <summary>
/// The section <c>Management</c> of the settings. A publisher that stands here may set the features of its own modules in this installation. Without the
/// section nobody can, and every feature has the default of its manifest.
/// </summary>
public sealed class ManagementOptions
{
    public const string Section = "Management";

    /// <summary>By the name that the publisher has in <see cref="ModuleOptions.TrustedPublishers"/> or <see cref="ModuleOptions.IsolatedPublishers"/>.</summary>
    public Dictionary<string, ManagingPublisher> Publishers { get; } = [];
}

public sealed class ManagingPublisher
{
    /// <summary>The name that the publisher gave this installation. A request tells it, and <see cref="Access"/> if there is one, and nothing else.</summary>
    public string Installation { get; set; } = "";
    /// <summary>The public key that configurations are signed with. Better not the key of the packages, which should be used rarely.</summary>
    public string Key { get; set; } = "";
    /// <summary>Where the configuration is. <c>{installation}</c> in it is replaced. Without an address somebody brings the file by hand.</summary>
    public string Address { get; set; } = "";
    /// <summary>The access token that the publisher gave this server, if it asks for one. It is a secret, and goes only to <see cref="Address"/>.</summary>
    public string Access { get; set; } = "";
}
