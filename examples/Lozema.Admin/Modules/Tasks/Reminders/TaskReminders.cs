using System.Data;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Notices;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Tasks;

/// <summary>A reminder that a person set for themselves. Nobody else sees it.</summary>
public sealed class TaskReminder
{
    public int ReminderId { get; set; }
    /// <summary>Before the task is due, below zero for after it. Null for a moment.</summary>
    public int? MinutesBefore { get; set; }
    public DateTime? NextDate { get; set; }
    /// <summary>A moment that comes again after so many days.</summary>
    public int? RepeatDays { get; set; }
}

/// <summary>
/// TM-10.2. Looks at the clock and reminds. Each look covers the time since the last one, and the mark of how far it came moves in the same
/// transaction as the notices, under a lock. So two servers, or a run that fails and starts again, remind once.
/// <para>A task with a time is due at that moment. A task with only a day is due on the morning of that day where the person is, and it is
/// overdue on the morning after.</para>
/// </summary>
public sealed class TaskReminders(TaskNotices notices, NoticeStore store, TaskDesk desk, ITextLocalizer texts, TimeProvider clock)
{
    public const int MostOfTask = 10;
    /// <summary>Whoever has more overdue tasks gets one summary instead of so many notices.</summary>
    private const int MostOverdue = 5;
    private const string ClockKey = "reminders";
    /// <summary>A server that stood still for longer does not send what nobody needs any more.</summary>
    private static readonly TimeSpan Longest = TimeSpan.FromDays(1);

    private sealed class Found
    {
        public int UserId { get; set; }
        public int TaskId { get; set; }
        public string Kind { get; set; } = "";
        public string Value { get; set; } = "";
    }

    private sealed class Fired
    {
        public int UserId { get; set; }
        public int TaskId { get; set; }
        public int CompanyId { get; set; }
    }

    private sealed class Counted
    {
        public int UserId { get; set; }
        public bool Daily { get; set; }
        public bool Weekly { get; set; }
        public int Today { get; set; }
        public int Overdue { get; set; }
        public int Week { get; set; }
        public int Completed { get; set; }
    }

    /// <summary>Everybody with the right to see tasks, where they are, and the day whose morning came last there.</summary>
    private static readonly string People = $"""
        people AS (
            SELECT p.*, ("LastDay" + "Morning") AT TIME ZONE "Zone" > @from AS "IsMorning" FROM (
                SELECT p.*, (@to AT TIME ZONE "Zone")::date - CASE WHEN (@to AT TIME ZONE "Zone")::time < "Morning" THEN 1 ELSE 0 END AS "LastDay" FROM (
                    SELECT u."UserId", {TaskNotices.ZoneOf("u.\"UserId\"")} AS "Zone", COALESCE(s."Morning", '{TaskNoticeSettings.FirstMorning}')::time AS "Morning",
                        COALESCE(s."RemindBefore", ARRAY[0]) AS "Before", s."OverdueEvery" AS "Every", COALESCE(s."Daily", false) AS "Daily", s."WeeklyDay"
                    FROM unnest(@view) u("UserId") LEFT JOIN "TaskNoticeSettings" s USING ("UserId")) p) p)
        """;

    /// <summary>Open tasks with a day, and who works on each: the assigned people, or its owner when there are none.</summary>
    private static readonly string Work = $"""
        open AS (
            SELECT t.* FROM "Tasks" t LEFT JOIN "Projects" p USING ("ProjectId")
            WHERE t."DueDate" IS NOT NULL AND t."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND t."ArchivedDate" IS NULL AND p."ArchivedDate" IS NULL),
        work AS (
            SELECT t."TaskId", t."AssigneeId" AS "UserId" FROM open t WHERE t."AssigneeId" IS NOT NULL
            UNION SELECT t."TaskId", m."UserId" FROM open t JOIN "TaskPeople" m USING ("TaskId") WHERE m."Role" = '{TaskPersonRole.Assignee}'
            UNION SELECT t."TaskId", t."OwnerId" FROM open t WHERE t."AssigneeId" IS NULL AND NOT EXISTS (SELECT 1 FROM "TaskPeople" m WHERE m."TaskId" = t."TaskId" AND m."Role" = '{TaskPersonRole.Assignee}'))
        """;

    /// <summary>The day on which a task "t" is due for a person "p", and the moment.</summary>
    private const string DueDay = """COALESCE((t."DueAt" AT TIME ZONE p."Zone")::date, t."DueDate")""", DueMoment = """COALESCE(t."DueAt", (t."DueDate" + p."Morning") AT TIME ZONE p."Zone")""";
    private const string DueText = """CASE WHEN t."DueAt" IS NULL THEN to_char(t."DueDate", 'YYYY-MM-DD') ELSE to_char(t."DueAt" AT TIME ZONE p."Zone", 'YYYY-MM-DD HH24:MI') END""";

