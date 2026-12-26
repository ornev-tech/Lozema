using System.Data;

namespace Lozema.Admin.Tasks;

/// <summary>
/// Which tasks a list holds, without reading them: the query of <see cref="ITaskListHandler"/> with its rights, filters and search, to be
/// counted or divided into groups. So a group or a column can never hold a task that the plain list would not show.
/// </summary>
internal sealed class TaskFound(IDbConnection connection, SqlQuery query)
{
    private sealed class Counted
    {
        public string? Key { get; set; }
        public string? Other { get; set; }
        public int Count { get; set; }
    }

    private sealed class Placed
    {
        public string? Key { get; set; }
        public string? Other { get; set; }
        public int TaskId { get; set; }
    }

    public static async Task<TaskFound> ReadAsync(IDbConnection connection, ITaskListHandler handler, ListRequest request, CancellationToken cancellationToken)
    {
        // Without columns. Take and Skip belong to whoever divides the list.
        var query = await ((IListQueryCaptureAsync)handler).CaptureQueryAsync(connection, new()
        {
            ContainsText = request.ContainsText, Criteria = request.Criteria, EqualityFilter = request.EqualityFilter, Sort = request.Sort, TimeZone = request.TimeZone, ColumnSelection = ColumnSelection.KeyOnly,
        }, cancellationToken);
        return new(connection, query);
    }

    /// <summary>Only the tasks for which this holds as well.</summary>
    public TaskFound And(string condition) => new(connection, query.Clone().Where(condition));

    /// <summary>How many tasks each group has, or each pair of groups. A group without any is missing.</summary>
    public IReadOnlyList<(string Key, string Other, int Count)> Count(TaskGrouping by, TaskGrouping? other = null)
    {
        var counted = Bare(by, other).ClearOrderBy().Select(by.Key, nameof(Counted.Key)).Select(other?.Key ?? "NULL::text", nameof(Counted.Other)).Select("count(*)::int", nameof(Counted.Count));
        counted.GroupBy("1, 2");
        return [.. Ask<Counted>(counted.ToString(), counted).Select(one => (one.Key ?? "", one.Other ?? "", one.Count))];
    }

    public int Total()
    {
        var all = Bare().ClearOrderBy().Select("count(*)::int");
        return Ask<int>(all.ToString(), all).Single();
    }

    /// <summary>The tasks of these groups, one group after the other, each in the order of the list.</summary>
    public IReadOnlyList<(string Key, int TaskId)> Take(TaskGrouping by, IReadOnlyList<string> groups, int skip, int take)
    {
        if (groups.Count == 0 || take <= 0)
            return [];
        var rows = Bare(by).Select(by.Key, nameof(Placed.Key)).Select("""T0."TaskId" """, nameof(Placed.TaskId));
        rows.Where($"({string.Join(" OR ", groups.Select(by.Holds))})");
        // The keys passed Holds, which lets nothing into the text that a query could mistake for something else.
        rows.OrderByFirst($"array_position(ARRAY[{string.Join(", ", groups.Select(group => $"'{group}'"))}]::text[], COALESCE({by.Key}, ''))");
        // Without a last word between equal ones a task could stand on two pages and another on none.
        rows.OrderBy("""T0."TaskId" """, desc: true).Skip(skip).Take(take);
        return [.. Ask<Placed>(rows.ToString(), rows).Select(one => (one.Key ?? "", one.TaskId))];
    }

    /// <summary>The first cards of each column by their place on the boards, with one question.</summary>
    public IReadOnlyList<(string Key, int TaskId)> FirstByPlace(TaskGrouping by, IReadOnlyList<string> groups, int each)
    {
        if (groups.Count == 0)
            return [];
        // One small query for each, so that the database walks along an index and stops after a few cards, instead of sorting everything.
        var parts = groups.Select((group, at) =>
        {
            var rows = Bare(by).ClearOrderBy().Select($"{at}", "At").Select("""T0."TaskId" """, nameof(Placed.TaskId)).Select("""T0."Position" """, "Place").Where(by.Holds(group)).OrderBy("""T0."Position" """).Take(each);
            return $"({rows})";
        }).ToList();
        return [.. Ask<Placed>($"""SELECT "At"::text AS "Key", "TaskId" FROM ({string.Join(" UNION ALL ", parts)}) cards ORDER BY "At", "Place" """, query).Select(one => (groups[int.Parse(one.Key!, CultureInfo.InvariantCulture)], one.TaskId))];
    }

    /// <summary>The first cards of each column in each lane.</summary>
    public IReadOnlyList<(string Column, string Lane, int TaskId)> FirstInCells(TaskGrouping by, TaskGrouping lanesBy, IReadOnlyList<string> columns, IReadOnlyList<string> lanes, int each)
    {
        if (columns.Count == 0 || lanes.Count == 0)
            return [];
        var rows = Bare(by, lanesBy).ClearOrderBy().Select(by.Key, nameof(Placed.Key)).Select(lanesBy.Key, nameof(Placed.Other)).Select("""T0."TaskId" """, nameof(Placed.TaskId))
            .Select($"""row_number() OVER (PARTITION BY {by.Key}, {lanesBy.Key} ORDER BY T0."Position")""", "Place")
            .Where($"({string.Join(" OR ", columns.Select(by.Holds))})").Where($"({string.Join(" OR ", lanes.Select(lanesBy.Holds))})");
        return [.. Ask<Placed>($"""SELECT "Key", "Other", "TaskId" FROM ({rows}) cards WHERE "Place" <= {each} ORDER BY "Place" """, query).Select(one => (one.Key ?? "", one.Other ?? "", one.TaskId))];
    }

    private SqlQuery Bare(params TaskGrouping?[] groupings)
    {
        var bare = query.Clone().ClearSelect();
        bare.CountRecords = false;
        foreach (var grouping in groupings.OfType<TaskGrouping>().DistinctBy(one => one.By))
            grouping.Join(bare);
        return bare;
    }

    private IEnumerable<T> Ask<T>(string text, SqlQuery with) => connection.Query<T>(text, with.Params);
}
