using System.Data;
using System.Text.RegularExpressions;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>What a list of tasks can be asked for besides the values of its fields.</summary>
public sealed class TaskFilter
{
    /// <summary>One of <see cref="TaskScopes"/>, seen from the signed-in person.</summary>
    public string? Scope { get; set; }
    /// <summary>One of <see cref="TaskDue"/>. The request needs its TimeZone then, because it says when a day begins.</summary>
    public string? Due { get; set; }
    /// <summary>True for what is still to do, false for what is completed or cancelled.</summary>
    public bool? Open { get; set; }
    /// <summary>Null leaves the archive out, true shows only it.</summary>
    public bool? Archived { get; set; }
    /// <summary>Only tasks that are not under another one.</summary>
    public bool TopOnly { get; set; }
    /// <summary>Assigned to this person, alone or with others.</summary>
    public int? PersonId { get; set; }
    /// <summary>Every one of these tags.</summary>
    public List<string>? Tags { get; set; }
    /// <summary>Linked to this record, see <see cref="ITaskRecordProvider"/>.</summary>
    public string? RecordType { get; set; }
    public string? RecordId { get; set; }
    /// <summary>Own fields, see <see cref="TaskFieldQuery"/>. Every one has to hold.</summary>
    public List<TaskFieldFilter>? Fields { get; set; }
    /// <summary>What somebody typed, with conditions such as status:open, see <see cref="TaskSearch"/>. ContainsText holds plain words only.</summary>
    public string? Query { get; set; }
}

public static class TaskScopes
{
    public const string Assigned = "assigned", Created = "created", Delegated = "delegated", Watching = "watching", Reviewing = "reviewing", Teams = "teams", Favorites = "favorites", Seen = "seen";

    /// <summary>A condition on "Tasks", or null for a word that is none.</summary>
    internal static string? Condition(string scope, int me, string alias) => scope switch
    {
        Assigned => $"""({alias}."AssigneeId" = {me} OR {alias}."TaskId" IN (SELECT s."TaskId" FROM "TaskPeople" s WHERE s."UserId" = {me} AND s."Role" = '{TaskPersonRole.Assignee}'))""",
        Created => $"""{alias}."InsertUserId" = {me}""",
        Delegated => $"""({alias}."OwnerId" = {me} AND {alias}."AssigneeId" <> {me})""",
        Watching => $"""{alias}."TaskId" IN (SELECT s."TaskId" FROM "TaskPeople" s WHERE s."UserId" = {me} AND s."Role" = '{TaskPersonRole.Follower}')""",
        Reviewing => $"""{alias}."TaskId" IN (SELECT s."TaskId" FROM "TaskPeople" s WHERE s."UserId" = {me} AND s."Role" = '{TaskPersonRole.Reviewer}')""",
        Teams => $"""{alias}."TeamId" IN (SELECT s."TeamId" FROM "TeamMembers" s WHERE s."UserId" = {me})""",
        Favorites => $"""{alias}."TaskId" IN (SELECT s."TaskId" FROM "TaskMarks" s WHERE s."UserId" = {me} AND s."IsFavorite")""",
        Seen => $"""{alias}."TaskId" IN (SELECT s."TaskId" FROM "TaskMarks" s WHERE s."UserId" = {me} AND s."SeenAt" IS NOT NULL)""",
        _ => null,
    };
}

/// <summary>
/// A task without an hour is due on a day, the same for every reader. One with an hour is due at a moment, and its day is that of the reader.
/// </summary>
public static class TaskDue
{
    public const string Overdue = "overdue", Today = "today", Tomorrow = "tomorrow", Week = "week", Upcoming = "upcoming", None = "none";