    /// <summary>Looks at the time since the last look. The number of notices.</summary>
    public int Look(IUnitOfWork uow)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var now = clock.GetUtcNow();
        // The first look ever begins now, so an update of the application does not remind of the past.
        uow.Connection.Execute("""INSERT INTO "TaskClocks" ("Key", "LookedDate") VALUES (@key, @now) ON CONFLICT DO NOTHING""", new { key = ClockKey, now });
        var last = new DateTimeOffset(DateTime.SpecifyKind(uow.Connection.Query<DateTime>("""SELECT "LookedDate" FROM "TaskClocks" WHERE "Key" = @key FOR UPDATE""", new { key = ClockKey }).Single(), DateTimeKind.Utc));
        if (last >= now)
            return 0;
        var told = Between(uow, last > now - Longest ? last : now - Longest, now);
        uow.Connection.Execute("""UPDATE "TaskClocks" SET "LookedDate" = @now WHERE "Key" = @key""", new { key = ClockKey, now });
        return told;
    }

    /// <summary>Everything that became due after <paramref name="from"/> and not later than <paramref name="to"/>. <see cref="Look"/> knows both.</summary>
    public int Between(IUnitOfWork uow, DateTimeOffset from, DateTimeOffset to)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var connection = uow.Connection;
        var view = store.PeopleWith(connection, TaskPermissions.View).ToArray();
        // Own reminders first: whoever asked for one does not need the usual one as well.
        var own = Own(connection, view, from, to);
        var said = own.Select(one => (one.UserId, one.TaskId)).ToHashSet();
        var found = connection.Query<Found>($"""
            WITH {People}, {Work}
            SELECT p."UserId", t."TaskId", '{TaskNoticeKinds.DueSoon}' AS "Kind", {DueText} AS "Value" FROM work w JOIN open t USING ("TaskId") JOIN people p USING ("UserId")
            WHERE t."DueDate" BETWEEN @from::date - 2 AND @to::date + 33 AND NOT EXISTS (SELECT 1 FROM "TaskMutes" m WHERE m."TaskId" = t."TaskId" AND m."UserId" = p."UserId")
                AND EXISTS (SELECT 1 FROM unnest(p."Before") b(n) WHERE {DueMoment} - make_interval(mins => b.n) > @from AND {DueMoment} - make_interval(mins => b.n) <= @to)
            UNION ALL
            SELECT p."UserId", t."TaskId", '{TaskNoticeKinds.Overdue}', {DueText} FROM work w JOIN open t USING ("TaskId") JOIN people p USING ("UserId")
            WHERE p."IsMorning" AND p."LastDay" > {DueDay} AND (p."LastDay" = {DueDay} + 1 OR (p."LastDay" - {DueDay} - 1) % p."Every" = 0)
                AND NOT EXISTS (SELECT 1 FROM "TaskMutes" m WHERE m."TaskId" = t."TaskId" AND m."UserId" = p."UserId")
            ORDER BY 1, 4, 2
            """, new { view, from, to }).Where(one => !said.Contains((one.UserId, one.TaskId))).ToList();
        found.AddRange(Escalated(connection, view, from, to));

        var summaries = Summaries(connection, view, from, to, [.. found.Where(one => one.Kind == TaskNoticeKinds.Overdue).GroupBy(one => one.UserId).Where(all => all.Count() > MostOverdue).Select(all => all.Key)]);
        found.RemoveAll(one => one.Kind == TaskNoticeKinds.Overdue && summaries.TryGetValue(one.UserId, out var all) && all.Exists(wish => wish.Kind == TaskNoticeKinds.Daily));

        foreach (var person in own.GroupBy(one => one.UserId))
            notices.Tell(connection, person.Key, [.. person.Select(one => TaskNotices.About(one.TaskId, TaskNoticeKinds.Reminder))], evenInQuiet: true);
        var byPerson = found.ToLookup(one => one.UserId, one => TaskNotices.About(one.TaskId, one.Kind, one.Value));
        var count = own.Count;
        foreach (var userId in byPerson.Select(one => one.Key).Union(summaries.Keys).Order())
        {
            NoticeWish[] wishes = [.. summaries.GetValueOrDefault(userId) ?? [], .. byPerson[userId]];
            notices.Tell(connection, userId, wishes);
            count += wishes.Length;
        }
        return count;
    }

    private List<Fired> Own(IDbConnection connection, int[] view, DateTimeOffset from, DateTimeOffset to)
    {
        var fired = connection.Query<Fired>($"""
            WITH {People}, {Work}
            SELECT DISTINCT r."UserId", r."TaskId", t."CompanyId" FROM "TaskReminders" r JOIN open t USING ("TaskId") JOIN people p USING ("UserId")
            WHERE r."MinutesBefore" IS NOT NULL AND {DueMoment} - make_interval(mins => r."MinutesBefore") > @from AND {DueMoment} - make_interval(mins => r."MinutesBefore") <= @to
            """, new { view, from, to }).ToList();
        // A chosen moment that passed is taken away, or moves on by whole days on the clock of the person.
        fired.AddRange(connection.Query<Fired>($"""
            WITH due AS (SELECT * FROM "TaskReminders" WHERE "NextDate" <= @to FOR UPDATE),
            zones AS (SELECT d.*, {TaskNotices.ZoneOf("d.\"UserId\"")} AS "Zone" FROM due d),
            gone AS (DELETE FROM "TaskReminders" r USING due d WHERE r."ReminderId" = d."ReminderId" AND d."RepeatDays" IS NULL),
            moved AS (UPDATE "TaskReminders" r SET "NextDate" = (SELECT min(x) FROM (
                    SELECT ((d."NextDate" AT TIME ZONE d."Zone") + make_interval(days => d."RepeatDays" * n)) AT TIME ZONE d."Zone" AS x
                    FROM generate_series(1, 2 + (EXTRACT(epoch FROM @to - d."NextDate") / 86400 / d."RepeatDays")::int) n) x WHERE x > @to)
                FROM zones d WHERE r."ReminderId" = d."ReminderId" AND d."RepeatDays" IS NOT NULL)
            SELECT DISTINCT d."UserId", d."TaskId", t."CompanyId" FROM due d JOIN "Tasks" t USING ("TaskId")
            WHERE t."ArchivedDate" IS NULL AND t."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}')
            """, new { to }));
        // Whoever no longer sees the task is not reminded of it.
        return [.. fired.DistinctBy(one => (one.UserId, one.TaskId)).GroupBy(one => (one.TaskId, one.CompanyId))
            .SelectMany(task => notices.Seeing(connection, task.Key.CompanyId, task.Key.TaskId, task.Select(one => one.UserId)).Select(id => new Fired { UserId = id, TaskId = task.Key.TaskId }))];
    }

    private List<Found> Escalated(IDbConnection connection, int[] view, DateTimeOffset from, DateTimeOffset to)
    {
        var found = connection.Query<Found>($"""
            WITH {People}, {Work}
            SELECT p."UserId", t."TaskId", '{TaskNoticeKinds.Escalated}' AS "Kind", {DueText} AS "Value"
            FROM "TaskNoticePolicies" c JOIN open t USING ("CompanyId") JOIN "Projects" o USING ("ProjectId") JOIN people p ON p."UserId" = COALESCE(o."ManagerId", o."OwnerId")
            WHERE p."IsMorning" AND p."LastDay" = {DueDay} + c."EscalateAfter" AND NOT EXISTS (SELECT 1 FROM work w WHERE w."TaskId" = t."TaskId" AND w."UserId" = p."UserId") ORDER BY 1, 2
            """, new { view, from, to }).ToList();
        return [.. found.Where(one => notices.Seeing(connection, CompanyRow.FirstId, one.TaskId, [one.UserId]).Count > 0)];
    }

    /// <summary>For whoever wants a summary, and for whoever would get too many notices this morning.</summary>
    private static Dictionary<int, List<NoticeWish>> Summaries(IDbConnection connection, int[] view, DateTimeOffset from, DateTimeOffset to, int[] tooMany) => connection.Query<Counted>($"""
        WITH {People}, {Work}, asked AS (
            SELECT p.*, p."Daily" OR p."UserId" = ANY(@tooMany) AS "IsDaily", COALESCE(p."WeeklyDay" = EXTRACT(isodow FROM p."LastDay"), false) AS "IsWeekly" FROM people p WHERE p."IsMorning")
        SELECT p."UserId", p."IsDaily" AS "Daily", p."IsWeekly" AS "Weekly", count(*) FILTER (WHERE {DueDay} = p."LastDay")::int AS "Today", count(*) FILTER (WHERE {DueDay} < p."LastDay")::int AS "Overdue",
            count(*) FILTER (WHERE {DueDay} BETWEEN p."LastDay" AND p."LastDay" + 6)::int AS "Week",
            CASE WHEN p."IsWeekly" THEN (SELECT count(*)::int FROM "Tasks" d WHERE COALESCE(d."AssigneeId", d."OwnerId") = p."UserId" AND d."State" = '{TaskState.Done}' AND d."CompletedDate" > @to - interval '7 days') ELSE 0 END AS "Completed"
        FROM asked p LEFT JOIN work w USING ("UserId") LEFT JOIN open t USING ("TaskId") WHERE p."IsDaily" OR p."IsWeekly"
        GROUP BY p."UserId", p."IsDaily", p."IsWeekly"
        """, new { view, from, to, tooMany }).ToDictionary(one => one.UserId, one =>
        {
            var wishes = new List<NoticeWish>();
            // An empty day is no news.
            if (one.Daily && one.Today + one.Overdue > 0)
                wishes.Add(new(TaskNoticeKinds.Daily, "/tasks", [Text(one.Today), Text(one.Overdue)]));
            if (one.Weekly && one.Week + one.Overdue + one.Completed > 0)
                wishes.Add(new(TaskNoticeKinds.Weekly, "/tasks", [Text(one.Week), Text(one.Overdue), Text(one.Completed)]));
            return wishes;
        });

    /// <summary>Only the person's own.</summary>
    public IReadOnlyList<TaskReminder> Of(IDbConnection connection, TaskActor actor, int taskId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        desk.Seen(connection, actor, taskId, null);
        return [.. connection.Query<TaskReminder>("""
            SELECT "ReminderId", "MinutesBefore", "NextDate", "RepeatDays" FROM "TaskReminders" WHERE "TaskId" = @taskId AND "UserId" = @UserId ORDER BY "MinutesBefore" DESC NULLS LAST, "NextDate"
            """, new { taskId, actor.UserId }).Select(one =>
            {
                one.NextDate = one.NextDate is { } next ? DateTime.SpecifyKind(next, DateTimeKind.Utc) : null;
                return one;
            })];
    }

    /// <summary>Putting something off is a reminder at a later moment.</summary>
    public void Add(IUnitOfWork uow, TaskActor actor, int taskId, TaskReminder wish)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var now = clock.GetUtcNow().UtcDateTime;
        var next = wish.NextDate?.ToUniversalTime();
        if ((wish.MinutesBefore is null) == (next is null) || Math.Abs((long)(wish.MinutesBefore ?? 0)) > TaskNoticeSettings.MostMinutes || next <= now || next > now.AddYears(5))
            throw Refuse("WrongReminder", nameof(wish.NextDate), TaskNoticeTexts.WrongReminder);
        if (wish.RepeatDays is < 1 or > 366 || (wish.RepeatDays is not null && next is null))
            throw Refuse("WrongDays", nameof(wish.RepeatDays), TaskNoticeTexts.WrongDays, 1, 366);
        desk.Seen(uow.Connection, actor, taskId, null);
        uow.Connection.Execute("SELECT pg_advisory_xact_lock(hashtext('TaskReminders'), @UserId)", new { actor.UserId });
        uow.Connection.Execute("""
            INSERT INTO "TaskReminders" ("TaskId", "UserId", "MinutesBefore", "NextDate", "RepeatDays") VALUES (@taskId, @UserId, @MinutesBefore, @next, @RepeatDays) ON CONFLICT DO NOTHING
            """, new { taskId, actor.UserId, wish.MinutesBefore, next, wish.RepeatDays });
        if (uow.Connection.Query<int>("""SELECT count(*)::int FROM "TaskReminders" WHERE "TaskId" = @taskId AND "UserId" = @UserId""", new { taskId, actor.UserId }).Single() > MostOfTask)
            throw Refuse("TooManyReminders", null, TaskNoticeTexts.TooManyReminders, MostOfTask);
    }

    public static void Remove(IDbConnection connection, TaskActor actor, int reminderId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        connection.Execute("""DELETE FROM "TaskReminders" WHERE "ReminderId" = @reminderId AND "UserId" = @UserId""", new { reminderId, actor.UserId });
    }

    private static string Text(int number) => number.ToString(CultureInfo.InvariantCulture);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] values) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), values));
}

/// <summary>Watches the clock for reminders, and lets out what waited for the end of quiet hours.</summary>
public sealed class TaskReminderJob(TaskReminders reminders, TaskNotices notices, ISqlConnections connections, TimeProvider clock) : IJob
{
    public string Key => "task-reminders";
    public LocalText Name => TaskNoticeTexts.Job;
    public LocalText About => TaskNoticeTexts.JobAbout;
    public LocalText Result => TaskNoticeTexts.JobResult;
    public TimeSpan Every => TimeSpan.FromMinutes(1);

    public Task<int> RunAsync(CancellationToken cancellationToken)
    {
        using var connection = connections.NewFor<TaskRow>();
        using var work = new UnitOfWork(connection);
        var told = reminders.Look(work) + notices.Release(connection, clock.GetUtcNow());
        work.Commit();
        return Task.FromResult(told);
    }
}
