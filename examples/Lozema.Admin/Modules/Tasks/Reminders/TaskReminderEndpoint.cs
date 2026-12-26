using System.Data;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class ReminderListRequest : ServiceRequest
{
    public int TaskId { get; set; }
}

public sealed class ReminderListResponse : ServiceResponse
{
    public required IReadOnlyList<TaskReminder> Reminders { get; init; }
    public required bool IsMuted { get; init; }
}

public sealed class ReminderAddRequest : ServiceRequest
{
    public int TaskId { get; set; }
    public TaskReminder? Reminder { get; set; }
}

public sealed class ReminderRequest : ServiceRequest
{
    public int ReminderId { get; set; }
}

/// <summary>TM-10.2. Each person has their own reminders and sees no others. The contract in words: docs/tasks/notices.md.</summary>
[Route("Services/Tasks/Reminder/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskReminderEndpoint(TaskActors actors, TaskReminders reminders) : ServiceEndpoint
{
    [HttpPost]
    public ReminderListResponse List(IDbConnection connection, ReminderListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Now(connection, actors.Current, request.TaskId);
    }

    [HttpPost]
    public ReminderListResponse Add(IUnitOfWork uow, ReminderAddRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        reminders.Add(uow, actor, request.TaskId, request.Reminder ?? new());
        return Now(uow.Connection, actor, request.TaskId);
    }

    [HttpPost]
    public ServiceResponse Remove(IUnitOfWork uow, ReminderRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        TaskReminders.Remove(uow.Connection, actors.Current, request.ReminderId);
        return new();
    }

    private ReminderListResponse Now(IDbConnection connection, TaskActor actor, int taskId) => new()
    {
        Reminders = reminders.Of(connection, actor, taskId), IsMuted = TaskNotices.IsMuted(connection, actor.UserId, taskId),
    };
}
