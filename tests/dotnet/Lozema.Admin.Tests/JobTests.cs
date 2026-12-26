using System.Net;
using System.Text.Json;
using Lozema.Admin.Host.Jobs;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Serenity;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>AD-05.3, LZ-ADM-15: jobs start when they are due, on one server at a time, and every run is written down.</summary>
public sealed class JobTests(AdminServer server)
{
    [Fact]
    public async Task A_job_runs_when_it_is_due_and_not_twice()
    {
        var job = new TestJob("test-due");
        using var app = ServerWith(job);
        var runner = app.Services.GetRequiredService<JobRunner>();
        await runner.RunIfDueAsync(job, CancellationToken.None);
        await runner.RunIfDueAsync(job, CancellationToken.None);
        Assert.Equal(1, job.Runs);
        var run = Assert.Single(Read(app, runner, job));
        Assert.Equal((7, false, true), (run.Handled, run.Failed, run.EndedDate >= run.StartedDate));

        // The last start was an hour and a day ago: it is due again.
        await server.Database.ReadAsync<int>("""UPDATE "JobRuns" SET "StartedDate" = "StartedDate" - interval '25 hours' WHERE "JobKey" = 'test-due'""");
        await runner.RunIfDueAsync(job, CancellationToken.None);
        Assert.Equal(2, job.Runs);
    }

    [Fact]
    public async Task Two_servers_never_run_a_job_at_the_same_time()
    {
        var (one, two) = (new TestJob("test-lock") { Gate = new() }, new TestJob("test-lock"));
        using var first = ServerWith(one);
        using var second = ServerWith(two);
        var (runner, other) = (first.Services.GetRequiredService<JobRunner>(), second.Services.GetRequiredService<JobRunner>());
        var running = runner.RunIfDueAsync(one, CancellationToken.None);
        await one.Begun.Task;
        await other.RunIfDueAsync(two, CancellationToken.None);
        Assert.False(other.Start(two, 1));
        // The other server sees that it runs, and does not take it for a run that was cut off.
        Assert.Null(Assert.Single(Read(second, other, two)).EndedDate);
        one.Gate.SetResult();
        await running;
        Assert.Equal((1, 0), (one.Runs, two.Runs));
        Assert.Equal(7, Assert.Single(Read(second, other, two)).Handled);
    }

    [Fact]
    public async Task A_failure_is_written_down_and_the_next_run_comes()
    {
        var job = new TestJob("test-failure") { Problem = "The disk is full." };
        using var app = ServerWith(job);
        var runner = app.Services.GetRequiredService<JobRunner>();
        await runner.RunIfDueAsync(job, CancellationToken.None);
        Assert.Equal((true, "The disk is full.", null), (Read(app, runner, job)[0].Failed, Read(app, runner, job)[0].Error, Read(app, runner, job)[0].Handled));

        // A server that stopped half way leaves a run without an end.
        await server.Database.ReadAsync<int>("""INSERT INTO "JobRuns" ("JobKey", "StartedDate") VALUES ('test-failure', now() - interval '2 days')""");
        var left = Read(app, runner, job)[0];
        Assert.Equal((true, null, true), (left.Failed, left.Error, left.EndedDate is not null));

        // Only the latest runs stay.
        await server.Database.ReadAsync<int>($"""INSERT INTO "JobRuns" ("JobKey", "StartedDate", "EndedDate") SELECT 'test-failure', now() - interval '2 days', now() FROM generate_series(1, {JobRunner.KeptRuns})""");
        job.Problem = null;
        await server.Database.ReadAsync<int>("""UPDATE "JobRuns" SET "StartedDate" = "StartedDate" - interval '2 days' WHERE "JobKey" = 'test-failure'""");
        await runner.RunIfDueAsync(job, CancellationToken.None);
        var runs = Read(app, runner, job);
        Assert.Equal((JobRunner.KeptRuns, 7), (runs.Count, runs[0].Handled));
    }

