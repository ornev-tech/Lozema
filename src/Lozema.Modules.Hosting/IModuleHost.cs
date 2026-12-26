using System.Data.Common;

namespace Lozema.Modules.Hosting;

/// <summary>What the application adds to the installation of modules. It registers one of these.</summary>
public interface IModuleHost
{
    /// <summary>The version that <c>core</c> in a manifest is compared with.</summary>
    SemanticVersion CoreVersion { get; }

    /// <summary>
    /// Writes to the audit log that somebody changed a module, in the transaction of the change.
    /// </summary>
    /// <param name="action">A name from <see cref="ModuleActions"/>.</param>
    /// <param name="before">The version before, or null.</param>
    /// <param name="after">The version after, or null.</param>
    void Record(DbConnection connection, string action, ModuleManifest module, SemanticVersion? before, SemanticVersion? after);

    /// <summary>Writes to the audit log that a publisher gave the features of its modules other values, in the transaction of the change.</summary>
    /// <param name="changes">The features that differ, as <c>module/feature</c>.</param>
    void RecordConfiguration(DbConnection connection, string publisher, ManagedConfiguration? before, ManagedConfiguration after, IReadOnlyList<string> changes) { }

    /// <summary>Forgets everything about the rights of a module that is removed.</summary>
    void ForgetRights(DbConnection connection, ModuleManifest module);

    /// <summary>
    /// The next events of the core after a number, the oldest first. An event may appear only when every event with a smaller number is there too.
    /// </summary>
    Task<IReadOnlyList<NumberedEvent>> CoreEventsAsync(DbConnection connection, long after, int most, CancellationToken cancellationToken);

    /// <summary>The number of the newest event of the core.</summary>
    Task<long> LastCoreEventAsync(DbConnection connection, CancellationToken cancellationToken);
}

/// <param name="CompanyId">The company whose records it is about.</param>
public sealed record NumberedEvent(long Number, int CompanyId, ModuleEvent Event);

/// <summary>What people do with modules, as the audit log names it.</summary>
public static class ModuleActions
{
    public const string Install = "ModuleInstall";
    public const string Activate = "ModuleActivate";
    public const string Deactivate = "ModuleDeactivate";
    public const string Remove = "ModuleRemove";
    public const string Update = "ModuleUpdate";
    /// <summary>Back to an older version, because somebody wanted it.</summary>
    public const string Rollback = "ModuleRollback";
    /// <summary>Back to the version before, because a change of the version failed.</summary>
    public const string Recover = "ModuleRecover";
    /// <summary>Stopped at once, by a person or by the server.</summary>
    public const string Stop = "ModuleStop";
    /// <summary>Somebody agreed to what it needs.</summary>
    public const string Approve = "ModuleApprove";
    /// <summary>Removed together with its tables.</summary>
    public const string Erase = "ModuleErase";
    /// <summary>Its publisher gave its features other values.</summary>
    public const string Configure = "ModuleConfigure";
}

/// <summary>Something that cannot be done with a module now. The application shows it in the language of the reader.</summary>
/// <param name="code">A name from <see cref="ModuleObstacles"/>.</param>
/// <param name="values">What the text names, such as a module and a range of versions.</param>
public sealed class ModuleRefusalException(string code, params string[] values) : Exception($"{code}: {string.Join(", ", values)}")
{
    public ModuleRefusalException() : this("") { }
    public ModuleRefusalException(string code) : this(code, []) { }
    public ModuleRefusalException(string code, Exception? cause) : this(code, cause?.Message ?? "") { }

    public string Code { get; } = code;
    public IReadOnlyList<string> Values { get; } = values;

    /// <summary>One text for a column of the database. <see cref="FromText"/> reads it.</summary>
    public string ToText() => System.Text.Json.JsonSerializer.Serialize<string[]>([Code, .. Values], ModuleJson.Options);

    public static ModuleRefusalException FromText(string text) =>
        System.Text.Json.JsonSerializer.Deserialize<string[]>(text, ModuleJson.Options) is [var code, .. var values] ? new(code, values) : new(ModuleObstacles.DoesNotStart, "");
}