    /// <summary>A condition on "Tasks", or null for a word that is none.</summary>
    internal static string? Condition(string due, TimeZoneInfo zone, DateTimeOffset now, string alias)
    {
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, zone).DateTime);
        return due switch
        {
            Overdue => $"""({alias}."DueDate" <= {Day(today.AddDays(1))} AND {alias}."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND CASE WHEN {alias}."DueAt" IS NULL THEN {alias}."DueDate" < {Day(today)} ELSE {alias}."DueAt" < {Moment(now)} END)""",
            Today => Between(today, today, zone, alias),
            Tomorrow => Between(today.AddDays(1), today.AddDays(1), zone, alias),
            // Today and the six days after it, wherever the week of the reader begins.
            Week => Between(today, today.AddDays(6), zone, alias),
            Upcoming => $"""({alias}."DueDate" >= {Day(today)} AND CASE WHEN {alias}."DueAt" IS NULL THEN {alias}."DueDate" > {Day(today)} ELSE {alias}."DueAt" >= {Moment(Start(today.AddDays(1), zone))} END)""",
            None => $"""{alias}."DueDate" IS NULL""",
            _ => null,
        };
    }

    /// <summary>Due on one of these days, as the reader has them. Without a first or a last one it is open on that side.</summary>
    internal static string Between(DateOnly? from, DateOnly? to, TimeZoneInfo zone, string alias)
    {
        // The days alone are for the index: no zone moves a moment by more than a day.
        List<string> wide = [], day = [], moment = [];
        if (from is { } first)
        {
            wide.Add($"""{alias}."DueDate" >= {Day(first.AddDays(-1))}""");
            day.Add($"""{alias}."DueDate" >= {Day(first)}""");
            moment.Add($"""{alias}."DueAt" >= {Moment(Start(first, zone))}""");
        }
        if (to is { } last)
        {
            wide.Add($"""{alias}."DueDate" <= {Day(last.AddDays(1))}""");
            day.Add($"""{alias}."DueDate" <= {Day(last)}""");
            moment.Add($"""{alias}."DueAt" < {Moment(Start(last.AddDays(1), zone))}""");
        }
        return $"""({string.Join(" AND ", wide)} AND CASE WHEN {alias}."DueAt" IS NULL THEN {string.Join(" AND ", day)} ELSE {string.Join(" AND ", moment)} END)""";
    }

    private static DateTimeOffset Start(DateOnly day, TimeZoneInfo zone)
    {
        // Where the clock goes forward at midnight, the day begins an hour later.
        var midnight = day.ToDateTime(TimeOnly.MinValue);
        while (zone.IsInvalidTime(midnight))
            midnight = midnight.AddMinutes(15);
        return new(midnight, zone.GetUtcOffset(midnight));
    }

    private static string Day(DateOnly day) => $"DATE '{day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}'";
    private static string Moment(DateTimeOffset moment) => $"TIMESTAMPTZ '{moment.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss.ffffff", CultureInfo.InvariantCulture)}Z'";
}

public sealed class TaskListRequest : ListRequest
{
    public TaskFilter? Filter { get; set; }
}

public interface ITaskListHandler : IListHandlerAsync<TaskRow>
{
    /// <summary>For whom the list is. Null is the signed-in person.</summary>
    TaskActor? Actor { get; set; }
    TaskFilter Filter { get; set; }
    /// <summary>For a request that has none.</summary>
    string? TimeZone { get; set; }
}

/// <summary>
/// The one list of tasks behind every page, count, search and file. It holds only what the actor may see, and names of a project, of the
/// task above and the numbers of subtasks only as far as the actor may see those. A filter or an order by such a field asks the same value.
/// </summary>
public sealed partial class TaskListHandler(IRequestContext context, TaskActors actors, TaskSearch search, TimeProvider clock) : SearchListHandler<TaskRow>(context), ITaskListHandler
{
    private static readonly TaskRow.RowFields F = TaskRow.Fields;

    public TaskActor? Actor { get; set; }
    public TaskFilter Filter { get; set; } = new();
    public string? TimeZone { get; set; }

    private TaskActor For => Actor ??= actors.Current;

    private TaskSearched? searched;
    /// <summary>Read once for a request, because the query is made more than once.</summary>
    private TaskSearched Searched => searched ??= search.Read(Connection, For, Filter.Query, Request.TimeZone ?? TimeZone, clock.GetUtcNow());

    private TaskFieldQuery? ownFields;
    private TaskFieldQuery OwnFields => ownFields ??= new(Connection, For);

    protected override bool HasSearchText => true;

