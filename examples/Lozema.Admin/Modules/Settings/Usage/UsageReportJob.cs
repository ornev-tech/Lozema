using Lozema.Admin.Host.Jobs;

namespace Lozema.Admin.Settings;

/// <summary>Once a day, and only while the consent holds. After a day without a connection the next report simply comes a day later.</summary>
public sealed class UsageReportJob(UsageReport report) : IJob
{
    public string Key => "usage-report";
    public LocalText Name => UsageReportTexts.Title;
    public LocalText About => UsageReportTexts.JobAbout;
    public LocalText Result => UsageReportTexts.JobResult;
    public TimeSpan Every => TimeSpan.FromDays(1);
    public bool IsOn => report.Receiver is not null;

    public Task<int> RunAsync(CancellationToken cancellationToken) => report.SendAsync(cancellationToken);
}
