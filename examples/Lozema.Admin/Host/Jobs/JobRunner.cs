using System.Collections.Concurrent;
using System.Data;

namespace Lozema.Admin.Host.Jobs;

/// <summary>One run, as it is stored.</summary>
public sealed class JobRun
{
    public long JobRunId { get; set; }
    public string JobKey { get; set; } = "";
    public DateTime StartedDate { get; set; }
    public DateTime? EndedDate { get; set; }
    public bool Failed { get; set; }
    public int? Handled { get; set; }
    /// <summary>Null for a failed run whose server stopped before the end.</summary>
    public string? Error { get; set; }
    /// <summary>Who started it by hand. Null when it was due.</summary>
    public string? Person { get; set; }
}

/// <summary>
/// Starts each job when it is due and writes down every run. A lock of the database lets only one server run a job at a time, and it
/// goes away with the connection when a server stops.
/// </summary>
public sealed partial class JobRunner(IEnumerable<IJob> jobs, ISqlConnections connections, IConfiguration settings, IHostApplicationLifetime life,
    TimeProvider clock, ILogger<JobRunner> log) : BackgroundService
{
    /// <summary>Older runs of a job are removed.</summary>
    public const int KeptRuns = 100;
    private const int LongestError = 500;
    private static readonly TimeSpan Look = TimeSpan.FromMinutes(1);

    /// <summary>When each job is due next, as far as this server knows.</summary>
    private readonly ConcurrentDictionary<string, DateTime> notBefore = new();

    public IReadOnlyList<IJob> Jobs { get; } = [.. jobs];

    /// <summary>With <c>Jobs:Enabled</c> set to false this server starts nothing by itself.</summary>
    public bool IsOn { get; } = settings.GetValue("Jobs:Enabled", true);

    protected override Task ExecuteAsync(CancellationToken stoppingToken) => IsOn ? Task.WhenAll(Jobs.Where(job => job.IsOn).Select(job => Task.Run(() => WatchAsync(job, stoppingToken), stoppingToken))) : Task.CompletedTask;

    private async Task WatchAsync(IJob job, CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Look, clock);
        do
        {
            // The last start only ever moves on, so before this moment the database has nothing new to say.
            if (notBefore.GetValueOrDefault(job.Key) > clock.GetUtcNow().UtcDateTime)
                continue;
            try
            {
                await RunIfDueAsync(job, stoppingToken);
            }
            catch (System.Data.Common.DbException exception)
            {
                LogNoDatabase(exception, job.Key);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task RunIfDueAsync(IJob job, CancellationToken cancellationToken)
    {
        if (Begin(job, null, onlyIfDue: true) is { } run)
            await FinishAsync(job, run, cancellationToken);
    }

    /// <summary>Starts the job now and does not wait for its end. Returns false when it is running already.</summary>
    public bool Start(IJob job, int userId)
    {
        if (Begin(job, userId, onlyIfDue: false) is not { } run)
            return false;
        _ = Task.Run(() => FinishAsync(job, run, life.ApplicationStopping), CancellationToken.None);
        return true;
    }

    /// <summary>The latest runs of every job, the newest first.</summary>
    public ILookup<string, JobRun> Read(IDbConnection connection)
    {
        const string sql = """
            SELECT r."JobRunId", r."JobKey", r."StartedDate", r."EndedDate", r."Failed", r."Handled", r."Error", u."DisplayName" AS "Person"
            FROM "JobRuns" r LEFT JOIN "Users" u ON u."UserId" = r."UserId" ORDER BY r."JobRunId" DESC
            """;
        var runs = connection.Query<JobRun>(sql).ToList();
        // Without an end and without a lock its server is gone.
        var left = Jobs.Where(job => runs.Exists(run => run.JobKey == job.Key && run.EndedDate is null) && CloseLeftOver(connection, job)).ToList();
        return (left.Count == 0 ? runs : connection.Query<JobRun>(sql)).ToLookup(run => run.JobKey);
    }

    private sealed record Run(IDbConnection Connection, long Id);

    private Run? Begin(IJob job, int? userId, bool onlyIfDue)
    {
        var connection = connections.NewByKey("Default");
        try
        {
            connection.EnsureOpen();
            if (!TryLock(connection, job))
                return null;
            var now = clock.GetUtcNow().UtcDateTime;
            var last = connection.Query<DateTime?>("""SELECT max("StartedDate") FROM "JobRuns" WHERE "JobKey" = @key""", new { key = job.Key }).Single();
            if (onlyIfDue && last is DateTime at && at + job.Every > now)
            {
                notBefore[job.Key] = at + job.Every;
                Unlock(connection, job);
                return null;
            }
            notBefore[job.Key] = now + job.Every;
            EndLeftOver(connection, job, now);
            var id = connection.Query<long>("""
                INSERT INTO "JobRuns" ("JobKey", "StartedDate", "UserId") VALUES (@key, @now, @userId) RETURNING "JobRunId"
                """, new { key = job.Key, now, userId }).Single();
            var run = new Run(connection, id);
            connection = null;
            return run;
        }
        finally
        {
            connection?.Dispose();
        }
    }

    private async Task FinishAsync(IJob job, Run run, CancellationToken cancellationToken)
    {
        using var connection = run.Connection;
        int? handled = null;
        string? error = null;
        try
        {
            handled = await job.RunAsync(cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // The server stops. The run ends without a number and without an error.
        }
#pragma warning disable CA1031 // Whatever goes wrong in a job is written down, and the next run comes at its time.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            LogFailed(exception, job.Key);
            error = exception.Message[..Math.Min(exception.Message.Length, LongestError)];
        }
        connection.Execute("""
            UPDATE "JobRuns" SET "EndedDate" = @now, "Failed" = @failed, "Handled" = @handled, "Error" = @error WHERE "JobRunId" = @id
            """, new { id = run.Id, now = clock.GetUtcNow().UtcDateTime, failed = handled is null, handled, error });
        connection.Execute("""
            DELETE FROM "JobRuns" WHERE "JobKey" = @key AND "JobRunId" <= (SELECT "JobRunId" FROM "JobRuns" WHERE "JobKey" = @key ORDER BY "JobRunId" DESC OFFSET @kept LIMIT 1)
            """, new { key = job.Key, kept = KeptRuns });
        Unlock(connection, job);
    }

    private bool CloseLeftOver(IDbConnection connection, IJob job)
    {
        if (!TryLock(connection, job))
            return false;
        EndLeftOver(connection, job, clock.GetUtcNow().UtcDateTime);
        Unlock(connection, job);
        return true;
    }

    private static void EndLeftOver(IDbConnection connection, IJob job, DateTime now) =>
        connection.Execute("""UPDATE "JobRuns" SET "EndedDate" = @now, "Failed" = true WHERE "JobKey" = @key AND "EndedDate" IS NULL""", new { key = job.Key, now });

    // The lock belongs to the connection, so the same one must give it back before it returns to the pool.
    private static bool TryLock(IDbConnection connection, IJob job) =>
        connection.Query<bool>("SELECT pg_try_advisory_lock(hashtextextended('lozema-job:' || @key, 0))", new { key = job.Key }).Single();

    private static void Unlock(IDbConnection connection, IJob job) =>
        connection.Execute("SELECT pg_advisory_unlock(hashtextextended('lozema-job:' || @key, 0))", new { key = job.Key });

    [LoggerMessage(1, LogLevel.Error, "The job {Job} failed")]
    private partial void LogFailed(Exception exception, string job);

    [LoggerMessage(2, LogLevel.Error, "The job {Job} could not be started, because the database did not answer")]
    private partial void LogNoDatabase(Exception exception, string job);
}
