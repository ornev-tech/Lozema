using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TaskSaveRequest : ServiceRequest
{
    /// <summary>The same for every try to add this one task, see <see cref="HandledRequests"/>. Only for a new one.</summary>
    public Guid? RequestId { get; set; }
    /// <summary>Only for a change.</summary>
    public int? TaskId { get; set; }
    /// <summary>Of the task as the person saw it. Needed for a change.</summary>
    public int? Version { get; set; }
    /// <summary>Only the fields that are named here are written.</summary>
    public TaskRow? Entity { get; set; }
    /// <summary>For a new task: the records that it is about.</summary>
    public List<TaskRecordRequest>? Records { get; set; }
}

public sealed class TaskRecordRequest : ServiceRequest
{
    public int TaskId { get; set; }
    public string? RecordType { get; set; }
    public string? RecordId { get; set; }
}

public sealed class TaskSaveResponse : ServiceResponse
{
    public required int TaskId { get; init; }
}

public sealed class TaskMoveRequest : ServiceRequest
{
    public TaskMove? Move { get; set; }
}

public sealed class TaskIdRequest : ServiceRequest
{
    public int TaskId { get; set; }
}

public sealed class TaskFollowRequest : ServiceRequest
{
    public int TaskId { get; set; }
    public bool Follow { get; set; }
}

public sealed class TasksRequest : ServiceRequest
{
    public List<int>? TaskIds { get; set; }
}

public sealed class TasksUpdateRequest : ServiceRequest
{
    public List<int>? TaskIds { get; set; }
    /// <summary>What becomes the same in all of them. What it does not name stays, also what somebody else changed a moment ago.</summary>
    public TaskRow? Entity { get; set; }
}

public sealed class TasksResponse : ServiceResponse
{
    public required IReadOnlyList<TaskFailure> Failed { get; init; }
}

public sealed class TaskResponse : ServiceResponse
{
    public required TaskRow Entity { get; init; }
    public required TaskRights Rights { get; init; }
    /// <summary>The names of everybody in the lists of the task.</summary>
    public required IReadOnlyDictionary<string, string> People { get; init; }
    public required IReadOnlyList<TaskRecord> Records { get; init; }
}

public sealed class TaskListResponse : ListResponse<TaskRow>, ITaskAnswer
{
    /// <summary>The names of everybody in the lists of these tasks.</summary>
    public IReadOnlyDictionary<string, string> People { get; set; } = new Dictionary<string, string>();
    public IReadOnlyDictionary<int, IReadOnlyDictionary<int, object>> OwnValues { get; set; } = new Dictionary<int, IReadOnlyDictionary<int, object>>();
}

public sealed class TaskHistoryRequest : ServiceRequest
{
    public int TaskId { get; set; }
    /// <summary>The oldest event that the page has.</summary>
    public long? Before { get; set; }
}

public sealed class TaskHistoryResponse : ServiceResponse
{
    public required IReadOnlyList<TaskEvent> Events { get; init; }
    public required IReadOnlyDictionary<string, string> People { get; init; }
}

public sealed class TaskCounts : ServiceResponse
{
    public int Assigned { get; set; }
    public int Overdue { get; set; }
    public int Today { get; set; }
    /// <summary>Today and the six days after it.</summary>
    public int Week { get; set; }
    public int Upcoming { get; set; }
    public int NoDate { get; set; }
    public int Created { get; set; }
    public int Delegated { get; set; }
    public int Watching { get; set; }
    public int Reviewing { get; set; }
}

public sealed class TaskExportRequest : ExportRequest
{
    public TaskFilter? Filter { get; set; }
}

public sealed class PersonChoice
{
    public int UserId { get; set; }
    public string Name { get; set; } = "";
}

public sealed class PeopleResponse : ServiceResponse
{
    public required IReadOnlyList<PersonChoice> People { get; init; }
}

