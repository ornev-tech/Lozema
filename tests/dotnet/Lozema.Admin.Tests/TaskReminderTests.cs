using System.Globalization;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-10.2: reminders at the right moment of the person, and only once. The clock is given, so no test waits.</summary>
public sealed class TaskReminderTests(AdminServer server)
{
    private static readonly int[] DayBefore = [0, 1440], AtOnce = [0], HalfAnHour = [30];

    [Fact]
    public async Task A_day_is_the_day_of_the_person()
    {
        using var mona = await server.PersonAsync(Employee);
        using var cairo = await server.PersonAsync(Employee);
        using var tokyo = await server.PersonAsync(Employee);
        await cairo.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Africa/Cairo", Morning = "09:00", RemindBefore = DayBefore } });
        await tokyo.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Asia/Tokyo", Morning = "07:00", RemindBefore = AtOnce } });
        await mona.AddAsync(new { Title = "تقرير", DueDate = "2027-01-20", AssigneeId = cairo.UserId, AssigneeIds = new[] { tokyo.UserId } });
        await ForgetAsync(cairo, tokyo, mona);
        // Tokyo 07:00 is 22:00 UTC of the day before. Cairo 09:00 is 07:00 UTC, and a day before that as well.
        Assert.Equal(("", ""), await SaidAsync("2027-01-19T06:59", cairo, tokyo));
        Assert.Equal(("TaskDueSoon", ""), await SaidAsync("2027-01-19T07:00", cairo, tokyo));
        Assert.Equal(("", ""), await SaidAsync("2027-01-19T21:59", cairo, tokyo));
        Assert.Equal(("", "TaskDueSoon"), await SaidAsync("2027-01-19T22:00", cairo, tokyo));
        Assert.Equal(("TaskDueSoon", ""), await SaidAsync("2027-01-20T07:00", cairo, tokyo));
        // Overdue on the morning after, once.
        Assert.Equal(("", "TaskOverdue"), await SaidAsync("2027-01-20T22:00", cairo, tokyo));
        Assert.Equal(("TaskOverdue", ""), await SaidAsync("2027-01-21T07:00", cairo, tokyo));
        Assert.Equal(("", ""), await SaidAsync("2027-01-22T07:00", cairo, tokyo));
        // The owner gave it away and is not reminded.
        Assert.Equal("", await KindsAsync(mona));
    }

    [Fact]
    public async Task A_task_with_a_time_is_a_moment_and_an_overdue_one_comes_again_as_chosen()
    {
        using var mona = await server.PersonAsync(Employee);
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Asia/Riyadh", Morning = "08:00", RemindBefore = HalfAnHour, OverdueEvery = 2 } });
        var task = await mona.AddAsync(new { Title = "اجتماع", DueDate = "2027-02-10", DueTime = "15:00", TimeZone = "Europe/Berlin" });
        // 15:00 in Berlin is 14:00 UTC, and 17:00 in Riyadh.
        Assert.Equal("", await SaidAsync("2027-02-10T13:29", mona));
        Assert.Equal("TaskDueSoon", await SaidAsync("2027-02-10T13:30", mona));
        Assert.Contains("2027-02-10 17:00", await server.Database.ReadAsync<string>($"""SELECT "Values"::text FROM "Notices" WHERE "UserId" = {mona.UserId}"""), StringComparison.Ordinal);
        await ForgetAsync(mona);
        var mornings = new List<string>();
        for (var day = 10; day <= 16; day++)
            mornings.Add(await SaidAsync($"2027-02-{day}T05:00", mona));
        Assert.Equal(["", "TaskOverdue", "", "TaskOverdue", "", "TaskOverdue", ""], mornings);
        // Finished, muted or put away: silence.
        await mona.OkAsync("Notice/Mute", new { TaskId = task, Mute = true });
        Assert.Equal("", await SaidAsync("2027-02-17T05:00", mona));
        await mona.OkAsync("Notice/Mute", new { TaskId = task, Mute = false });
        await mona.ChangeAsync(task, new { StatusId = await server.StatusOfAsync("done") });
        Assert.Equal("", await SaidAsync("2027-02-17T05:00", mona));
        await mona.ChangeAsync(task, new { StatusId = await server.StatusOfAsync("todo") });
        Assert.Equal("TaskOverdue", await SaidAsync("2027-02-17T05:00", mona));
        await ForgetAsync(mona);
        await mona.OkAsync("Task/Archive", new { TaskIds = new[] { task } });
        Assert.Equal("", await SaidAsync("2027-02-19T05:00", mona));
    }

