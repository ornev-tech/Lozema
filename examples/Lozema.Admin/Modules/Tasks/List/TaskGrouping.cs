using System.Data;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>A group of a list, a column or a lane of a board.</summary>
public sealed class TaskGroup
{
    /// <summary>A number or a word, and empty for the tasks that have none.</summary>
    public required string Key { get; init; }
    public required string Name { get; init; }
    /// <summary>For a status: the look of its badge, and what it means.</summary>
    public string? Tone { get; init; }
    public string? State { get; init; }
    /// <summary>The tasks in it that the reader may see and that the filters let through.</summary>
    public int Count { get; set; }
}

/// <summary>
/// One way to put tasks into groups. The database groups and counts, so a group holds the same tasks on every page and for every filter.
/// What a reader may not see, such as the project of a task that was shared alone, counts as none.
/// </summary>
internal sealed class TaskGrouping
{
    public const string Status = "status", Assignee = "assignee", Project = "project", Priority = "priority", Due = "due", Team = "team", Milestone = "milestone", Tag = "tag";
    public static readonly IReadOnlyList<string> All = [Status, Assignee, Project, Priority, Due, Team, Milestone, Tag];

    private const string Earlier = "earlier";

    private sealed class Named
    {
        public string Key { get; set; } = "";
        public string Name { get; set; } = "";
        public string? Tone { get; set; }
        public string? State { get; set; }
    }

    private readonly Func<IDbConnection, IReadOnlyCollection<string>, IReadOnlyList<TaskGroup>> name;
    private readonly Func<string, string>? isIn;
    private readonly bool isNumber;

    private TaskGrouping(string by, string key, bool isNumber, Func<IDbConnection, IReadOnlyCollection<string>, IReadOnlyList<TaskGroup>> name, Func<string, string>? isIn = null) =>
        (By, Key, this.isNumber, this.name, this.isIn) = (by, key, isNumber, name, isIn);

    public string By { get; }
    /// <summary>The key of the group of a task as text, null for none, on "Tasks" with the name T0.</summary>
    public string Key { get; }
    /// <summary>A task with two tags stands in two groups.</summary>
    public bool IsManifold => By == Tag;

    /// <summary>The groups with these keys, with names, in the order in which a reader expects them. Those without a value come last.</summary>
    public IReadOnlyList<TaskGroup> Name(IDbConnection connection, IReadOnlyCollection<string> keys) => name(connection, keys);

    public void Join(SqlQuery query)
    {
        if (IsManifold)
            query.EnsureJoin(new LeftJoin("\"TaskTagLinks\"", "GT", new Criteria("""GT."TaskId" = T0."TaskId" """)));
    }

    /// <summary>A condition for the tasks of one group. A key comes from a request, so only what the grouping knows gets into the query.</summary>
    public string Holds(string group)
    {
        if (group.Length == 0)
            return $"({Key}) IS NULL";
        if (isNumber ? !int.TryParse(group, NumberStyles.None, CultureInfo.InvariantCulture, out _) : !group.All(char.IsAsciiLetterLower))
            throw new ValidationError("InvalidFilter", "Group", "The group is unknown.");
        return isIn is null ? $"({Key}) = '{group}'" : isIn(group);
    }

    /// <param name="projectId">The one project that the list is about. Its statuses are the groups then, and otherwise their meanings, because each workflow has its own.</param>
    public static TaskGrouping Of(string? by, TaskActor actor, int? projectId, Func<TimeZoneInfo> zone, DateTimeOffset now, ITextLocalizer texts)
    {
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        var seen = $"""SELECT q."ProjectId" FROM "Projects" q WHERE {TaskAccess.SeesProject(actor, "q")}""";
        return by switch
        {
            Status when projectId is not null => new(Status, """T0."StatusId"::text""", true, Read(null, $"""
                SELECT s."StatusId"::text AS "Key", {TaskDesk.Name("s")} AS "Name", s."Tone", s."Category" AS "State" FROM "TaskStatuses" s WHERE s."StatusId" = ANY(@numbers) ORDER BY s."Position", s."StatusId"
                """), key => $"""T0."StatusId" = {key}"""),
            Status => new(Status, """T0."State" """, false, Listed(typeof(TaskState), (key, text) => new() { Key = key, Name = text, Tone = ToneOf(key), State = key }), key => $"""T0."State" = '{key}'"""),
            Priority => new(Priority, """T0."Priority" """, false, Listed(typeof(TaskPriority), (key, text) => new() { Key = key, Name = text }), key => $"""T0."Priority" = '{key}'"""),
            Assignee => new(Assignee, """T0."AssigneeId"::text""", true, Read(TaskViewTexts.Nobody, """SELECT "UserId"::text AS "Key", "DisplayName" AS "Name" FROM "Users" WHERE "UserId" = ANY(@numbers) ORDER BY "DisplayName", "UserId" """),
                key => $"""T0."AssigneeId" = {key}"""),
            Team => new(Team, """T0."TeamId"::text""", true, Read(TaskViewTexts.NoTeam, $"""SELECT t."TeamId"::text AS "Key", {TaskDesk.Name("t")} AS "Name" FROM "Teams" t WHERE t."TeamId" = ANY(@numbers) ORDER BY 2, t."TeamId" """),
                key => $"""T0."TeamId" = {key}"""),
            Project => new(Project, $"""CASE WHEN T0."ProjectId" IN ({seen}) THEN T0."ProjectId"::text END""", true,
                Read(TaskViewTexts.NoProject, """SELECT "ProjectId"::text AS "Key", "Name" FROM "Projects" WHERE "ProjectId" = ANY(@numbers) ORDER BY "Name", "ProjectId" """), key => $"""(T0."ProjectId" = {key} AND T0."ProjectId" IN ({seen}))"""),
            Milestone => new(Milestone, $"""CASE WHEN T0."ProjectId" IN ({seen}) THEN T0."MilestoneId"::text END""", true, Read(TaskViewTexts.NoMilestone, """
                SELECT m."MilestoneId"::text AS "Key", m."Name" || ' · ' || p."Name" AS "Name" FROM "ProjectMilestones" m JOIN "Projects" p USING ("ProjectId")
                WHERE m."MilestoneId" = ANY(@numbers) ORDER BY m."DueDate" NULLS LAST, p."Name", m."Position", m."MilestoneId"
                """), key => $"""(T0."MilestoneId" = {key} AND T0."ProjectId" IN ({seen}))"""),
            Tag => new(Tag, """GT."TagId"::text""", true, Read(TaskViewTexts.NoTag, """SELECT "TagId"::text AS "Key", "Name" FROM "TaskTags" WHERE "TagId" = ANY(@numbers) ORDER BY "Name", "TagId" """), key => $"""GT."TagId" = {key}"""),
            Due => ByDay(zone(), now, texts),
            _ => throw new ValidationError("InvalidFilter", "GroupBy", "The list cannot be grouped by this."),
        };

        Func<IDbConnection, IReadOnlyCollection<string>, IReadOnlyList<TaskGroup>> Read(LocalText? none, string query) => (connection, keys) =>
        {
            var numbers = keys.Where(key => key.Length > 0).Select(key => int.Parse(key, CultureInfo.InvariantCulture)).ToArray();
            var found = numbers.Length == 0 ? [] : connection.Query<Named>(query, new { numbers }).Select(one => new TaskGroup { Key = one.Key, Name = one.Name, Tone = one.Tone, State = one.State }).ToList();
            if (keys.Contains(""))
                found.Add(new() { Key = "", Name = none?.ToString(texts) ?? "" });
            return found;
        };

        Func<IDbConnection, IReadOnlyCollection<string>, IReadOnlyList<TaskGroup>> Listed(Type list, Func<string, string, TaskGroup> make) =>
            (_, keys) => [.. EnumNames.Of(list, texts).Where(one => keys.Contains(one.Key)).Select(one => make(one.Key, one.Value))];
    }

