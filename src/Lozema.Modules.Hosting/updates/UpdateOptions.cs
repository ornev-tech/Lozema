namespace Lozema.Modules.Hosting;

/// <summary>
/// The section <c>Updates</c> of the settings. Without any address in it the server never asks another one, and everything works: packages are
/// brought by hand then.
/// </summary>
public sealed class UpdateOptions
{
    public const string Section = "Updates";

    /// <summary>Where the publishers of modules keep their lists of releases, by the name that they have in <see cref="ModuleOptions.TrustedPublishers"/>.</summary>
    public Dictionary<string, Uri> Publishers { get; } = [];

    /// <summary>
    /// The access token that a publisher gave this server, by the same name, for modules that not everybody may have. It is a secret, and goes only to the
    /// host of the list. The list of Lozema itself needs none.
    /// </summary>
    public Dictionary<string, string> Access { get; } = [];

    /// <summary>Where the list of releases of Lozema itself is.</summary>
    public Uri? CoreAddress { get; set; }
    /// <summary>The public key that the list of <see cref="CoreAddress"/> is signed with.</summary>
    public string CoreKey { get; set; } = "";
    /// <summary>Which releases of Lozema are shown.</summary>
    public ReleaseChannel CoreChannel { get; set; }

    /// <summary>How many copies of its tables each module keeps, one from before each change of its version.</summary>
    public int KeptCopies { get; set; } = 3;
}
