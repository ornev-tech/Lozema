using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Notices;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.AddOns;

/// <summary>Asks the publishers in the settings for newer versions, tells who may install them, and installs them for the modules that somebody chose it for.</summary>
public sealed class UpdateJob(ReleaseSource source, UpdateDesk desk, NoticeStore notices, ISqlConnections connections, IOptions<ModuleOptions> options) : IJob
{
    /// <summary>Where the notices lead.</summary>
    private const string Page = "/modules";

    public string Key => "updates";
    public LocalText Name => AddOnTexts.Job;
    public LocalText About => AddOnTexts.JobAbout;
    public LocalText Result => AddOnTexts.JobResult;
    public TimeSpan Every => TimeSpan.FromDays(1);
    public bool IsOn => options.Value.Enabled && source.HasAny;

    public async Task<int> RunAsync(CancellationToken cancellationToken)
    {
        var known = await KnownAsync(cancellationToken);
        await source.RefreshAsync(cancellationToken);
        var found = (await KnownAsync(cancellationToken)).Except(known).ToList();
        using var connection = connections.NewByKey("Default");
        var last = connection.Query<int>("""SELECT coalesce(max("UpdateId"), 0) FROM "Updates" """).Single();
        await desk.UpdateAutomaticallyAsync(cancellationToken);
        var tried = connection.Query<(string Target, string Version, string Status)>("""SELECT "Target", "ToVersion", "Status" FROM "Updates" WHERE "UpdateId" > @last AND "IsAutomatic" """, new { last }).ToList();
        // Nothing to do for a person when it is installed already.
        foreach (var (target, version) in found.Where(one => !tried.Exists(other => (other.Target, other.Version) == one)))
            notices.TellEveryoneWith(connection, NoticeKinds.UpdateAvailable, null, Page, NameOf(target), version);
        foreach (var one in tried.Where(one => one.Status != nameof(UpdateStatus.Done)))
            notices.TellEveryoneWith(connection, NoticeKinds.UpdateFailed, null, Page, one.Target, one.Version);
        return found.Count;
    }

    private static string NameOf(string target) => target == Lozema.Modules.Release.CoreId ? "Lozema" : target;

    private async Task<List<(string Target, string Version)>> KnownAsync(CancellationToken cancellationToken)
    {
        var known = (await desk.ModulesAsync(cancellationToken)).Where(one => one.Source is not null).Select(one => (one.Id, one.Version.ToString())).ToList();
        if (await desk.CoreAsync(cancellationToken) is { } core)
            known.Add((Lozema.Modules.Release.CoreId, core.Release.Version.ToString()));
        return known;
    }
}
