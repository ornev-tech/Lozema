using System.Data;
using System.Text.Json;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>A change of the project itself, from the audit log.</summary>
public sealed record ProjectChange(long EntryId, DateTime Time, string? Name, string Action, IReadOnlyList<FieldChange> Changes);

/// <summary>Something that happened to a task of the project.</summary>
public sealed record ProjectTaskEvent(string Title, TaskEvent Event);

public static class ProjectActivity
{
    public const int Most = 50;

    private sealed class Entry
    {
        public long AuditEntryId { get; set; }
        public DateTime Time { get; set; }
        public string? Name { get; set; }
        public string Action { get; set; } = "";
        public string Changes { get; set; } = "";
    }

    private sealed class Happened
    {
        public long EventId { get; set; }
        public int TaskId { get; set; }
        public string Title { get; set; } = "";
        public DateTime Time { get; set; }
        public int? UserId { get; set; }
        public string Kind { get; set; } = "";
        public string Data { get; set; } = "";
    }

    /// <summary>
    /// What was changed in the project, the newest first. Only for its members: whoever just looks at a project of the company does not learn
    /// what stood there before it was opened to everybody. The caller asks for that.
    /// </summary>
    public static IReadOnlyList<ProjectChange> Changes(IDbConnection connection, int projectId, long? before) =>
        [.. connection.Query<Entry>($"""
            SELECT a."AuditEntryId", a."Time", COALESCE(u."DisplayName", a."Username") AS "Name", a."Action", a."Changes"::text AS "Changes" FROM "AuditEntries" a LEFT JOIN "Users" u ON u."UserId" = a."UserId"
            WHERE a."RecordType" = @type AND a."RecordId" = @id AND (@before::bigint IS NULL OR a."AuditEntryId" < @before) ORDER BY a."AuditEntryId" DESC LIMIT {Most}
            """, new { type = ProjectRow.Fields.RowIdentifier, id = projectId.ToString(CultureInfo.InvariantCulture), before })
            .Select(one => new ProjectChange(one.AuditEntryId, DateTime.SpecifyKind(one.Time, DateTimeKind.Utc), one.Name, one.Action, JsonSerializer.Deserialize<List<FieldChange>>(one.Changes, JSON.Defaults.Strict)!))];

    /// <summary>What happened to those tasks of the project that this person sees, the newest first.</summary>
    public static IReadOnlyList<ProjectTaskEvent> Tasks(IDbConnection connection, TaskActor actor, int projectId, long? before) =>
        [.. connection.Query<Happened>($"""
            SELECT e."EventId", e."TaskId", t."Title", e."Time", e."UserId", e."Kind", e."Data"::text AS "Data" FROM "TaskEvents" e JOIN "Tasks" t USING ("TaskId")
            WHERE t."ProjectId" = @projectId AND (@before::bigint IS NULL OR e."EventId" < @before) AND {TaskAccess.SeesTask(actor, "t")} ORDER BY e."EventId" DESC LIMIT {Most}
            """, new { projectId, before })
            .Select(one => new ProjectTaskEvent(one.Title, new(one.EventId, one.TaskId, one.Kind, one.UserId, DateTime.SpecifyKind(one.Time, DateTimeKind.Utc), JsonSerializer.Deserialize<TaskEventData>(one.Data, TaskEvents.Form)!)))];
}
