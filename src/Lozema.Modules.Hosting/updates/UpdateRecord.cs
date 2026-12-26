using System.Data.Common;

namespace Lozema.Modules.Hosting;

/// <summary>What somebody wanted to do with a version.</summary>
public enum UpdateKind { Update, Rollback }

/// <summary>How a change of a version ended.</summary>
public enum UpdateStatus
{
    Running,
    /// <summary>The new version runs.</summary>
    Done,
    /// <summary>It failed before anything was changed.</summary>
    Unchanged,
    /// <summary>It failed after the change, and everything was put back.</summary>
    Recovered,
    /// <summary>It failed, and so did putting it back. The module stands still, and the server tries again.</summary>
    Stuck,
}

/// <summary>What a change of a version does, in this order.</summary>
public enum UpdateStep
{
    /// <summary>The package fits, and its code starts.</summary>
    Check,
    /// <summary>Nobody can use the module now.</summary>
    Stop,
    /// <summary>A copy of its tables, and a trial of bringing it back.</summary>
    Copy,
    /// <summary>A trial of the changes of its tables, and of taking them back.</summary>
    Trial,
    /// <summary>The changes themselves.</summary>
    Change,
    /// <summary>The module says whether it can work.</summary>
    Confirm,
    End,
}

/// <summary>One change of a version, of a module or of the application itself.</summary>
/// <param name="Target">The id of the module, or <see cref="Release.CoreId"/>.</param>
/// <param name="Problem">Why it failed, as <see cref="ModuleRefusalException.ToText"/> writes it.</param>
/// <param name="HasCopy">Whether the tables from before it are still kept.</param>
public sealed record UpdateRecord(int Id, string Target, UpdateKind Kind, SemanticVersion? From, SemanticVersion To, UpdateStatus Status, UpdateStep Step, string? Problem,
    bool IsAutomatic, DateTime StartedDate, DateTime? EndedDate, int? UserId, bool HasCopy)
{
    /// <summary>What the tables held after it, to see whether anybody wrote into them since.</summary>
    internal string? Fingerprint { get; init; }

    /// <summary>The newest first.</summary>
    /// <param name="target">Only of this module. Null for everything.</param>
    public static Task<List<UpdateRecord>> ReadAsync(DbConnection connection, string? target, int most, CancellationToken cancellationToken) => connection.ReadAsync("""
        SELECT "UpdateId", "Target", "Kind", "FromVersion", "ToVersion", "Status", "Step", "Problem", "IsAutomatic", "StartedDate", "EndedDate", "UserId", "HasCopy", "Fingerprint"
        FROM "Updates" WHERE $1::text IS NULL OR "Target" = $1 ORDER BY "UpdateId" DESC LIMIT $2
        """, row => new UpdateRecord(row.GetInt32(0), row.GetString(1), Enum.Parse<UpdateKind>(row.GetString(2)), row.IsDBNull(3) ? null : SemanticVersion.Parse(row.GetString(3)), SemanticVersion.Parse(row.GetString(4)),
            Enum.Parse<UpdateStatus>(row.GetString(5)), Enum.Parse<UpdateStep>(row.GetString(6)), row.IsDBNull(7) ? null : row.GetString(7), row.GetBoolean(8), row.GetDateTime(9),
            row.IsDBNull(10) ? null : row.GetDateTime(10), row.IsDBNull(11) ? null : row.GetInt32(11), row.GetBoolean(12)) { Fingerprint = row.IsDBNull(13) ? null : row.GetString(13) }, cancellationToken, target, most);
}
