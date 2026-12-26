using System.Data;
using System.Text.Json;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

/// <summary>How a person wants to hear about tasks. Which kinds, and whether by email, stands with all other notices in <see cref="NoticeStore"/>.</summary>
public sealed class TaskNoticeSettings
{
    /// <summary>The last resort, see <see cref="TaskNotices.ZoneOf"/>.</summary>
    public const string FirstZone = "Africa/Cairo";
    public const string FirstMorning = "08:00";
    public const int MostMinutes = 44_640, MostOffsets = 5, MostDays = 30;

    /// <summary>Null when the person leaves it to their device.</summary>
    public string? TimeZone { get; set; }
    /// <summary>When a day begins: reminders of tasks without a time, overdue tasks and summaries.</summary>
    public string Morning { get; set; } = FirstMorning;
    public string? QuietFrom { get; set; }
    public string? QuietTo { get; set; }
    /// <summary>In minutes. 0 is the moment itself, and for a task without a time the morning of its day.</summary>
    public IReadOnlyList<int> RemindBefore { get; set; } = [0];
    /// <summary>In days. Null names an overdue task once.</summary>
    public int? OverdueEvery { get; set; }
    public bool Daily { get; set; }
    /// <summary>From 1 for Monday to 7 for Sunday, or null for no weekly summary.</summary>
    public int? WeeklyDay { get; set; }
}

