namespace Lozema.Modules.Hosting;

/// <summary>The section <c>Modules</c> of the settings.</summary>
public sealed class ModuleOptions
{
    public const string Section = "Modules";

    /// <summary>With false no module runs. The core does not need any.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// The public keys of the publishers whose modules may be installed, by a name of your choice. A module runs with the rights of the
    /// application, so a key belongs here only when you trust its holder as much as the application itself.
    /// </summary>
    public Dictionary<string, string> TrustedPublishers { get; } = [];

    /// <summary>
    /// The public keys of publishers whose modules may be installed but not trusted: each one runs in a process of its own, which reaches nothing but its
    /// tables and what somebody agreed to.
    /// </summary>
    public Dictionary<string, string> IsolatedPublishers { get; } = [];

    /// <summary>Also takes modules from anybody whose key is not known here. They must be signed, and run in a process of their own like those above.</summary>
    public bool AllowUnknownPublishers { get; set; }

    /// <summary>The limits of modules in a process of their own.</summary>
    public IsolationOptions Isolation { get; } = new();

    /// <summary>For development only: takes packages that nobody signed, or somebody unknown.</summary>
    public bool AllowUnsigned { get; set; }

    /// <summary>How long a module may take for one answer.</summary>
    public int CallSeconds { get; set; } = 10;

    /// <summary>How often the server looks for events, and for modules that another server switched on or off.</summary>
    public int LookSeconds { get; set; } = 5;

    /// <summary>What stands in front of every address when the application does not own its whole domain, such as <c>/office</c>.</summary>
    public string PathBase { get; set; } = "";

    /// <summary>The database of the running application.</summary>
    public string ConnectionString { get; set; } = "";

    /// <summary>A second database user that may make tables. Empty when the first one may.</summary>
    public string MigrationConnectionString { get; set; } = "";

    /// <summary>Who signed exactly this package, and whether this server trusts them. Throws when it does not take the package at all.</summary>
    public ModuleTrust TrustOf(ModulePackage package)
    {
        ArgumentNullException.ThrowIfNull(package);
        if (SignerIn(TrustedPublishers) is { } trusted)
            return new(trusted, Isolation.All);
        if (SignerIn(IsolatedPublishers) is { } isolated)
            return new(isolated, true);
        // Its key stands in the package, so the name holds the key: two unknown publishers are never the same one.
        if (AllowUnknownPublishers && package.Signer() is { } signer)
            return new(UnknownPrefix + signer, true);
        if (AllowUnsigned)
            return new(null, Isolation.All);
        throw new ModuleRefusalException(package.Signature is null ? ModuleObstacles.NotSigned : ModuleObstacles.UnknownPublisher, package.Signature?.KeyId ?? "");

        string? SignerIn(Dictionary<string, string> keys) => keys.Where(one => package.IsSignedBy(one.Value)).Select(one => one.Key).FirstOrDefault();
    }

    /// <summary>What the name of a publisher begins with whose key is not in the settings.</summary>
    public const string UnknownPrefix = "key:";
}

/// <param name="Publisher">The name in the settings of whoever signed it. Null when nobody known did.</param>
/// <param name="IsIsolated">Whether it must run in a process of its own.</param>
public sealed record ModuleTrust(string? Publisher, bool IsIsolated);

/// <summary>The section <c>Modules:Isolation</c>: how much a module may use that runs in a process of its own. There is one process for each company.</summary>
public sealed class IsolationOptions
{
    /// <summary>Also runs the modules of trusted publishers in processes of their own.</summary>
    public bool All { get; set; }
    /// <summary>The memory of one process, beside what .NET itself needs.</summary>
    public int MemoryMegabytes { get; set; } = 128;
    /// <summary>The most processes of all modules together. The one that nobody used for longest makes room.</summary>
    public int MostProcesses { get; set; } = 8;
    /// <summary>A process that nobody used for so long is stopped. The next call starts another one.</summary>
    public int IdleMinutes { get; set; } = 10;
    /// <summary>The tables of a module may grow to this size. After that it can only read and delete.</summary>
    public int StorageMegabytes { get; set; } = 1024;
}
