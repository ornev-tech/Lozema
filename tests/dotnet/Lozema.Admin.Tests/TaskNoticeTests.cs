using System.Net;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-10.1 and TM-10.3: who hears what about tasks, and how they want it.</summary>
public sealed class TaskNoticeTests(AdminServer server)
{
    private static readonly int[] Reminded = [1440, 60];

    [Fact]
    public async Task One_change_tells_each_person_once_and_never_the_one_who_made_it()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var sara = await server.PersonAsync(Employee);
        using var fan = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "عقد التوريد", AssigneeId = omar.UserId, ReviewerIds = new[] { sara.UserId }, FollowerIds = new[] { fan.UserId } });
        Assert.Equal(("TaskAssigned", "TaskReview", "", ""), (await KindsAsync(omar), await KindsAsync(sara), await KindsAsync(fan), await KindsAsync(mona)));
        Assert.Contains($"أسند إليك {mona.Name} المهمة: عقد التوريد", await BellAsync(omar), StringComparison.Ordinal);
        Assert.Contains($"href=\"/tasks/{task}\"", await BellAsync(omar), StringComparison.Ordinal);

        // Several things in one change: only what matters most.
        await ForgetAsync();
        await omar.ChangeAsync(task, new { StatusId = await server.StatusOfAsync("done"), Priority = "high", DueDate = "2031-03-01" });
        Assert.Equal(("TaskCompleted", "TaskCompleted", "TaskCompleted", ""), (await KindsAsync(mona), await KindsAsync(sara), await KindsAsync(fan), await KindsAsync(omar)));
        await omar.ChangeAsync(task, new { StatusId = await server.StatusOfAsync("todo") });
        await ForgetAsync();
        await omar.ChangeAsync(task, new { Priority = "low", DueDate = "2031-03-02" });
        await omar.ChangeAsync(task, new { Title = "عقد" });
        Assert.Equal("TaskPriority", await KindsAsync(mona));

        // Mentioned and concerned: one notice, the direct one.
        await ForgetAsync();
        var comment = await mona.SayAsync(task, "<p>x</p>", new { Mentions = new[] { omar.UserId } });
        Assert.Equal(("TaskMentioned", "TaskCommented", ""), (await KindsAsync(omar), await KindsAsync(sara), await KindsAsync(mona)));
        await ForgetAsync();
        await mona.OkAsync("Comment/Edit", new { CommentId = comment.Number("CommentId"), Version = 1, Html = "<p>y</p>", Mentions = new[] { omar.UserId, sara.UserId } });
        Assert.Equal(("", "TaskMentioned"), (await KindsAsync(omar), await KindsAsync(sara)));

        // A change that is refused tells nobody.
        await ForgetAsync();
        await mona.RefusedAsync("Task/Update", new { TaskId = task, Version = 1, Entity = new { Priority = "urgent" } });
        Assert.Equal("", await KindsAsync(omar));

        Task ForgetAsync() => server.RunSqlAsync($"""DELETE FROM "Notices" WHERE "UserId" IN ({mona.UserId}, {omar.UserId}, {sara.UserId}, {fan.UserId})""");
    }

    [Fact]
    public async Task A_notice_is_as_closed_as_its_task_at_the_moment_it_is_read()
    {
        using var mona = await server.PersonAsync([.. Employee, TaskCommentPermissions.Internal]);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "عنوان محجوب", AssigneeId = omar.UserId });
        Assert.Contains("عنوان محجوب", await BellAsync(omar), StringComparison.Ordinal);
        Assert.Equal(1, await UnreadAsync(omar));
        // The words are not stored, so a new title is read as it is now.
        await mona.ChangeAsync(task, new { Title = "عنوان أحدث" });
        Assert.Contains("عنوان أحدث", await BellAsync(omar), StringComparison.Ordinal);
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Notices" WHERE "UserId" = {omar.UserId} AND "Values"::text LIKE '%عنوان%'"""));
        await mona.SayAsync(task, "<p>سر</p>", new { IsInternal = true });
        Assert.Equal(1, await UnreadAsync(omar));

        await mona.ChangeAsync(task, new { AssigneeId = (int?)null });
        Assert.Equal(0, await UnreadAsync(omar));
        Assert.DoesNotContain("عنوان", await BellAsync(omar), StringComparison.Ordinal);
        Assert.DoesNotContain("عنوان", await omar.Browser.GetStringAsync(new Uri("/account/notices", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_muted_task_says_only_what_is_meant_for_the_person()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var stranger = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "x", AssigneeId = omar.UserId });
        await server.RunSqlAsync($"""DELETE FROM "Notices" WHERE "UserId" = {omar.UserId}""");
        await omar.OkAsync("Notice/Mute", new { TaskId = task, Mute = true });
        await mona.ChangeAsync(task, new { Priority = "high" });
        await mona.SayAsync(task, "<p>x</p>");
        Assert.Equal("", await KindsAsync(omar));
        await mona.SayAsync(task, "<p>x</p>", new { Mentions = new[] { omar.UserId } });
        Assert.Equal("TaskMentioned", await KindsAsync(omar));
        await omar.OkAsync("Notice/Mute", new { TaskId = task, Mute = false });
        await mona.ChangeAsync(task, new { Priority = "low" });
        Assert.Equal("TaskMentioned TaskPriority", await KindsAsync(omar));
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("Notice/Mute", new { TaskId = task, Mute = true }));
    }

    [Fact]
    public async Task People_hear_that_they_are_in_a_project()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var project = await mona.ProjectAsync(new { Name = Unique("إطلاق"), Members = new[] { new { omar.UserId, Role = "member" } } });
        Assert.Equal(("TaskProject", ""), (await KindsAsync(omar), await KindsAsync(mona)));
        Assert.Contains($"/tasks/projects/{project}", await BellAsync(omar), StringComparison.Ordinal);
        // The project changes and nobody joins.
        await server.RunSqlAsync($"""DELETE FROM "Notices" WHERE "UserId" = {omar.UserId}""");
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Projects" WHERE "ProjectId" = {project}"""), Entity = new { Status = "active" } });
        Assert.Equal("", await KindsAsync(omar));
    }

    [Fact]
    public async Task Quiet_hours_keep_notices_and_bring_them_together()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Asia/Riyadh"));
        await omar.OkAsync("Notice/SaveSettings", new { Settings = Settings(At(-2), At(2)) });
        await server.RunSqlAsync($"""
            UPDATE "Users" SET "Email" = '{omar.Name}@example.com' WHERE "UserId" = {omar.UserId};
            INSERT INTO "NoticeChoices" VALUES ({omar.UserId}, 'TaskAssigned', true, true)
            """);
        foreach (var title in new[] { "أولى", "ثانية" })
            await mona.AddAsync(new { Title = title, AssigneeId = omar.UserId });
        Assert.Equal("", await KindsAsync(omar));

        var (early, late) = (DateTimeOffset.UtcNow.AddMinutes(30), DateTimeOffset.UtcNow.AddHours(3));
        Release(early);
        Assert.Equal("", await KindsAsync(omar));
        Release(late);
        Assert.Equal("TaskAssigned TaskAssigned", await KindsAsync(omar));
        // A second run has nothing left.
        Release(late);
        Assert.Equal(2, await UnreadAsync(omar));

        // Outside of them, also when they go over midnight.
        await omar.OkAsync("Notice/SaveSettings", new { Settings = Settings(At(2), At(-2)) });
        await mona.AddAsync(new { Title = "ثالثة", AssigneeId = omar.UserId });
        Assert.Equal(3, await UnreadAsync(omar));

        string At(int hours) => now.AddHours(hours).ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture);

        void Release(DateTimeOffset at)
        {
            using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
            server.Services.GetRequiredService<TaskNotices>().Release(connection, at);
        }

        static object Settings(string from, string to) => new { TimeZone = "Asia/Riyadh", Morning = "08:00", QuietFrom = from, QuietTo = to, RemindBefore = new[] { 0 } };
    }

    [Fact]
    public async Task Wrong_choices_are_refused_and_everybody_has_their_own()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var visitor = server.Browser();
        foreach (var (code, settings) in new (string, object)[]
        {
            ("InvalidTimeZone", new { TimeZone = "Mars/Base" }), ("WrongTime", new { Morning = "25:00" }), ("WrongQuiet", new { QuietFrom = "22:00" }), ("WrongQuiet", new { QuietFrom = "22:00", QuietTo = "22:00" }),
            ("WrongReminder", new { RemindBefore = new[] { -5 } }), ("TooManyReminders", new { RemindBefore = new[] { 1, 2, 3, 4, 5, 6 } }), ("WrongDays", new { OverdueEvery = 0 }), ("WrongDays", new { WeeklyDay = 8 }),
        })
            Assert.Equal(code, await mona.RefusedAsync("Notice/SaveSettings", new { Settings = settings }));
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Africa/Cairo", Morning = "09:15", Daily = true, WeeklyDay = 7, RemindBefore = Reminded } });
        var saved = (await mona.OkAsync("Notice/Settings", new { })).GetProperty("Settings");
        Assert.Equal(("Africa/Cairo", "09:15", "True", 7), (saved.Text("TimeZone"), saved.Text("Morning"), saved.Text("Daily"), saved.Number("WeeklyDay")));
        Assert.Null((await omar.OkAsync("Notice/Settings", new { })).GetProperty("Settings").Text("TimeZone"));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Notice/SetEscalation", new { Days = 3 }));
        using var closed = await AdminServer.CallAsync(visitor, "/Services/Tasks/Notice/Settings", "{}");
        Assert.NotEqual(HttpStatusCode.OK, closed.StatusCode);
    }

    private Task<string> KindsAsync(Colleague person) => server.Database.ReadAsync<string>($"""SELECT COALESCE(string_agg("Kind", ' ' ORDER BY "NoticeId"), '') FROM "Notices" WHERE "UserId" = {person.UserId}""")!;

    private static async Task<string> BellAsync(Colleague person) => WebUtility.HtmlDecode(await person.Browser.GetStringAsync(new Uri("/account/notices/latest", UriKind.Relative), TestContext.Current.CancellationToken));

    private static async Task<int> UnreadAsync(Colleague person)
    {
        using var answer = await person.GetAsync("/account/notices/latest");
        return int.Parse(answer.Headers.GetValues("X-Unread").Single(), System.Globalization.CultureInfo.InvariantCulture);
    }
}