/// <summary>
/// TM-10.1 and TM-10.3. The one place that tells people about tasks. It leaves out whoever does not see the task, keeps what comes during
/// the quiet hours of a person, and stores keys, so that a title is read only with the rights of the reader.
/// </summary>
public sealed class TaskNotices(NoticeStore store, TaskActors actors, AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    public const int LongestEscalation = 90;

    /// <summary>
    /// In SQL, the zone of a person: what they chose, or where their device was last, or that of the company.
    /// </summary>
    /// <param name="userId">An expression with their key.</param>
    internal static string ZoneOf(string userId) => $"""
        COALESCE((SELECT z."TimeZone" FROM "TaskNoticeSettings" z WHERE z."UserId" = {userId}), (SELECT z."TimeZone" FROM "TaskZones" z WHERE z."UserId" = {userId}),
            (SELECT z."TimeZone" FROM "TaskNoticePolicies" z WHERE z."CompanyId" = {Settings.CompanyRow.FirstId}), '{TaskNoticeSettings.FirstZone}')
        """;

    public static string ZoneOf(IDbConnection connection, int userId) => connection.Query<string>($"SELECT {ZoneOf("@userId")}", new { userId }).Single();

    /// <summary>Notes where the device of a person is.</summary>
    public static void See(IDbConnection connection, int userId, string? zone) => connection.Execute("""
        INSERT INTO "TaskZones" ("UserId", "TimeZone") VALUES (@userId, @zone) ON CONFLICT ("UserId") DO UPDATE SET "TimeZone" = excluded."TimeZone" WHERE "TaskZones"."TimeZone" <> excluded."TimeZone"
        """, new { userId, zone = ReaderZone.Of(zone).Id });

    private sealed class Quiet
    {
        public string TimeZone { get; set; } = "";
        public string? QuietFrom { get; set; }
        public string? QuietTo { get; set; }
    }

    private sealed class Held
    {
        public int UserId { get; set; }
        public string Kind { get; set; } = "";
        public string Values { get; set; } = "";
        public string? Address { get; set; }
        public string? Subject { get; set; }
        public int? SubjectId { get; set; }
    }

    public static string AddressOf(int taskId) => $"/tasks/{taskId}";
    public static string AddressOfProject(int projectId) => $"/tasks/projects/{projectId}";

    public static NoticeWish About(int taskId, string kind, params string[] values) => new(kind, AddressOf(taskId), values, TaskSubject.Named, taskId);

    /// <summary>Those of these people who see the task, or its internal notes.</summary>
    public IReadOnlyList<int> Seeing(IDbConnection connection, int companyId, int taskId, IEnumerable<int> userIds, bool isInternal = false)
    {
        var asked = userIds.Distinct().ToList();
        if (asked.Count == 0)
            return [];
        var able = asked.Intersect(store.PeopleWith(connection, isInternal ? TaskCommentPermissions.Internal : TaskPermissions.View));
        return TaskAccess.WhoSees(connection, companyId, taskId, able, store.PeopleWith(connection, TaskPermissions.All));
    }

    /// <summary>Everybody whom a task concerns: its owner, the people who work on it, and its followers.</summary>
    public static IEnumerable<int> Concerned(TaskRow task)
    {
        ArgumentNullException.ThrowIfNull(task);
        return new[] { task.OwnerId, task.AssigneeId }.OfType<int>().Concat(task.AssigneeIds ?? []).Concat(task.ReviewerIds ?? []).Concat(task.FollowerIds ?? []).Distinct();
    }

    /// <summary>One moment for one person. During their quiet hours it waits until those end.</summary>
    /// <param name="evenInQuiet">For a time that the person chose themselves.</param>
    public void Tell(IDbConnection connection, int userId, IReadOnlyList<NoticeWish> wishes, bool evenInQuiet = false)
    {
        ArgumentNullException.ThrowIfNull(connection);
        ArgumentNullException.ThrowIfNull(wishes);
        var quiet = evenInQuiet ? null : connection.Query<Quiet>($"""SELECT {ZoneOf("@userId")} AS "TimeZone", "QuietFrom", "QuietTo" FROM "TaskNoticeSettings" WHERE "UserId" = @userId AND "QuietFrom" IS NOT NULL""", new { userId }).FirstOrDefault();
        if (quiet is null || EndOf(quiet) is not { } end)
        {
            store.Deliver(connection, userId, wishes);
            return;
        }
        foreach (var wish in wishes)
            connection.Execute("""
                INSERT INTO "TaskNoticesHeld" ("UserId", "Kind", "Values", "Address", "Subject", "SubjectId", "UntilDate")
                VALUES (@userId, @Kind, @values::jsonb, @Address, @Subject, @SubjectId, @end::timestamp AT TIME ZONE @TimeZone)
                """, new { userId, wish.Kind, values = JsonSerializer.Serialize(wish.Values), wish.Address, wish.Subject, wish.SubjectId, end, quiet.TimeZone });
    }

    /// <summary>When the quiet hours of this moment end, on the clock of the person. Null outside of them.</summary>
    private string? EndOf(Quiet quiet)
    {
        var now = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), ReaderZone.Of(quiet.TimeZone)).DateTime;
        var (time, from, to) = (TimeOnly.FromDateTime(now), TimeOnly.Parse(quiet.QuietFrom!, CultureInfo.InvariantCulture), TimeOnly.Parse(quiet.QuietTo!, CultureInfo.InvariantCulture));
        // Knows an evening that ends on the next morning.
        if (!time.IsBetween(from, to))
            return null;
        return $"{(time < to ? now : now.AddDays(1)).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)} {quiet.QuietTo}";
    }

    /// <summary>What waited for the end of quiet hours, for each person together. The number of notices.</summary>
    public int Release(IDbConnection connection, DateTimeOffset now)
    {
        var due = connection.Query<Held>("""
            WITH gone AS (DELETE FROM "TaskNoticesHeld" WHERE "UntilDate" <= @now RETURNING *)
            SELECT "UserId", "Kind", "Values"::text AS "Values", "Address", "Subject", "SubjectId" FROM gone ORDER BY "HeldId"
            """, new { now }).ToList();
        foreach (var person in due.GroupBy(one => one.UserId))
            store.Deliver(connection, person.Key, [.. person.Select(one => new NoticeWish(one.Kind, one.Address, JsonSerializer.Deserialize<string[]>(one.Values)!, one.Subject, one.SubjectId))]);
        return due.Count;
    }

    public static TaskNoticeSettings SettingsOf(IDbConnection connection, int userId) => connection.Query<Stored>("""SELECT * FROM "TaskNoticeSettings" WHERE "UserId" = @userId""", new { userId })
        .Select(one => new TaskNoticeSettings
        {
            TimeZone = one.TimeZone, Morning = one.Morning, QuietFrom = one.QuietFrom, QuietTo = one.QuietTo, RemindBefore = one.RemindBefore, OverdueEvery = one.OverdueEvery, Daily = one.Daily, WeeklyDay = one.WeeklyDay,
        }).FirstOrDefault() ?? new();

    private sealed class Stored
    {
        public string? TimeZone { get; set; }
        public string Morning { get; set; } = "";
        public string? QuietFrom { get; set; }
        public string? QuietTo { get; set; }
        public int[] RemindBefore { get; set; } = [];
        public int? OverdueEvery { get; set; }
        public bool Daily { get; set; }
        public int? WeeklyDay { get; set; }
    }

    public void Choose(IUnitOfWork uow, TaskActor actor, TaskNoticeSettings wish)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var (zone, from, to) = (wish.TimeZone.TrimToNull() is { } chosen ? ReaderZone.Of(chosen).Id : null, wish.QuietFrom.TrimToNull(), wish.QuietTo.TrimToNull());
        foreach (var (field, time) in new[] { (nameof(wish.Morning), wish.Morning), (nameof(wish.QuietFrom), from ?? "00:00"), (nameof(wish.QuietTo), to ?? "00:00") })
            if (!TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
                throw Refuse("WrongTime", field, TaskNoticeTexts.WrongTime);
        if (from is null != to is null || (from is not null && from == to))
            throw Refuse("WrongQuiet", nameof(wish.QuietTo), TaskNoticeTexts.WrongQuiet);
        int[] before = [.. (wish.RemindBefore ?? []).Distinct().Order()];
        if (before.Length > TaskNoticeSettings.MostOffsets)
            throw Refuse("TooManyReminders", nameof(wish.RemindBefore), TaskNoticeTexts.TooManyReminders, TaskNoticeSettings.MostOffsets);
        if (before.Any(minutes => minutes is < 0 or > TaskNoticeSettings.MostMinutes))
            throw Refuse("WrongReminder", nameof(wish.RemindBefore), TaskNoticeTexts.WrongReminder);
        if (wish.OverdueEvery is < 1 or > TaskNoticeSettings.MostDays)
            throw Refuse("WrongDays", nameof(wish.OverdueEvery), TaskNoticeTexts.WrongDays, 1, TaskNoticeSettings.MostDays);
        if (wish.WeeklyDay is < 1 or > 7)
            throw Refuse("WrongDays", nameof(wish.WeeklyDay), TaskNoticeTexts.WrongDays, 1, 7);
        uow.Connection.Execute("""
            INSERT INTO "TaskNoticeSettings" ("UserId", "TimeZone", "Morning", "QuietFrom", "QuietTo", "RemindBefore", "OverdueEvery", "Daily", "WeeklyDay")
            VALUES (@UserId, @zone, @Morning, @from, @to, @before, @OverdueEvery, @Daily, @WeeklyDay)
            ON CONFLICT ("UserId") DO UPDATE SET "TimeZone" = excluded."TimeZone", "Morning" = excluded."Morning", "QuietFrom" = excluded."QuietFrom", "QuietTo" = excluded."QuietTo",
                "RemindBefore" = excluded."RemindBefore", "OverdueEvery" = excluded."OverdueEvery", "Daily" = excluded."Daily", "WeeklyDay" = excluded."WeeklyDay"
            """, new { actor.UserId, zone, wish.Morning, from, to, before, wish.OverdueEvery, wish.Daily, wish.WeeklyDay });
    }

    /// <summary>After how many days the manager of a project hears of an overdue task. Null for never.</summary>
    public static int? EscalatesAfter(IDbConnection connection, int companyId) =>
        connection.Query<int?>("""SELECT "EscalateAfter" FROM "TaskNoticePolicies" WHERE "CompanyId" = @companyId""", new { companyId }).FirstOrDefault();

    public void SetEscalation(IUnitOfWork uow, TaskActor actor, int? days)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        if (!actor.Has(TaskPermissions.Settings))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        if (days is < 1 or > LongestEscalation)
            throw Refuse("WrongDays", nameof(days), TaskNoticeTexts.WrongDays, 1, LongestEscalation);
        var before = EscalatesAfter(uow.Connection, actor.CompanyId);
        if (before == days)
            return;
        uow.Connection.Execute("""
            INSERT INTO "TaskNoticePolicies" ("CompanyId", "EscalateAfter") VALUES (@CompanyId, @days) ON CONFLICT ("CompanyId") DO UPDATE SET "EscalateAfter" = excluded."EscalateAfter"
            """, new { actor.CompanyId, days });
        log.Write(uow.Connection, AuditActions.Update, "Settings.Company", actor.CompanyId, TaskNoticeKinds.EscalatedName.ToString(texts),
            [new() { Field = nameof(AuditFieldTexts.EscalateAfter), Type = FieldChange.Number, Old = before, New = days }]);
    }

    /// <summary>The zone of the company, for whoever is not known to be elsewhere. Null when nobody chose one.</summary>
    public static string? CompanyZone(IDbConnection connection, int companyId) =>
        connection.Query<string?>("""SELECT "TimeZone" FROM "TaskNoticePolicies" WHERE "CompanyId" = @companyId""", new { companyId }).FirstOrDefault();

    public void SetCompanyZone(IUnitOfWork uow, TaskActor actor, string? zone)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        if (!actor.Has(TaskPermissions.Settings))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        var (before, after) = (CompanyZone(uow.Connection, actor.CompanyId), ReaderZone.Of(zone).Id);
        if (before == after)
            return;
        uow.Connection.Execute("""
            INSERT INTO "TaskNoticePolicies" ("CompanyId", "TimeZone") VALUES (@CompanyId, @after) ON CONFLICT ("CompanyId") DO UPDATE SET "TimeZone" = excluded."TimeZone"
            """, new { actor.CompanyId, after });
        log.Write(uow.Connection, AuditActions.Update, "Settings.Company", actor.CompanyId, null, [new() { Field = nameof(AuditFieldTexts.CompanyZone), Old = before, New = after }]);
    }

    public static bool IsMuted(IDbConnection connection, int userId, int taskId) =>
        connection.Query<int>("""SELECT 1 FROM "TaskMutes" WHERE "UserId" = @userId AND "TaskId" = @taskId""", new { userId, taskId }).Any();

    /// <summary>A muted task is silent except for what is said to the person directly: a new assignment, a review, a mention, and their own reminders.</summary>
    public static void Mute(IDbConnection connection, int userId, int taskId, bool isMuted) => connection.Execute(isMuted
        ? """INSERT INTO "TaskMutes" ("UserId", "TaskId") VALUES (@userId, @taskId) ON CONFLICT DO NOTHING"""
        : """DELETE FROM "TaskMutes" WHERE "UserId" = @userId AND "TaskId" = @taskId""", new { userId, taskId });

    /// <summary>The name of whoever did something, as it is now.</summary>
    internal static string NameOf(IDbConnection connection, int userId) => connection.Query<string>("""SELECT "DisplayName" FROM "Users" WHERE "UserId" = @userId""", new { userId }).Single();

    internal TaskActor ActorOf(IDbConnection connection, int userId) => actors.Of(connection, userId);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] values) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), values));
}
