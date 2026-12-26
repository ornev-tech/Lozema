using Lozema.Admin.Host.Jobs;

namespace Lozema.Admin.Audit;

/// <summary>
/// Moves entries older than 12 months from the daily log to the archive, once a day as a job. The database decides which ones are old
/// enough and loses none (M202612240100_AuditArchive). "Audit:ArchiveDaily" turns it off; the command "archive-audit" does it at once.
/// </summary>
public sealed class AuditArchiver(ISqlConnections connections, IConfiguration settings) : IJob
{
    private const int AtOnce = 2000;

    public string Key => "audit-archive";
    public LocalText Name => RetentionTexts.Job;
    public LocalText About => RetentionTexts.JobAbout;
    public LocalText Result => RetentionTexts.JobResult;
    public TimeSpan Every => TimeSpan.FromDays(1);
    public bool IsOn => settings.GetValue("Audit:ArchiveDaily", true);

    public Task<int> RunAsync(CancellationToken cancellationToken) => Task.FromResult(Move(cancellationToken));

    /// <summary>In small transactions, so that nobody waits. Returns how many it moved.</summary>
    public int Move(CancellationToken cancellationToken = default)
    {
        using var connection = connections.NewFor<AuditEntryRow>();
        for (var all = 0; ;)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var moved = connection.Query<int>("SELECT lozema_archive_audit_entries(@AtOnce)", new { AtOnce }).Single();
            if (moved == 0)
                return all;
            all += moved;
        }
    }
}