    protected override string? MapFieldExpression(IField field, SqlQuery query)
    {
        if (ReferenceEquals(field, F.ProjectName))
            return OfProject("\"Name\"");
        if (ReferenceEquals(field, F.ProjectCode))
            return OfProject("\"Code\"");
        if (ReferenceEquals(field, F.SectionName))
            return $"""(SELECT x."Name" FROM "ProjectSections" x JOIN "Projects" q USING ("ProjectId") WHERE x."SectionId" = T0."SectionId" AND {TaskAccess.SeesProject(For, "q")})""";
        if (ReferenceEquals(field, F.MilestoneName))
            return $"""(SELECT x."Name" FROM "ProjectMilestones" x JOIN "Projects" q USING ("ProjectId") WHERE x."MilestoneId" = T0."MilestoneId" AND {TaskAccess.SeesProject(For, "q")})""";
        if (ReferenceEquals(field, F.ParentTitle))
            return $"""(SELECT x."Title" FROM "Tasks" x WHERE x."TaskId" = T0."ParentId" AND {TaskAccess.SeesTask(For, "x")})""";
        if (ReferenceEquals(field, F.Subtasks))
            return Children("");
        if (ReferenceEquals(field, F.SubtasksDone))
            return Children($"""AND x."State" = '{TaskState.Done}'""");
        if (ReferenceEquals(field, F.IsFavorite))
            return $"COALESCE({Mark("IsFavorite")}, false)";
        if (ReferenceEquals(field, F.IsMuted))
            return $"COALESCE({Mark("IsMuted")}, false)";
        if (ReferenceEquals(field, F.SeenAt))
            return Mark("SeenAt");
        if (ReferenceEquals(field, F.MyPlace))
            return Mark("Place");
        return base.MapFieldExpression(field, query);

        string Mark(string column) => $"""(SELECT x."{column}" FROM "TaskMarks" x WHERE x."TaskId" = T0."TaskId" AND x."UserId" = {For.UserId})""";

        string OfProject(string column) => $"""(SELECT q.{column} FROM "Projects" q WHERE q."ProjectId" = T0."ProjectId" AND {TaskAccess.SeesProject(For, "q")})""";
        string Children(string more) => $"""
            (SELECT count(*)::int FROM "Tasks" x WHERE x."ParentId" = T0."TaskId" AND x."ArchivedDate" IS NULL AND x."State" <> '{TaskState.Cancelled}' {more} AND {TaskAccess.SeesTask(For, "x")})
            """;
    }

    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        query.Where(TaskAccess.SeesTask(For, "T0"));
        foreach (var condition in Conditions(For, Filter, Request.TimeZone ?? TimeZone, clock.GetUtcNow(), "T0"))
            query.Where(condition);
        foreach (var condition in Searched.Conditions)
            query.Where(condition(query));
        if (Filter.Tags is { Count: > 0 } tags)
        {
            if (tags.Count > TaskDesk.MostTags)
                throw Wrong(nameof(TaskFilter.Tags));
            foreach (var tag in tags)
                query.Where($"""
                    T0."TaskId" IN (SELECT l."TaskId" FROM "TaskTagLinks" l JOIN "TaskTags" g USING ("TagId") WHERE {AspNetCore.Search.ArabicSearch.TextFunction}(g."Name") = {AspNetCore.Search.ArabicSearch.TextFunction}({query.AddParam(tag).Name}))
                    """);
        }
        foreach (var condition in OwnFields.Conditions(Filter.Fields ?? [], value => query.AddParam(value).Name))
            query.Where(condition);
        if (Filter.RecordType is { Length: > 0 } type)
            query.Where($"""T0."TaskId" IN (SELECT l."TaskId" FROM "TaskRecords" l WHERE l."RecordType" = {query.AddParam(type).Name} AND l."RecordId" = {query.AddParam(Filter.RecordId ?? "").Name})""");
    }

    /// <summary>Those that need no text from the request. Counts and reports use them as well.</summary>
    internal static IEnumerable<string> Conditions(TaskActor actor, TaskFilter filter, string? timeZone, DateTimeOffset now, string alias)
    {
        yield return $"""{alias}."ArchivedDate" IS {(filter.Archived == true ? "NOT NULL" : "NULL")}""";
        if (filter.Open is bool open)
            yield return $"""{alias}."State" {(open ? "NOT IN" : "IN")} ('{TaskState.Done}', '{TaskState.Cancelled}')""";
        if (filter.TopOnly)
            yield return $"""{alias}."ParentId" IS NULL""";
        if (filter.PersonId is int person)
            yield return TaskScopes.Condition(TaskScopes.Assigned, person, alias)!;
        if (filter.Scope is { Length: > 0 } scope)
            yield return TaskScopes.Condition(scope, actor.UserId, alias) ?? throw Wrong(nameof(TaskFilter.Scope));
        if (filter.Due is { Length: > 0 } due)
            yield return TaskDue.Condition(due, ReaderZone.Of(timeZone), now, alias) ?? throw Wrong(nameof(TaskFilter.Due));
    }

    private static ValidationError Wrong(string field) => new("InvalidFilter", field, $"{field} has an unknown value.");

    protected override void ApplySortBy(SqlQuery query, SortBy sortBy)
    {
        ArgumentNullException.ThrowIfNull(query);
        ArgumentNullException.ThrowIfNull(sortBy);
        // By what they mean and not by their letters.
        var expression = sortBy.Field switch
        {
            "Position" => """T0."Position" """,
            nameof(TaskRow.Priority) => """T0."PriorityRank" """,
            nameof(TaskRow.StatusId) or nameof(TaskRow.StatusArabicName) or nameof(TaskRow.StatusEnglishName) => """(SELECT x."Position" FROM "TaskStatuses" x WHERE x."StatusId" = T0."StatusId")""",
            _ => OwnFields.Order(sortBy.Field),
        };
        if (expression is null)
            base.ApplySortBy(query, sortBy);
        else
            query.OrderByFirst(expression, sortBy.Descending);
    }

    /// <summary>T-1042 finds the task with this number, as it is written everywhere.</summary>
    protected override void ApplyContainsText(SqlQuery query, string? containsText)
    {
        containsText = $"{containsText} {Searched.Text}".Trim();
        base.ApplyContainsText(query, Number().Match(containsText) is { Success: true } match ? match.Groups[1].Value : containsText);
    }

    [GeneratedRegex(@"^\s*[Tt]-?(\d{1,9})\s*$")]
    private static partial Regex Number();
}