    /// <summary>The look of the standard workflow, for a column that holds statuses of several.</summary>
    internal static string ToneOf(string state) => state switch
    {
        TaskState.Active or TaskState.Review => "info", TaskState.Waiting => "warning", TaskState.Blocked => "danger", TaskState.Done => "success", _ => "neutral",
    };

    private static TaskGrouping ByDay(TimeZoneInfo zone, DateTimeOffset now, ITextLocalizer texts)
    {
        (string Key, LocalText Name)[] days =
        [
            (TaskDue.Overdue, TaskViewTexts.Overdue), (TaskDue.Today, TaskViewTexts.Today), (TaskDue.Tomorrow, TaskViewTexts.Tomorrow), (TaskDue.Week, TaskViewTexts.InAWeek), (TaskDue.Upcoming, TaskViewTexts.Later),
            // Finished in time or not, their day is over and nobody has to look at it.
            (Earlier, TaskViewTexts.Earlier), (TaskDue.None, TaskViewTexts.NoDay),
        ];
        // The first that holds: a task that is due today and is late already stands under what is late.
        var key = $"""
            CASE WHEN T0."DueDate" IS NULL THEN '{TaskDue.None}' {string.Concat(new[] { TaskDue.Overdue, TaskDue.Today, TaskDue.Tomorrow, TaskDue.Week, TaskDue.Upcoming }.Select(due => $"WHEN {TaskDue.Condition(due, zone, now, "T0")} THEN '{due}' "))} ELSE '{Earlier}' END
            """;
        return new(Due, key, false, (_, keys) => [.. days.Where(day => keys.Contains(day.Key)).Select(day => new TaskGroup { Key = day.Key, Name = day.Name.ToString(texts) })]);
    }
}

/// <summary>Words of the lists and of the board that the server writes. The pages have theirs in files of their own.</summary>
[NestedLocalTexts(Prefix = "Site.TaskViews.")]
public static class TaskViewTexts
{
    public static readonly LocalText Nobody = "غير مسندة";
    public static readonly LocalText NoProject = "بلا مشروع";
    public static readonly LocalText NoTeam = "بلا فريق";
    public static readonly LocalText NoMilestone = "بلا مرحلة";
    public static readonly LocalText NoTag = "بلا وسوم";
    public static readonly LocalText Overdue = "متأخرة";
    public static readonly LocalText Today = "اليوم";
    public static readonly LocalText Tomorrow = "غدًا";
    public static readonly LocalText InAWeek = "خلال أسبوع";
    public static readonly LocalText Later = "لاحقًا";
    public static readonly LocalText Earlier = "أيام سابقة";
    public static readonly LocalText NoDay = "بلا موعد";
    public static readonly LocalText ColumnFull = "العمود \"{0}\" ممتلئ: حده {1} بطاقة، وتُحسب معها بطاقات قد لا تراها. أنهِ بطاقة أو انقلها أولًا.";
    public static readonly LocalText ColumnBusy = "شخص آخر ينقل بطاقة إلى العمود نفسه الآن. حاول ثانية.";
    public static readonly LocalText OnlyManagers = "مدير المشروع فقط يغيّر حدود الأعمدة.";
    public static readonly LocalText WrongLimit = "الحد رقم من 1 إلى {0}.";
    public static readonly LocalText LayoutTooLong = "هذا الشكل أطول من أن يُحفظ.";
}