    [Fact]
    public async Task The_real_jobs_clean_up_what_is_old_and_nothing_else()
    {
        await server.Database.ReadAsync<int>("""
            INSERT INTO "Sessions" ("SessionId", "UserId", "CreatedDate", "LastSeenDate")
            SELECT 'test-old-' || days, (SELECT min("UserId") FROM "Users"), now() - make_interval(days => days), now() - make_interval(days => days) FROM unnest(ARRAY[1, 4000]) days;
            INSERT INTO "MissingTexts" ("LanguageId", "TextKey") VALUES ('en', 'Site.Jobs.Title'), ('en', 'Site.Test.StillMissing')
            """);
        Assert.True(await Job("old-sessions").RunAsync(CancellationToken.None) >= 1);
        Assert.Equal("test-old-1", await server.Database.ReadAsync<string>("""SELECT string_agg("SessionId", ',') FROM "Sessions" WHERE "SessionId" LIKE 'test-old-%'"""));
        Assert.True(await Job("found-texts").RunAsync(CancellationToken.None) >= 1);
        Assert.Equal("Site.Test.StillMissing", await server.Database.ReadAsync<string>("""SELECT string_agg("TextKey", ',') FROM "MissingTexts" WHERE "TextKey" IN ('Site.Jobs.Title', 'Site.Test.StillMissing')"""));

        IJob Job(string key) => server.Services.GetServices<IJob>().Single(job => job.Key == key);
    }

    [Fact]
    public async Task Seeing_and_running_need_their_own_rights()
    {
        using var viewer = await server.WithRightsAsync("test-jobs-viewer", "Jobs:View");
        using var worker = await server.WithRightsAsync("test-jobs-runner", "Jobs:Run");
        using var nobody = await server.SignedInAsync(AdminServer.WithoutRights);
        Assert.Equal((HttpStatusCode.OK, false), (await StatusAsync(viewer, "List", new { }), await StatusAsync(viewer, "Run", new { Key = "found-texts" }) == HttpStatusCode.OK));
        Assert.NotEqual(HttpStatusCode.OK, await StatusAsync(nobody, "List", new { }));
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(worker, "Run", new { Key = "found-texts" }));
        Assert.Equal(HttpStatusCode.BadRequest, await StatusAsync(worker, "Run", new { Key = "no-such-job" }));

        JsonElement run = default;
        for (var i = 0; i < 100 && !run.TryGetPropertyOrNone("Ended"); i++)
        {
            await Task.Delay(50, TestContext.Current.CancellationToken);
            using var answer = await AdminServer.CallAsync(viewer, "/Services/Jobs/List", "{}");
            var jobs = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement.GetProperty("Jobs").EnumerateArray();
            run = jobs.Single(job => job.GetProperty("Key").GetString() == "found-texts").GetProperty("Runs").EnumerateArray().First();
        }
        Assert.Equal(("test-jobs-runner", false), (run.GetProperty("Person").GetString(), run.GetProperty("Failed").GetBoolean()));

        static async Task<HttpStatusCode> StatusAsync(HttpClient browser, string service, object request)
        {
            using var answer = await AdminServer.CallAsync(browser, "/Services/Jobs/" + service, JsonSerializer.Serialize(request));
            return answer.StatusCode;
        }
    }

    private Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> ServerWith(IJob job) =>
        AdminServer.For(server.Database.ConnectionString, migrate: false).WithWebHostBuilder(host => host.ConfigureTestServices(services => services.AddSingleton(job)));

    private static List<JobRun> Read(Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> app, JobRunner runner, IJob job)
    {
        using var connection = app.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        return [.. runner.Read(connection)[job.Key]];
    }

    private sealed class TestJob(string key) : IJob
    {
        public string Key => key;
        public LocalText Name { get; } = "Test";
        public LocalText About => Name;
        public LocalText Result => Name;
        public TimeSpan Every => TimeSpan.FromDays(1);
        public int Runs { get; private set; }
        public string? Problem { get; set; }
        public TaskCompletionSource Begun { get; } = new();
        public TaskCompletionSource? Gate { get; init; }

        public async Task<int> RunAsync(CancellationToken cancellationToken)
        {
            Runs++;
            Begun.TrySetResult();
            if (Gate is not null)
                await Gate.Task;
            return Problem is null ? 7 : throw new InvalidOperationException(Problem);
        }
    }
}

internal static class JsonElements
{
    public static bool TryGetPropertyOrNone(this JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null;
}
