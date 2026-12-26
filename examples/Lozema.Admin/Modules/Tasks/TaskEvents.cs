using System.Data;
using System.Text.Json;
using System.Text.Json.Serialization;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>Stored, so none of them ever changes its name.</summary>
public static class TaskEventKinds
{
    public const string Created = "created", Changed = "changed", Status = "status", Assigned = "assigned", People = "people", Priority = "priority", Due = "due",
        Archived = "archived", Restored = "restored", Linked = "linked", Unlinked = "unlinked";
}

/// <summary>What an event says besides its kind. Values are keys; the names behind them are read when somebody looks.</summary>
public sealed class TaskEventData
{
    /// <summary>For <see cref="TaskEventKinds.Changed"/>: the fields, without what has an event of its own.</summary>
    public IReadOnlyList<FieldChange>? Fields { get; init; }
    /// <summary>The value before and after: a status, a person, a priority or a day.</summary>
    public string? From { get; init; }
    public string? To { get; init; }
    /// <summary>For a status: what both mean, so that reports need no workflow of that time.</summary>
    public string? FromState { get; init; }
    public string? ToState { get; init; }
    /// <summary>For <see cref="TaskEventKinds.People"/>.</summary>
    public string? Role { get; init; }
    public IReadOnlyList<int>? Added { get; init; }
    public IReadOnlyList<int>? Removed { get; init; }
    /// <summary>For a link to a record.</summary>
    public string? RecordType { get; init; }
    public string? RecordId { get; init; }

    [JsonIgnore]
    public bool IsCompletion => ToState == TaskState.Done && FromState != TaskState.Done;
    [JsonIgnore]
    public bool IsReopening => FromState is not null && !TaskState.IsOpen(FromState) && TaskState.IsOpen(ToState);
}

public sealed record TaskEvent(long EventId, int TaskId, string Kind, int? UserId, DateTime Time, TaskEventData Data);

/// <summary>
/// How another part of the module, such as notices, approvals or automation, takes part in every change of a task, whichever page, rule or
/// job makes it. Register it with <c>AddSingleton&lt;ITaskListener, …&gt;</c>. Both methods run in the transaction of the change.
/// </summary>
public interface ITaskListener
{
    /// <summary>Throw a <see cref="ValidationError"/> to refuse the change.</summary>
    /// <param name="before">Null for a new task.</param>
    /// <param name="after">As it is about to be stored.</param>
    void Check(IUnitOfWork uow, TaskActor actor, TaskRow? before, TaskRow after) { }

    /// <summary>After everything is stored. Work that takes long, or may fail alone, belongs into a job that reads "TaskEvents".</summary>
    void Happened(IUnitOfWork uow, TaskActor actor, TaskRow task, IReadOnlyList<TaskEvent> events) { }
}

public sealed class TaskEvents(IEnumerable<ITaskListener> listeners, TimeProvider clock)
{
    internal static readonly JsonSerializerOptions Form = new() { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private readonly ITaskListener[] all = [.. listeners];

    public void Check(IUnitOfWork uow, TaskActor actor, TaskRow? before, TaskRow after)
    {
        foreach (var listener in all)
            listener.Check(uow, actor, before, after);
    }

    public void Tell(IUnitOfWork uow, TaskActor actor, TaskRow task, IEnumerable<(string Kind, TaskEventData Data)> happened)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(task);
        var now = clock.GetUtcNow();
        var events = happened.Select(one => new TaskEvent(uow.Connection.Query<long>("""
            INSERT INTO "TaskEvents" ("TaskId", "Time", "UserId", "Kind", "Data") VALUES (@task, @now, @user, @kind, @data::jsonb) RETURNING "EventId"
            """, new { task = task.TaskId, now, user = actor.UserId, kind = one.Kind, data = JsonSerializer.Serialize(one.Data, Form) }).Single(),
            task.TaskId!.Value, one.Kind, actor.UserId, now.UtcDateTime, one.Data)).ToList();
        if (events.Count > 0)
            foreach (var listener in all)
                listener.Happened(uow, actor, task, events);
    }

    private sealed class Stored
    {
        public long EventId { get; set; }
        public int TaskId { get; set; }
        public DateTime Time { get; set; }
        public int? UserId { get; set; }
        public string Kind { get; set; } = "";
        public string Data { get; set; } = "";
    }

    /// <summary>The newest first. The caller has asked already whether the reader may see the task.</summary>
    public static IReadOnlyList<TaskEvent> Read(IDbConnection connection, int taskId, long? before, int most) =>
        [.. connection.Query<Stored>("""
            SELECT "EventId", "TaskId", "Time", "UserId", "Kind", "Data"::text AS "Data" FROM "TaskEvents"
            WHERE "TaskId" = @taskId AND (@before::bigint IS NULL OR "EventId" < @before) ORDER BY "EventId" DESC LIMIT @most
            """, new { taskId, before, most }).Select(one => new TaskEvent(one.EventId, one.TaskId, one.Kind, one.UserId, DateTime.SpecifyKind(one.Time, DateTimeKind.Utc), JsonSerializer.Deserialize<TaskEventData>(one.Data, Form)!))];
}
