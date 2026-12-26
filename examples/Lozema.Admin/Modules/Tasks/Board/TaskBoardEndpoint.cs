using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public class TaskBoardRequest : ListRequest
{
    public TaskFilter? Filter { get; set; }
    /// <summary>A board of one project has the statuses of its workflow as columns. Any other puts statuses with the same meaning into one column.</summary>
    public int? ProjectId { get; set; }
    /// <summary>"status" or "assignee".</summary>
    public string? Columns { get; set; }
    /// <summary>"assignee", "priority" or "project". Null for a board without lanes.</summary>
    public string? Lanes { get; set; }
    /// <summary>Finished tasks leave the board after so many days. Null shows all of them.</summary>
    public int? FinishedDays { get; set; }
    /// <summary>The most cards of a column, or of a column in one lane, in an answer.</summary>
    public int? Cards { get; set; }
}

public sealed class TaskBoardMoreRequest : TaskBoardRequest
{
    public string? Column { get; set; }
    /// <summary>Null on a board without lanes.</summary>
    public string? Lane { get; set; }
    /// <summary>The last card that the page has there.</summary>
    public int? AfterId { get; set; }
}

public sealed class TaskLimitRequest : ServiceRequest
{
    public int ProjectId { get; set; }
    public int StatusId { get; set; }
    /// <summary>Null takes the limit away.</summary>
    public int? Most { get; set; }
    /// <summary>Refuses a card that is too many. Otherwise the column only says so.</summary>
    public bool Refuses { get; set; }
}

public sealed class TaskBoardColumn
{
    public required TaskGroup Group { get; init; }
    public TaskColumnLimit? Limit { get; init; }
}

public sealed class TaskBoardCell
{
    public required string Column { get; init; }
    /// <summary>Empty on a board without lanes, and for the lane of the tasks that have none.</summary>
    public required string Lane { get; init; }
    public required int Count { get; init; }
    public required IReadOnlyList<int> TaskIds { get; init; }
}

public class TaskCardsResponse : ServiceResponse, ITaskAnswer
{
    public required IReadOnlyList<TaskRow> Entities { get; init; }
    public IReadOnlyDictionary<string, string> People { get; set; } = new Dictionary<string, string>();
    public IReadOnlyDictionary<int, IReadOnlyDictionary<int, object>> OwnValues { get; set; } = new Dictionary<int, IReadOnlyDictionary<int, object>>();
    /// <summary>For each name of an <see cref="ITaskFact"/>, the numbers of the tasks that have any.</summary>
    public required IReadOnlyDictionary<string, IReadOnlyDictionary<int, TaskCount>> Facts { get; init; }
}

public sealed class TaskBoardResponse : TaskCardsResponse
{
    public required IReadOnlyList<TaskBoardColumn> Columns { get; init; }
    public IReadOnlyList<TaskGroup>? Lanes { get; init; }
    /// <summary>The columns or lanes that found no room.</summary>
    public int LeftOut { get; init; }
    public required IReadOnlyList<TaskBoardCell> Cells { get; init; }
    public required bool MayLimit { get; init; }
}

public sealed class TaskBoardMoreResponse : TaskCardsResponse
{
    public required IReadOnlyList<int> TaskIds { get; init; }
}