    [Fact]
    public async Task Own_reminders_are_private_and_take_the_place_of_the_usual_one()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "x", DueDate = "2027-03-10", AssigneeId = omar.UserId });
        await omar.OkAsync("Reminder/Add", new { TaskId = task, Reminder = new { MinutesBefore = 0 } });
        await omar.OkAsync("Reminder/Add", new { TaskId = task, Reminder = new { MinutesBefore = -120 } });
        await omar.OkAsync("Reminder/Add", new { TaskId = task, Reminder = new { NextDate = "2027-03-05T10:00:00Z", RepeatDays = 2 } });
        // The same again is one.
        var own = (await omar.OkAsync("Reminder/Add", new { TaskId = task, Reminder = new { MinutesBefore = 0 } })).List("Reminders");
        Assert.Equal(3, own.Count);
        Assert.Empty((await mona.OkAsync("Reminder/List", new { TaskId = task })).List("Reminders"));
        await ForgetAsync(omar);
        Assert.Equal("TaskReminder", await SaidAsync("2027-03-05T10:00", omar));
        Assert.Equal("", await SaidAsync("2027-03-06T10:00", omar));
        // A server that was off: once, and the next one is in the future.
        Assert.Equal("TaskReminder", await SaidAsync("2027-03-09T12:00", omar));
        Assert.Equal("2027-03-11", await server.Database.ReadAsync<string>($"""SELECT to_char("NextDate" AT TIME ZONE 'UTC', 'YYYY-MM-DD') FROM "TaskReminders" WHERE "UserId" = {omar.UserId} AND "NextDate" IS NOT NULL"""));
        Assert.Equal("TaskReminder", await SaidAsync("2027-03-10T06:00", omar));
        Assert.Equal("TaskReminder", await SaidAsync("2027-03-10T08:00", omar));
        // Nobody takes away a reminder of somebody else, and it ends with the access.
        await mona.OkAsync("Reminder/Remove", new { ReminderId = own[0].Number("ReminderId") });
        Assert.Equal(3, (await omar.OkAsync("Reminder/List", new { TaskId = task })).List("Reminders").Count);
        await mona.ChangeAsync(task, new { AssigneeId = (int?)null });
        await ForgetAsync(omar);
        Assert.Equal("", await SaidAsync("2027-03-11T10:00", omar));

        foreach (var (code, wish) in new (string, object)[]
        {
            ("WrongReminder", new { }), ("WrongReminder", new { MinutesBefore = 50_000 }), ("WrongReminder", new { NextDate = "2020-01-01T00:00:00Z" }), ("WrongReminder", new { MinutesBefore = 5, NextDate = "2027-01-01T00:00:00Z" }),
            ("WrongDays", new { MinutesBefore = 5, RepeatDays = 1 }), ("EntityNotFound", new { MinutesBefore = 5 }),
        })
            Assert.Equal(code, await omar.RefusedAsync("Reminder/Add", new { TaskId = task, Reminder = wish }));
        for (var i = 0; i < TaskReminders.MostOfTask; i++)
            await mona.OkAsync("Reminder/Add", new { TaskId = task, Reminder = new { MinutesBefore = i } });
        Assert.Equal("TooManyReminders", await mona.RefusedAsync("Reminder/Add", new { TaskId = task, Reminder = new { MinutesBefore = 99 } }));
    }

    [Fact]
    public async Task Summaries_say_how_much_there_is_and_replace_many_single_notices()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        // 2027-04-05 is a Monday.
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { Daily = true, WeeklyDay = 1, RemindBefore = Array.Empty<int>() } });
        foreach (var day in new[] { "2027-04-04", "2027-04-05", "2027-04-05", "2027-04-09", "2027-05-09" })
            await mona.AddAsync(new { Title = day, DueDate = day });
        Assert.Equal("TaskDaily TaskWeekly", await SaidAsync("2027-04-05T06:00", mona));
        Assert.Equal("""["2", "1"] ["3", "1", "0"]""", await server.Database.ReadAsync<string>($"""SELECT string_agg("Values"::text, ' ' ORDER BY "NoticeId") FROM "Notices" WHERE "UserId" = {mona.UserId}"""));
        await ForgetAsync(mona);
        Assert.Equal("TaskDaily", await SaidAsync("2027-04-06T06:00", mona));

        // Somebody without a summary who would get six at once.
        for (var i = 0; i < 6; i++)
            await omar.AddAsync(new { Title = "x", DueDate = "2027-04-04" });
        Assert.Equal("TaskDaily", await SaidAsync("2027-04-05T06:00", omar));
    }

    [Fact]
    public async Task The_manager_hears_of_what_stays_overdue_only_when_the_company_wants_it()
    {
        // The setting holds for the whole server.
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var admin = await own.AdministratorAsync();
        using var chief = await own.PersonAsync(Employee);
        using var mona = await own.PersonAsync(Employee);
        var project = await chief.ProjectAsync(new { Members = new[] { new { mona.UserId, Role = "member" } } });
        await chief.AddAsync(new { Title = "x", ProjectId = project, AssigneeId = mona.UserId, DueDate = "2027-06-01" });
        // One that the manager does not see says nothing, and would not be read either.
        await mona.AddAsync(new { Title = "x", ProjectId = project, Visibility = "private", DueDate = "2027-06-01" });
        await own.RunSqlAsync("""DELETE FROM "Notices" """);
        Assert.Equal("", await SaidAsync(own, "2027-06-04T05:00", chief));
        await admin.OkAsync("Notice/SetEscalation", new { Days = 3 });
        Assert.Equal("TaskEscalated", await SaidAsync(own, "2027-06-04T05:00", chief));
        await own.RunSqlAsync("""DELETE FROM "Notices" """);
        Assert.Equal("", await SaidAsync(own, "2027-06-05T05:00", chief));
    }

    [Fact]
    public async Task Without_a_choice_the_device_counts_then_the_company_then_Cairo()
    {
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var admin = await own.AdministratorAsync();
        using var mona = await own.PersonAsync(Employee);
        await mona.AddAsync(new { Title = "x", DueDate = "2027-01-20" });
        // 08:00 in Cairo, Riyadh, Tokyo and Berlin.
        Assert.Equal(("Africa/Cairo", "TaskDueSoon"), await ZoneAsync("2027-01-20T06:00"));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Notice/SetCompanyZone", new { TimeZone = "Asia/Riyadh" }));
        await admin.OkAsync("Notice/SetCompanyZone", new { TimeZone = "Asia/Riyadh" });
        Assert.Equal(("Asia/Riyadh", "TaskDueSoon"), await ZoneAsync("2027-01-20T05:00"));
        await mona.OkAsync("Notice/See", new { TimeZone = "Asia/Tokyo" });
        Assert.Equal(("Asia/Tokyo", "TaskDueSoon"), await ZoneAsync("2027-01-19T23:00"));
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { Morning = "08:00", RemindBefore = AtOnce } });
        Assert.Equal(("Asia/Tokyo", "TaskDueSoon"), await ZoneAsync("2027-01-19T23:00"));
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Europe/Berlin", Morning = "08:00", RemindBefore = AtOnce } });
        Assert.Equal(("Europe/Berlin", "TaskDueSoon"), await ZoneAsync("2027-01-20T07:00"));
        Assert.Equal("InvalidTimeZone", await mona.RefusedAsync("Notice/See", new { TimeZone = "Moon" }));

        async Task<(string?, string)> ZoneAsync(string at) => ((await mona.OkAsync("Notice/Settings", new { })).Text("ZoneNow"), await SaidAsync(own, at, mona));
    }

    [Fact]
    public async Task Two_servers_at_once_and_a_second_run_remind_once()
    {
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var mona = await own.PersonAsync(Employee);
        var soon = DateTimeOffset.UtcNow.AddHours(-1);
        var task = await mona.AddAsync(new { Title = "x", Visibility = "company" });
        await own.RunSqlAsync($"""
            INSERT INTO "TaskClocks" VALUES ('reminders', '{soon:O}') ON CONFLICT ("Key") DO UPDATE SET "LookedDate" = excluded."LookedDate";
            UPDATE "Tasks" SET "DueDate" = (now() AT TIME ZONE 'UTC' - interval '30 minutes')::date, "DueTime" = to_char(now() AT TIME ZONE 'UTC' - interval '30 minutes', 'HH24:MI'), "TimeZone" = 'UTC' WHERE "TaskId" = {task}
            """);
        await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => Task.Run(() => Look(own), TestContext.Current.CancellationToken)));
        Look(own);
        Assert.Equal("TaskDueSoon", await KindsAsync(own, mona));

        // A look whose transaction is undone has not happened.
        await own.RunSqlAsync($"""UPDATE "TaskClocks" SET "LookedDate" = '{soon:O}'; DELETE FROM "Notices" """);
        Look(own, commit: false);
        Assert.Equal("", await KindsAsync(own, mona));
        Look(own);
        Assert.Equal("TaskDueSoon", await KindsAsync(own, mona));

        static void Look(AdminServer server, bool commit = true)
        {
            using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
            using var work = new UnitOfWork(connection);
            server.Services.GetRequiredService<TaskReminders>().Look(work);
            if (commit)
                work.Commit();
        }
    }

    private async Task<(string, string)> SaidAsync(string at, Colleague first, Colleague second)
    {
        await ForgetAsync(first, second);
        return (await SaidAsync(at, first), await KindsAsync(second));
    }

    private Task ForgetAsync(params Colleague[] people) => server.RunSqlAsync($"""DELETE FROM "Notices" WHERE "UserId" IN ({string.Join(',', people.Select(one => one.UserId))})""");

    private Task<string> SaidAsync(string at, Colleague person) => SaidAsync(server, at, person);

    /// <summary>What a person gets from a look at one minute, which is given in UTC.</summary>
    private static async Task<string> SaidAsync(AdminServer server, string at, Colleague person)
    {
        await server.RunSqlAsync($"""DELETE FROM "Notices" WHERE "UserId" = {person.UserId}""");
        var to = DateTimeOffset.Parse(at + "Z", CultureInfo.InvariantCulture);
        using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default"))
        using (var work = new UnitOfWork(connection))
        {
            server.Services.GetRequiredService<TaskReminders>().Between(work, to.AddMinutes(-1), to);
            work.Commit();
        }
        return await KindsAsync(server, person);
    }

    private Task<string> KindsAsync(Colleague person) => KindsAsync(server, person);

    private static Task<string> KindsAsync(AdminServer server, Colleague person) =>
        server.Database.ReadAsync<string>($"""SELECT COALESCE(string_agg("Kind", ' ' ORDER BY "NoticeId"), '') FROM "Notices" WHERE "UserId" = {person.UserId}""")!;
}
