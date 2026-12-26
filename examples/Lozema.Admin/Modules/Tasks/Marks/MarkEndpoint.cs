using System.Data;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TaskMarkRequest : ServiceRequest
{
    public int TaskId { get; set; }
    /// <summary>On or off. Not for <see cref="MarkEndpoint.Seen"/>.</summary>
    public bool On { get; set; }
}

/// <summary>What a person keeps for themselves about tasks. It changes no task, so it needs no right to change one, and nobody is told.</summary>
[Route("Services/Tasks/Mark/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class MarkEndpoint(TaskActors actors, TaskDesk desk, TimeProvider clock) : ServiceEndpoint
{
    [HttpPost]
    public ServiceResponse Favorite(IUnitOfWork uow, TaskMarkRequest request) => Write(uow, request, "IsFavorite", request?.On);

    /// <summary>No more notices about this task, also while the person follows it.</summary>
    [HttpPost]
    public ServiceResponse Mute(IUnitOfWork uow, TaskMarkRequest request) => Write(uow, request, "IsMuted", request?.On);

    /// <summary>The person looks at the task now.</summary>
    [HttpPost]
    public ServiceResponse Seen(IUnitOfWork uow, TaskMarkRequest request) => Write(uow, request, "SeenAt", clock.GetUtcNow());

    /// <summary>The own order of these tasks, from the first to the last. Others keep their place.</summary>
    [HttpPost]
    public ServiceResponse Arrange(IUnitOfWork uow, TasksRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var ids = (request.TaskIds ?? []).Distinct().ToArray();
        if (ids.Length > TaskDesk.MostAtOnce)
            throw new ValidationError("TooMany", nameof(request.TaskIds), $"At most {TaskDesk.MostAtOnce} tasks.");
        var actor = actors.Current;
        // In the order of the keys, so that two windows of one person do not wait for each other.
        uow.Connection.Execute($"""
            INSERT INTO "TaskMarks" ("UserId", "TaskId", "Place")
            SELECT @me, t."TaskId", w.place FROM unnest(@ids) WITH ORDINALITY w (id, place) JOIN "Tasks" t ON t."TaskId" = w.id WHERE {TaskAccess.SeesTask(actor, "t")} ORDER BY t."TaskId"
            ON CONFLICT ("UserId", "TaskId") DO UPDATE SET "Place" = EXCLUDED."Place"
            """, new { me = actor.UserId, ids });
        return new();
    }

    /// <param name="column">A name from this file, never from a request.</param>
    private ServiceResponse Write(IUnitOfWork uow, TaskMarkRequest? request, string column, object? value)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        desk.Seen(uow.Connection, actor, request.TaskId, null);
        uow.Connection.Execute($"""
            INSERT INTO "TaskMarks" ("UserId", "TaskId", "{column}") VALUES (@me, @task, @value) ON CONFLICT ("UserId", "TaskId") DO UPDATE SET "{column}" = EXCLUDED."{column}"
            """, new Dictionary<string, object?> { ["me"] = actor.UserId, ["task"] = request.TaskId, ["value"] = value });
        return new();
    }
}
