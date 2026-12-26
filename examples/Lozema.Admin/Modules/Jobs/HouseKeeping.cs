using Lozema.Admin.Host.Identity;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Texts;

namespace Lozema.Admin.Jobs;

/// <summary>Addresses and browsers are personal, so old sessions do not stay.</summary>
public sealed class OldSessionsJob(SessionStore sessions) : IJob
{
    public string Key => "old-sessions";
    public LocalText Name => JobTexts.OldSessions;
    public LocalText About => JobTexts.OldSessionsAbout;
    public LocalText Result => JobTexts.OldSessionsResult;
    public TimeSpan Every => TimeSpan.FromDays(1);

    public Task<int> RunAsync(CancellationToken cancellationToken) => Task.FromResult(sessions.DeleteOld());
}

/// <summary>A new version brings texts that were missing before. Their notes would stay for ever.</summary>
public sealed class FoundTextsJob(MissingTexts missing) : IJob
{
    public string Key => "found-texts";
    public LocalText Name => JobTexts.FoundTexts;
    public LocalText About => JobTexts.FoundTextsAbout;
    public LocalText Result => JobTexts.FoundTextsResult;
    public TimeSpan Every => TimeSpan.FromDays(1);

    public Task<int> RunAsync(CancellationToken cancellationToken) => Task.FromResult(missing.ForgetFound());
}
