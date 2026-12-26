using System.Data;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>The records of other modules that a project is about, by the providers that tasks use.</summary>
public sealed class ProjectRecords(TaskRecords records, ProjectDesk desk, AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    private const int MostOfOneProject = 50;

    private sealed class Stored
    {
        public string RecordType { get; set; } = "";
        public string RecordId { get; set; } = "";
    }

    /// <summary>Those that this person may see. Nothing says that there are others. The caller has asked whether the person sees the project.</summary>
    public IReadOnlyList<TaskRecord> OfProject(IDbConnection connection, TaskActor actor, int projectId)
    {
        var links = connection.Query<Stored>("""SELECT "RecordType", "RecordId" FROM "ProjectRecords" WHERE "ProjectId" = @projectId ORDER BY "InsertDate", "RecordType", "RecordId" """, new { projectId }).ToLookup(link => link.RecordType, link => link.RecordId);
        return [.. records.Providers.Where(one => links.Contains(one.RecordType)).SelectMany(one => one.Read(connection, actor, [.. links[one.RecordType]]))];
    }

    public void Change(IUnitOfWork uow, TaskActor actor, int projectId, string? recordType, string? recordId, bool isLinking)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var project = desk.Managed(connection, actor, projectId);
        if (project.ArchivedDate is not null)
            throw new ValidationError("ProjectIsArchived", null, TaskRuleTexts.ProjectIsArchived.ToString(texts));
        var record = records.Seen(connection, actor, recordType, recordId);
        if (isLinking && connection.Query<int>("""SELECT count(*)::int FROM "ProjectRecords" WHERE "ProjectId" = @projectId""", new { projectId }).Single() >= MostOfOneProject)
            throw new ValidationError("TooManyRecords", "RecordId", string.Format(CultureInfo.CurrentCulture, TaskRuleTexts.TooManyRecords.ToString(texts), MostOfOneProject));
        if (connection.Execute(isLinking
            ? """INSERT INTO "ProjectRecords" ("ProjectId", "RecordType", "RecordId", "InsertDate", "InsertUserId") VALUES (@projectId, @RecordType, @RecordId, @now, @UserId) ON CONFLICT DO NOTHING"""
            : """DELETE FROM "ProjectRecords" WHERE "ProjectId" = @projectId AND "RecordType" = @RecordType AND "RecordId" = @RecordId""",
            new { projectId, record.RecordType, record.RecordId, now = clock.GetUtcNow(), actor.UserId }) == 0)
            return;
        var (key, isPersonal) = ($"{record.RecordType} {record.RecordId}", project.Visibility == ProjectVisibility.Personal);
        log.Write(connection, AuditActions.Update, project.GetFields().RowIdentifier, projectId, isPersonal ? $"#{projectId}" : project.Name,
            [isPersonal ? new() { Field = nameof(AuditFieldTexts.LinkedRecords), Type = FieldChange.Secret } : new() { Field = nameof(AuditFieldTexts.LinkedRecords), Old = isLinking ? null : key, New = isLinking ? key : null }]);
    }
}
