using System.Data;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Jobs;

[NestedPermissionKeys, DisplayText("المهام المجدولة")]
public static class JobPermissions
{
    [DescriptionText("عرض المهام المجدولة ونتائجها")]
    public const string View = "Jobs:View";
    [DescriptionText("تشغيل مهمة الآن"), ImplicitPermission(View)]
    public const string Run = "Jobs:Run";
}

[PageAuthorize(JobPermissions.View)]
public sealed class JobsPage(IPermissionService permissions) : Controller
{
    [HttpGet("~/jobs")]
    public IActionResult Index() => View("~/Modules/Jobs/JobsPage.cshtml", permissions.HasPermission(JobPermissions.Run));
}

public sealed class JobItem
{
    public required string Key { get; init; }
    public required string Name { get; init; }
    public required string About { get; init; }
    public required int EveryMinutes { get; init; }
    /// <summary>Whether it starts by itself.</summary>
    public required bool IsOn { get; init; }
    /// <summary>Null while it runs, and for a job that is off. A moment that has passed means within a minute.</summary>
    public DateTime? NextRun { get; init; }
    /// <summary>The newest first.</summary>
    public required IReadOnlyList<JobRunItem> Runs { get; init; }
}

public sealed class JobRunItem
{
    public required long Id { get; init; }
    public required DateTime Started { get; init; }
    /// <summary>Null while it runs.</summary>
    public DateTime? Ended { get; init; }
    public required bool Failed { get; init; }
    /// <summary>What came of it, in the language of the reader. Null while it runs.</summary>
    public string? Result { get; init; }
    /// <summary>Who started it by hand.</summary>
    public string? Person { get; init; }
}

public sealed class JobsResponse : ServiceResponse
{
    public required IReadOnlyList<JobItem> Jobs { get; init; }
}

public sealed class JobRequest : ServiceRequest
{
    public string? Key { get; set; }
}

[Route("Services/Jobs/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(JobPermissions.View)]
public sealed class JobEndpoint(JobRunner runner, ITextLocalizer texts) : ServiceEndpoint
{
    [HttpPost]
    public JobsResponse List(IDbConnection connection)
    {
        var runs = runner.Read(connection);
        return new()
        {
            Jobs = [.. runner.Jobs.Select(job =>
            {
                var own = runs[job.Key].ToList();
                var isOn = runner.IsOn && job.IsOn;
                return new JobItem
                {
                    Key = job.Key,
                    Name = job.Name.ToString(texts),
                    About = job.About.ToString(texts),
                    EveryMinutes = (int)job.Every.TotalMinutes,
                    IsOn = isOn,
                    NextRun = isOn && own is [{ EndedDate: not null } last, ..] ? last.StartedDate + job.Every : null,
                    Runs = [.. own.Select(run => new JobRunItem
                    {
                        Id = run.JobRunId,
                        Started = run.StartedDate,
                        Ended = run.EndedDate,
                        Failed = run.Failed,
                        Result = ResultOf(job, run),
                        Person = run.Person,
                    })],
                };
            })],
        };
    }

    /// <summary>Starts a job and answers at once. The list shows how it goes on.</summary>
    [HttpPost, ServiceAuthorize(JobPermissions.Run)]
    public ServiceResponse Run(JobRequest request)
    {
        var job = runner.Jobs.FirstOrDefault(one => one.Key == request?.Key) ?? throw new ValidationError("EntityNotFound", nameof(request.Key), "There is no such job.");
        return runner.Start(job, SavedViews.IdOf(User)) ? new ServiceResponse() : throw new ValidationError("Running", null, JobTexts.AlreadyRunning.ToString(texts));
    }

    private string? ResultOf(IJob job, JobRun run) => run switch
    {
        { EndedDate: null } => null,
        { Handled: { } handled } => string.Format(CultureInfo.CurrentCulture, job.Result.ToString(texts), handled.ToString("N0", CultureInfo.InvariantCulture)),
        { Error: { } error } => error,
        _ => JobTexts.Interrupted.ToString(texts),
    };
}

/// <summary>The words of the page. It reads them as <c>Site.Jobs.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Jobs.")]
public static class JobTexts
{
    public static readonly LocalText Title = "المهام المجدولة";
    public static readonly LocalText Help = "أعمال ينفذها الخادم بنفسه في مواعيدها. الأوقات بتوقيت جهازك.";
    public static readonly LocalText RunNow = "تشغيل الآن";
    public static readonly LocalText Running = "تعمل الآن";
    public static readonly LocalText Good = "نجح آخر تشغيل";
    public static readonly LocalText Bad = "فشل آخر تشغيل";
    public static readonly LocalText NeverRan = "لم تعمل بعد";
    public static readonly LocalText Off = "متوقفة";
    public static readonly LocalText Every = "تتكرر";
    public static readonly LocalText EveryDay = "كل يوم";
    public static readonly LocalText EveryHours = "كل {0} ساعة";
    public static readonly LocalText EveryMinutes = "كل {0} دقيقة";
    public static readonly LocalText LastRun = "آخر تشغيل";
    public static readonly LocalText NextRun = "التشغيل القادم";
    public static readonly LocalText Soon = "خلال دقيقة";
    public static readonly LocalText Result = "النتيجة";
    public static readonly LocalText AllRuns = "كل مرات التشغيل ({0})";
    public static readonly LocalText Started = "البداية";
    public static readonly LocalText Took = "المدة";
    public static readonly LocalText Seconds = "{0} ثانية";
    public static readonly LocalText StartedBy = "بدأها";
    public static readonly LocalText Itself = "الخادم";
    public static readonly LocalText Finished = "انتهت المهمة: {0}";
    public static readonly LocalText AlreadyRunning = "هذه المهمة تعمل الآن.";
    public static readonly LocalText Interrupted = "توقف الخادم قبل أن تنتهي.";
    public static readonly LocalText Failed = "تعذرت قراءة المهام";
    public static readonly LocalText Again = "إعادة المحاولة";

    public static readonly LocalText OldSessions = "حذف جلسات الدخول القديمة";
    public static readonly LocalText OldSessionsAbout = "يحذف عناوين الأجهزة والمتصفحات من الجلسات التي انتهت مدة حفظها.";
    public static readonly LocalText OldSessionsResult = "الجلسات المحذوفة: {0}";
    public static readonly LocalText FoundTexts = "مراجعة النصوص الناقصة";
    public static readonly LocalText FoundTextsAbout = "يزيل من قائمة النصوص الناقصة ما أصبح مترجمًا في إصدار جديد.";
    public static readonly LocalText FoundTextsResult = "النصوص التي لم تعد ناقصة: {0}";
}
