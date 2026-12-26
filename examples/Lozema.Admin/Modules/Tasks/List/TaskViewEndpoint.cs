using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TaskGroupsRequest : ListRequest
{
    public TaskFilter? Filter { get; set; }
    /// <summary>One of <see cref="TaskGrouping.All"/>.</summary>
    public string? By { get; set; }
    /// <summary>The keys of the groups that are folded. Their tasks take no place on a page.</summary>
    public List<string>? Folded { get; set; }
}

public sealed class TaskPlace
{
    public required string Group { get; init; }
    public required int TaskId { get; init; }
}

public sealed class TaskGroupsResponse : ServiceResponse, ITaskAnswer
{
    /// <summary>Every group that has a task, in order, also those on other pages.</summary>
    public required IReadOnlyList<TaskGroup> Groups { get; init; }
    /// <summary>The rows of this page. With tags a task can stand in two of them.</summary>
    public required IReadOnlyList<TaskPlace> Places { get; init; }
    public required IReadOnlyList<TaskRow> Entities { get; init; }
    public IReadOnlyDictionary<string, string> People { get; set; } = new Dictionary<string, string>();
    public IReadOnlyDictionary<int, IReadOnlyDictionary<int, object>> OwnValues { get; set; } = new Dictionary<int, IReadOnlyDictionary<int, object>>();
    /// <summary>The rows on all pages.</summary>
    public required int TotalCount { get; init; }
    /// <summary>The tasks, each counted once.</summary>
    public required int Tasks { get; init; }
    public int Skip { get; init; }
    public int Take { get; init; }
}

public sealed class TaskLayoutRequest : ServiceRequest
{
    /// <summary>One of <see cref="TaskLayouts.Views"/>.</summary>
    public string? View { get; set; }
    /// <summary>What the page wrote. Null goes back to the usual look.</summary>
    public string? Content { get; set; }
}

/// <summary>The list of tasks in groups, and how each person arranged the list and the board.</summary>
[Route("Services/Tasks/View/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskViewEndpoint(TaskActors actors, ITextLocalizer texts, TimeProvider clock) : ServiceEndpoint
{
    private const int MostRows = 1000, MostFolded = 1000;

    [HttpPost]
    public async Task<TaskGroupsResponse> Groups(IDbConnection connection, TaskGroupsRequest request, [FromServices] IServiceProvider services, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        var by = TaskGrouping.Of(request.By, actor, ProjectOf(request), () => ReaderZone.Of(request.TimeZone), clock.GetUtcNow(), texts);
        var handler = services.GetRequiredService<ITaskListHandler>();
        handler.Filter = request.Filter ?? new();
        var found = await TaskFound.ReadAsync(connection, handler, request, cancellationToken);

        var counts = found.Count(by).ToDictionary(one => one.Key, one => one.Count);
        var groups = by.Name(connection, counts.Keys);
        foreach (var group in groups)
            group.Count = counts[group.Key];
        var folded = (request.Folded ?? []).Take(MostFolded).ToHashSet();
        var open = groups.Where(group => !folded.Contains(group.Key)).ToList();

        // Only the groups that this page touches are read.
        var (skip, take) = (Math.Max(request.Skip, 0), request.Take is > 0 and <= MostRows ? request.Take : MostRows);
        var (before, first, touched) = (0, 0, new List<string>());
        foreach (var group in open)
        {
            if (before + group.Count > skip && before < skip + take)
            {
                if (touched.Count == 0)
                    first = skip - before;
                touched.Add(group.Key);
            }
            before += group.Count;
        }
        var places = found.Take(by, touched, Math.Max(first, 0), take);
        var tasks = await ReadAsync(services, connection, handler.Filter, [.. places.Select(place => place.TaskId).Distinct()], cancellationToken);
        var known = tasks.Select(task => task.TaskId!.Value).ToHashSet();
        return TaskLists.Finish(connection, actor, tasks, new TaskGroupsResponse
        {
            Groups = groups, Places = [.. places.Where(place => known.Contains(place.TaskId)).Select(place => new TaskPlace { Group = place.Key, TaskId = place.TaskId })],
            Entities = tasks, TotalCount = before, Tasks = by.IsManifold ? found.Total() : counts.Values.Sum(), Skip = skip, Take = take,
        });
    }

    [HttpPost]
    public ServiceResponse SaveLayout(IUnitOfWork uow, TaskLayoutRequest request, [FromServices] TaskLayouts layouts)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(layouts);
        layouts.Save(uow.Connection, actors.Current.UserId, request?.View, request?.Content);
        return new();
    }

    /// <summary>The project that a list is about, when it is one.</summary>
    internal static int? ProjectOf(ListRequest request) =>
        request.EqualityFilter?.GetValueOrDefault(nameof(TaskRow.ProjectId)) is { } value && int.TryParse(Convert.ToString(value, CultureInfo.InvariantCulture), CultureInfo.InvariantCulture, out var project) ? project : null;

    /// <summary>These tasks as the plain list shows them, in no order. The list asks again who may see them.</summary>
    internal static async Task<List<TaskRow>> ReadAsync(IServiceProvider services, IDbConnection connection, TaskFilter filter, List<int> taskIds, CancellationToken cancellationToken)
    {
        if (taskIds.Count == 0)
            return [];
        // A handler keeps what it was asked, so each question gets one of its own.
        var handler = services.GetRequiredService<ITaskListHandler>();
        handler.Filter = new() { Archived = filter.Archived };
        return (await handler.ListAsync(connection, new ListRequest { Criteria = new Criteria(nameof(TaskRow.TaskId)).In(taskIds), Take = taskIds.Count, ExcludeTotalCount = true }, cancellationToken)).Entities;
    }
}

/// <summary>
/// What each person chose for the list and for the board: columns and their widths, what a card shows. It goes with the account to another
/// device. The server only keeps it, and nobody else ever reads it.
/// </summary>
public sealed class TaskLayouts(ITextLocalizer texts)
{
    public const string List = "list", Board = "board";
    public static readonly IReadOnlyList<string> Views = [List, Board];
    private const int Longest = 4000;

    public string? Read(IDbConnection connection, int userId, string view) =>
        connection.Query<string>("""SELECT "Content" FROM "TaskLayouts" WHERE "UserId" = @userId AND "View" = @view""", new { userId, view }).FirstOrDefault();

    public void Save(IDbConnection connection, int userId, string? view, string? content)
    {
        if (view is null || !Views.Contains(view))
            throw new ValidationError("InvalidView", nameof(TaskLayoutRequest.View), "The view is unknown.");
        if (content?.Length > Longest)
            throw new ValidationError("TooLong", nameof(TaskLayoutRequest.Content), TaskViewTexts.LayoutTooLong.ToString(texts));
        if (content is null)
            connection.Execute("""DELETE FROM "TaskLayouts" WHERE "UserId" = @userId AND "View" = @view""", new { userId, view });
        else
            connection.Execute("""
                INSERT INTO "TaskLayouts" ("UserId", "View", "Content") VALUES (@userId, @view, @content) ON CONFLICT ("UserId", "View") DO UPDATE SET "Content" = excluded."Content"
                """, new { userId, view, content });
    }
}