public static class ModuleObstacles
{
    /// <summary>The package cannot be used. The values are the reasons, in English for the developer.</summary>
    public const string BadPackage = nameof(BadPackage);
    /// <summary>Nobody signed it.</summary>
    public const string NotSigned = nameof(NotSigned);
    /// <summary>Somebody signed it whose key the server does not know, or the signature is wrong.</summary>
    public const string UnknownPublisher = nameof(UnknownPublisher);
    /// <summary>Another package with this id and version is here already.</summary>
    public const string OtherContent = nameof(OtherContent);
    /// <summary>It needs {0} of Lozema, and this is {1}.</summary>
    public const string Core = nameof(Core);
    /// <summary>It needs the module {0} in the version {1}, which is not installed.</summary>
    public const string MissingDependency = nameof(MissingDependency);
    /// <summary>It needs {1} of the module {0}, and {2} is installed.</summary>
    public const string DependencyVersion = nameof(DependencyVersion);
    /// <summary>It needs the module {0}, which is switched off.</summary>
    public const string InactiveDependency = nameof(InactiveDependency);
    /// <summary>The module {0} needs it.</summary>
    public const string NeededBy = nameof(NeededBy);
    /// <summary>The module {0} works only with {1} of it.</summary>
    public const string NeededInOtherVersion = nameof(NeededInOtherVersion);
    /// <summary>Modules need each other in a circle: {0}.</summary>
    public const string Circle = nameof(Circle);
    public const string NotFound = nameof(NotFound);
    public const string InstalledAlready = nameof(InstalledAlready);
    /// <summary>It must be switched off first.</summary>
    public const string StillActive = nameof(StillActive);
    /// <summary>A change of its tables failed: {0}.</summary>
    public const string Migration = nameof(Migration);
    /// <summary>Its tables are newer than this version of it, or were made by a changed migration.</summary>
    public const string OtherTables = nameof(OtherTables);
    /// <summary>It does not start: {0}.</summary>
    public const string DoesNotStart = nameof(DoesNotStart);
    /// <summary>Version {0} is not newer than {1}, which is installed.</summary>
    public const string NotNewer = nameof(NotNewer);
    /// <summary>{0} signed it, and {1} signed the installed one.</summary>
    public const string OtherPublisher = nameof(OtherPublisher);
    /// <summary>No copy of its tables can be made and brought back: {0}.</summary>
    public const string NoCopy = nameof(NoCopy);
    /// <summary>Its changes of tables cannot be taken back: {0}.</summary>
    public const string NoWayBack = nameof(NoWayBack);
    /// <summary>Going back would lose what stands in {0}.</summary>
    public const string WouldLoseData = nameof(WouldLoseData);
    /// <summary>Somebody uses its tables for too long.</summary>
    public const string Busy = nameof(Busy);
    /// <summary>Its version is being changed.</summary>
    public const string Updating = nameof(Updating);
    /// <summary>A change of its version failed, and so did putting it back: {0}.</summary>
    public const string Stuck = nameof(Stuck);
    /// <summary>The server stopped in the middle of it.</summary>
    public const string Interrupted = nameof(Interrupted);
    /// <summary>A file or list could not be fetched from a publisher: {0}.</summary>
    public const string NotFetched = nameof(NotFetched);
    /// <summary>Nobody agreed yet that it may use {0}.</summary>
    public const string NotApproved = nameof(NotApproved);
    /// <summary>This server can run no module in a process of its own: {0}.</summary>
    public const string NoIsolation = nameof(NoIsolation);
    /// <summary>The database user that makes tables may not make other users, which a module in a process of its own needs.</summary>
    public const string NoDatabaseUsers = nameof(NoDatabaseUsers);
    /// <summary>Its tables would not keep companies apart: {0}.</summary>
    public const string NotSeparated = nameof(NotSeparated);
    /// <summary>It was installed inside the application, and its publisher is no longer trusted.</summary>
    public const string NoLongerTrusted = nameof(NoLongerTrusted);
    /// <summary>Somebody stopped it at once.</summary>
    public const string Stopped = nameof(Stopped);
    /// <summary>The server stopped it, because its process had to be ended again and again. The last time: {0}.</summary>
    public const string StoppedByServer = nameof(StoppedByServer);
    /// <summary>The configuration of a publisher cannot be used: {0}.</summary>
    public const string BadConfiguration = nameof(BadConfiguration);
    /// <summary>The settings of this server allow no modules.</summary>
    public const string SwitchedOff = nameof(SwitchedOff);
}