/// <summary>Each method asks the rights for the task it is about, see <see cref="TaskDesk"/>. The contract in words: docs/tasks/api.md.</summary>
[Route("Services/Tasks/Task/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskEndpoint(TaskActors actors, TaskDesk desk, TaskRecords records) : ServiceEndpoint
{
    private const int MostRows = 1000, MostEvents = 50;

    [HttpPost]
    public async Task<TaskListResponse> List(IDbConnection connection, TaskListRequest request, [FromServices] ITaskListHandler handler, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handler);
        handler.Filter = request.Filter ?? new();
        if (request.Take is not (> 0 and <= MostRows))
            request.Take = MostRows;
        var found = await handler.ListAsync(connection, request, cancellationToken);
        var tasks = found.Entities ?? [];
        return TaskLists.Finish(connection, actors.Current, tasks, new TaskListResponse { Entities = tasks, TotalCount = found.TotalCount, Skip = found.Skip, Take = found.Take, Values = found.Values });
    }

    [HttpPost]
    public async Task<TaskResponse> Retrieve(IDbConnection connection, TaskIdRequest request, [FromServices] ITaskListHandler handler, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handler);
        var actor = actors.Current;
        // The list knows which names this person may read, so the task comes from it as well.
        var stored = desk.Seen(connection, actor, request.TaskId, null);
        handler.Filter = new() { Archived = stored.ArchivedDate is not null };
        var found = await handler.ListAsync(connection, new ListRequest { EqualityFilter = new() { [nameof(TaskRow.TaskId)] = request.TaskId }, ColumnSelection = ColumnSelection.Details, Take = 1, ExcludeTotalCount = true }, cancellationToken);
        var task = found.Entities[0];
        TaskLists.Fill(connection, [task]);
        return new()
        {
            Entity = task, Rights = TaskAccess.RightsTo(connection, actor, [request.TaskId])[request.TaskId], People = TaskDesk.NamesOf(connection, TaskLists.PeopleIn(task)), Records = records.OfTask(connection, actor, request.TaskId),
        };
    }

    [HttpPost]
    public TaskSaveResponse Create(IUnitOfWork uow, TaskSaveRequest request, [FromServices] HandledRequests handled)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handled);
        if (!handled.IsNew(uow.Connection, request.RequestId, "Task.Create", request))
            return new() { TaskId = HandledRequests.RecordOf(uow.Connection, request.RequestId!.Value) };
        var actor = actors.Current;
        var id = desk.Create(uow, actor, request.Entity ?? new());
        foreach (var record in request.Records ?? [])
            records.Link(uow, actor, id, record.RecordType, record.RecordId);
        HandledRequests.Remember(uow.Connection, request.RequestId!.Value, id);
        return new() { TaskId = id };
    }

    [HttpPost]
    public TaskSaveResponse Update(IUnitOfWork uow, TaskSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var id = request.TaskId ?? throw new ValidationError("Required", nameof(request.TaskId), "TaskId is needed.");
        desk.Update(uow, actors.Current, id, request.Entity ?? new(), request.Version ?? throw new ValidationError("Required", nameof(request.Version), "Version is needed."));
        return new() { TaskId = id };
    }

    [HttpPost]
    public TasksResponse UpdateMany(IUnitOfWork uow, TasksUpdateRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var (actor, wish) = (actors.Current, request.Entity ?? new());
        return new() { Failed = desk.Each(uow, actor, request.TaskIds, id => desk.Update(uow, actor, id, wish, version: null)) };
    }

    [HttpPost]
    public TaskSaveResponse Move(IUnitOfWork uow, TaskMoveRequest request)
    {
        var move = request?.Move ?? new();
        desk.Move(uow, actors.Current, move);
        return new() { TaskId = move.TaskId };
    }

    [HttpPost]
    public TasksResponse Archive(IUnitOfWork uow, TasksRequest request) => Many(uow, request, desk.Archive);

    [HttpPost]
    public TasksResponse Restore(IUnitOfWork uow, TasksRequest request) => Many(uow, request, desk.Restore);

    [HttpPost]
    public TasksResponse Delete(IUnitOfWork uow, TasksRequest request) => Many(uow, request, desk.Delete);

    [HttpPost]
    public ServiceResponse Follow(IUnitOfWork uow, TaskFollowRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Follow(uow, actors.Current, request.TaskId, request.Follow);
        return new();
    }

    /// <summary>What happened to the task, the newest first, in pages.</summary>
    [HttpPost]
    public TaskHistoryResponse History(IDbConnection connection, TaskHistoryRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Seen(connection, actors.Current, request.TaskId, null);
        var events = TaskEvents.Read(connection, request.TaskId, request.Before, MostEvents);
        return new()
        {
            Events = events,
            People = TaskDesk.NamesOf(connection, events.SelectMany(one => new[] { one.UserId, one.Kind == TaskEventKinds.Assigned ? Id(one.Data.From) : null, one.Kind == TaskEventKinds.Assigned ? Id(one.Data.To) : null }.OfType<int>()
                .Concat(one.Data.Added ?? []).Concat(one.Data.Removed ?? []))),
        };

        static int? Id(string? text) => int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var id) ? id : null;
    }

    /// <summary>The numbers beside the views of "My tasks". What is due counts only what is assigned to the person and still open.</summary>
    [HttpPost]
    public TaskCounts Count(IDbConnection connection, TaskListRequest request, [FromServices] TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(clock);
        var actor = actors.Current;
        var (zone, now) = (ReaderZone.Of(request.TimeZone), clock.GetUtcNow());
        var mine = Scope(TaskScopes.Assigned);
        return connection.Query<TaskCounts>($"""
            SELECT count(*) FILTER (WHERE {mine})::int AS "Assigned", count(*) FILTER (WHERE {mine} AND {Due(TaskDue.Overdue)})::int AS "Overdue", count(*) FILTER (WHERE {mine} AND {Due(TaskDue.Today)})::int AS "Today",
                count(*) FILTER (WHERE {mine} AND {Due(TaskDue.Week)})::int AS "Week", count(*) FILTER (WHERE {mine} AND {Due(TaskDue.Upcoming)})::int AS "Upcoming", count(*) FILTER (WHERE {mine} AND {Due(TaskDue.None)})::int AS "NoDate",
                count(*) FILTER (WHERE {Scope(TaskScopes.Created)})::int AS "Created", count(*) FILTER (WHERE {Scope(TaskScopes.Delegated)})::int AS "Delegated",
                count(*) FILTER (WHERE {Scope(TaskScopes.Watching)})::int AS "Watching", count(*) FILTER (WHERE {Scope(TaskScopes.Reviewing)})::int AS "Reviewing"
            FROM "Tasks" t WHERE t."TaskId" IN (
                    SELECT "TaskId" FROM "Tasks" WHERE "AssigneeId" = @me UNION SELECT "TaskId" FROM "Tasks" WHERE "OwnerId" = @me
                    UNION SELECT "TaskId" FROM "Tasks" WHERE "InsertUserId" = @me UNION SELECT "TaskId" FROM "TaskPeople" WHERE "UserId" = @me)
                AND t."ArchivedDate" IS NULL AND t."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND {TaskAccess.SeesTask(actor, "t")}
            """, new { me = actor.UserId }).Single();

        string Scope(string scope) => TaskScopes.Condition(scope, actor.UserId, "t")!;
        string Due(string due) => TaskDue.Condition(due, zone, now, "t")!;
    }

    [HttpPost]
    public ServiceResponse Link(IUnitOfWork uow, TaskRecordRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        records.Link(uow, actors.Current, request.TaskId, request.RecordType, request.RecordId);
        return new();
    }

    [HttpPost]
    public ServiceResponse Unlink(IUnitOfWork uow, TaskRecordRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        records.Unlink(uow, actors.Current, request.TaskId, request.RecordType, request.RecordId);
        return new();
    }

    [HttpPost]
    public PeopleResponse People(IDbConnection connection, ServiceRequest request, [FromServices] Notices.NoticeStore people)
    {
        ArgumentNullException.ThrowIfNull(people);
        return new() { People = TaskDesk.Choices(connection, people) };
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Export)]
    public Task<FileContentResult> Export(IUnitOfWork uow, TaskExportRequest request, [FromServices] ITaskListHandler handler, [FromServices] ListExport export, [FromServices] ITextLocalizer texts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handler);
        ArgumentNullException.ThrowIfNull(export);
        // The export asks the list without a time zone, and what is due today depends on it.
        (handler.Filter, handler.TimeZone) = (request.Filter ?? new(), request.TimeZone);
        var fields = TaskRow.Fields;
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        var (kinds, priorities) = (EnumNames.Of(typeof(TaskKind), texts), EnumNames.Of(typeof(TaskPriority), texts));
        return export.WriteAsync(uow, request, handler, "tasks",
        [
            .. new ExportColumn<TaskRow>[] {
            new(fields.TaskId.GetTitle(texts), task => $"T-{task.TaskId}"),
            new(fields.Title.GetTitle(texts), task => task.Title),
            new(fields.Kind.GetTitle(texts), task => kinds[task.Kind!]),
            new(fields.StatusId.GetTitle(texts), task => (isEnglish ? task.StatusEnglishName : null) ?? task.StatusArabicName),
            new(fields.Priority.GetTitle(texts), task => priorities[task.Priority!]),
            new(fields.ProjectId.GetTitle(texts), task => task.ProjectName),
            new(fields.OwnerId.GetTitle(texts), task => task.OwnerName),
            new(fields.AssigneeId.GetTitle(texts), task => task.AssigneeName),
            new(fields.TeamId.GetTitle(texts), task => (isEnglish ? task.TeamEnglishName : null) ?? task.TeamArabicName),
            new(fields.StartDate.GetTitle(texts), task => task.StartDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)),
            new(fields.DueDate.GetTitle(texts), task => task.DueDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)),
            new(fields.Progress.GetTitle(texts), task => task.Progress),
            new(fields.CompletedDate.GetTitle(texts), task => task.CompletedDate),
            new(fields.LastChanged.GetTitle(texts), task => task.LastChanged),
            },
            .. TaskFieldExport.Columns(uow.Connection, actors.Current, request.EqualityFilter, texts),
        ], cancellationToken);
    }

    private TasksResponse Many(IUnitOfWork uow, TasksRequest request, Action<IUnitOfWork, TaskActor, int> act)
    {
        var actor = actors.Current;
        return new() { Failed = desk.Each(uow, actor, request?.TaskIds, id => act(uow, actor, id)) };
    }
}
