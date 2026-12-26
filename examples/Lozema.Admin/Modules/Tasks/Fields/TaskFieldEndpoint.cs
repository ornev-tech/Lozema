using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TaskFieldsRequest : ServiceRequest
{
    /// <summary>Those that are switched off as well, for the page that keeps them.</summary>
    public bool WithInactive { get; set; }
}

public sealed class TaskFieldSaveRequest : ServiceRequest
{
    /// <summary>Null for a new one.</summary>
    public int? FieldId { get; set; }
    public int? Version { get; set; }
    /// <summary>All of it. A choice that is missing is taken away.</summary>
    public TaskField? Entity { get; set; }
}

public sealed class TaskFieldOrderRequest : ServiceRequest
{
    /// <summary>Null for the fields of the company.</summary>
    public int? ProjectId { get; set; }
    public List<int>? FieldIds { get; set; }
}

public sealed class TaskFieldsResponse : ServiceResponse
{
    public required IReadOnlyList<TaskField> Fields { get; init; }
    /// <summary>After <c>Save</c>: which one it was.</summary>
    public int? SavedId { get; init; }
}

public sealed class TaskFieldValuesRequest : ServiceRequest
{
    public int TaskId { get; set; }
    public int? Version { get; set; }
    /// <summary>Only the fields that change. Null empties one.</summary>
    public Dictionary<int, JsonElement>? Values { get; set; }
}

public sealed class TaskFieldValuesResponse : ServiceResponse
{
    /// <summary>The fields that this task has, for this reader.</summary>
    public required IReadOnlyList<TaskField> Fields { get; init; }
    public required IReadOnlyDictionary<int, object> Values { get; init; }
    public required IReadOnlyDictionary<string, string> People { get; init; }
}

/// <summary>Every change of the fields answers with all of them as they are now.</summary>
[Route("Services/Tasks/Field/[action]")]
[ConnectionKey(typeof(TaskFieldRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskFieldEndpoint(TaskActors actors, TaskFieldDesk desk, TaskFieldValues values, TaskDesk tasks) : ServiceEndpoint
{
    [HttpPost]
    public TaskFieldsResponse List(IDbConnection connection, TaskFieldsRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { Fields = TaskFieldDesk.Read(connection, actors.Current, request.WithInactive) };
    }

    [HttpPost]
    public TaskFieldsResponse Save(IUnitOfWork uow, TaskFieldSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        return All(uow, desk.Save(uow, actors.Current, request.FieldId, request.Entity ?? new(), request.Version));
    }

    [HttpPost]
    public TaskFieldsResponse Delete(IUnitOfWork uow, TaskFieldSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.Delete(uow, actors.Current, request.FieldId ?? 0);
        return All(uow, null);
    }

    [HttpPost]
    public TaskFieldsResponse Sort(IUnitOfWork uow, TaskFieldOrderRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.Sort(uow, actors.Current, request.ProjectId, request.FieldIds);
        return All(uow, null);
    }

    private TaskFieldsResponse All(IUnitOfWork uow, int? savedId) => new() { Fields = TaskFieldDesk.Read(uow.Connection, actors.Current, withInactive: true), SavedId = savedId };

    [HttpPost]
    public TaskFieldValuesResponse OfTask(IDbConnection connection, TaskIdRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Values(connection, request.TaskId);
    }

    [HttpPost]
    public TaskFieldValuesResponse SetValues(IUnitOfWork uow, TaskFieldValuesRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        values.Write(uow, actors.Current, request.TaskId, request.Values ?? [], request.Version ?? throw new ValidationError("Required", nameof(request.Version), "Version is needed."));
        return Values(uow.Connection, request.TaskId);
    }

    private TaskFieldValuesResponse Values(IDbConnection connection, int taskId)
    {
        var actor = actors.Current;
        var projectId = tasks.Seen(connection, actor, taskId, null).ProjectId;
        var fields = TaskFieldDesk.Read(connection, actor).Where(field => field.ProjectId is null || field.ProjectId == projectId).ToList();
        var own = TaskFieldValues.Of(connection, fields, [taskId]).GetValueOrDefault(taskId) ?? new Dictionary<int, object>();
        return new() { Fields = fields, Values = own, People = TaskDesk.NamesOf(connection, fields.Where(field => field.Kind == TaskFieldKind.Person).Select(field => own.GetValueOrDefault(field.FieldId)).OfType<int>()) };
    }
}