/// <summary>The board. Cards are moved with <c>Task/Move</c>.</summary>
[Route("Services/Tasks/Board/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskBoardEndpoint(TaskActors actors, TaskWords words, TaskColumnLimits limits, ITextLocalizer texts, TimeProvider clock) : ServiceEndpoint
{
    private const int UsualCards = 30, MostCards = 100, MostColumns = 40, MostLanes = 50, MostDays = 3650;
    private static readonly string[] ColumnsBy = [TaskGrouping.Status, TaskGrouping.Assignee], LanesBy = [TaskGrouping.Assignee, TaskGrouping.Priority, TaskGrouping.Project];

    [HttpPost]
    public async Task<TaskBoardResponse> Read(IDbConnection connection, TaskBoardRequest request, [FromServices] IServiceProvider services, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        var (found, by, lanesBy) = await FindAsync(connection, actor, request, services, cancellationToken);
        var each = EachOf(request);
        var counts = found.Count(by, lanesBy);

        // An empty status is a place to drop a card on, and an empty person is not.
        var keys = by.By == TaskGrouping.Status ? StatusesOf(connection, request.ProjectId) : [.. counts.Select(one => one.Key).Distinct()];
        var columns = by.Name(connection, keys);
        var lanes = lanesBy?.Name(connection, [.. counts.Select(one => one.Other).Distinct()]);
        var leftOut = Math.Max(columns.Count - MostColumns, 0) + Math.Max((lanes?.Count ?? 0) - MostLanes, 0);
        (columns, lanes) = ([.. columns.Take(MostColumns)], lanes is null ? null : [.. lanes.Take(MostLanes)]);
        foreach (var column in columns)
            column.Count = counts.Where(one => one.Key == column.Key).Sum(one => one.Count);
        foreach (var lane in lanes ?? [])
            lane.Count = counts.Where(one => one.Other == lane.Key).Sum(one => one.Count);

        var shown = lanesBy is null ? found.FirstByPlace(by, [.. columns.Where(column => column.Count > 0).Select(column => column.Key)], each).Select(card => (Column: card.Key, Lane: "", card.TaskId)).ToList()
            : [.. found.FirstInCells(by, lanesBy, [.. columns.Select(column => column.Key)], [.. lanes!.Select(lane => lane.Key)], each)];
        var cards = shown.ToLookup(card => (card.Column, card.Lane), card => card.TaskId);
        var tasks = await TaskViewEndpoint.ReadAsync(services, connection, new(), [.. shown.Select(card => card.TaskId).Distinct()], cancellationToken);
        var most = request.ProjectId is int project && by.By == TaskGrouping.Status ? limits.Of(connection, actor, project) : [];
        return TaskLists.Finish(connection, actor, tasks, new TaskBoardResponse
        {
            Columns = [.. columns.Select(column => new TaskBoardColumn { Group = column, Limit = most.GetValueOrDefault(column.Key) })],
            Lanes = lanes, LeftOut = leftOut,
            Cells = [.. counts.Where(one => columns.Any(column => column.Key == one.Key) && (lanes is null || lanes.Any(lane => lane.Key == one.Other)))
                .Select(one => new TaskBoardCell { Column = one.Key, Lane = one.Other, Count = one.Count, TaskIds = [.. cards[(one.Key, one.Other)]] })],
            Entities = tasks, Facts = FactsOf(connection, actor, tasks),
            MayLimit = request.ProjectId is int own && TaskColumnLimits.MayChange(connection, actor, own),
        });
    }

    /// <summary>The next cards of one column. They begin behind a card and not at a number, so a card that somebody moved meanwhile is neither missed nor shown twice.</summary>
    [HttpPost]
    public async Task<TaskBoardMoreResponse> More(IDbConnection connection, TaskBoardMoreRequest request, [FromServices] IServiceProvider services, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        var (found, by, lanesBy) = await FindAsync(connection, actor, request, services, cancellationToken);
        if (lanesBy is not null)
            found = found.And(lanesBy.Holds(request.Lane ?? ""));
        if (request.AfterId is int last)
            found = found.And($"""T0."Position" > (SELECT a."Position" FROM "Tasks" a WHERE a."TaskId" = {last} AND {TaskAccess.SeesTask(actor, "a")})""");
        var ids = found.FirstByPlace(by, [request.Column ?? ""], EachOf(request)).Select(card => card.TaskId).ToList();
        var tasks = await TaskViewEndpoint.ReadAsync(services, connection, new(), ids, cancellationToken);
        return TaskLists.Finish(connection, actor, tasks, new TaskBoardMoreResponse { TaskIds = ids, Entities = tasks, Facts = FactsOf(connection, actor, tasks) });
    }

    [HttpPost]
    public ServiceResponse SetLimit(IUnitOfWork uow, TaskLimitRequest request)
    {
        limits.Set(uow, actors.Current, request ?? new());
        return new();
    }

    private async Task<(TaskFound Found, TaskGrouping By, TaskGrouping? Lanes)> FindAsync(IDbConnection connection, TaskActor actor, TaskBoardRequest request, IServiceProvider services, CancellationToken cancellationToken)
    {
        var (columns, lanes) = (request.Columns ?? TaskGrouping.Status, request.Lanes);
        if (!ColumnsBy.Contains(columns) || (lanes is not null && (!LanesBy.Contains(lanes) || lanes == columns)))
            throw new ValidationError("InvalidFilter", nameof(request.Columns), "The board cannot be divided like this.");
        if (request.ProjectId is int project)
        {
            // The names of the columns are those of the project, so it has to be one that this person sees.
            if (TaskAccess.LevelOf(connection, actor, project) is null)
                throw new ValidationError("NoSuchProject", nameof(request.ProjectId), TaskRuleTexts.NoSuchProject.ToString(texts));
            (request.EqualityFilter ??= [])[nameof(TaskRow.ProjectId)] = project;
        }
        var now = clock.GetUtcNow();
        var handler = services.GetRequiredService<ITaskListHandler>();
        handler.Filter = request.Filter ?? new();
        handler.Filter.Archived = null;
        request.Sort = null;
        var found = await TaskFound.ReadAsync(connection, handler, request, cancellationToken);
        if (request.FinishedDays is >= 0 and <= MostDays and int days)
            found = found.And($"""
                (T0."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') OR COALESCE(T0."CompletedDate", T0."UpdateDate", T0."InsertDate") >= TIMESTAMPTZ '{now.UtcDateTime.AddDays(-days):yyyy-MM-dd HH:mm:ss}Z')
                """);
        return (found, Group(columns), lanes is null ? null : Group(lanes));

        TaskGrouping Group(string by) => TaskGrouping.Of(by, actor, request.ProjectId, () => ReaderZone.Of(request.TimeZone), now, texts);
    }

    private static int EachOf(TaskBoardRequest request) => request.Cards is > 0 and <= MostCards and int cards ? cards : UsualCards;

    private static List<string> StatusesOf(IDbConnection connection, int? projectId) => projectId is null ? [.. StringEnum.GetValues<TaskState>()]
        : [.. connection.Query<string>("""SELECT s."StatusId"::text FROM "TaskStatuses" s JOIN "Projects" p USING ("WorkflowId") WHERE p."ProjectId" = @projectId""", new { projectId })];

    private Dictionary<string, IReadOnlyDictionary<int, TaskCount>> FactsOf(IDbConnection connection, TaskActor actor, List<TaskRow> tasks)
    {
        var ids = tasks.Select(task => task.TaskId!.Value).ToList();
        // The rows have their subtasks already.
        return ids.Count == 0 ? [] : words.Facts.Where(fact => fact is not SubtaskFact).ToDictionary(fact => fact.Key, fact => fact.Count(connection, actor, ids));
    }
}
