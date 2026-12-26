using System.Data;
using Lozema.Admin.Audit;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Lozema.Admin.Tasks;

/// <summary>Order among the projects of a company. Everybody who opens the tasks reads the names; <see cref="ProjectFolders"/> writes them.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("ProjectFolders")]
[DisplayText("مجلدات المشاريع"), InstanceName("مجلد مشاريع")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.Projects)]
public sealed class ProjectFolderRow : Row<ProjectFolderRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("رقم المجلد"), Identity, IdProperty]
    public int? FolderId { get => fields.FolderId[this]; set => fields.FolderId[this] = value; }

    [DisplayText("اسم المجلد"), Size(100), NotNull, NameProperty]
    public string? Name { get => fields.Name[this]; set => fields.Name[this] = value; }

    [DisplayText("الترتيب"), NotNull]
    public int? Position { get => fields.Position[this]; set => fields.Position[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field FolderId = null!;
        public StringField Name = null!;
        public Int32Field Position = null!;
    }
}

public sealed class ProjectFolder
{
    public int FolderId { get; set; }
    public string Name { get; set; } = "";
    /// <summary>Projects outside the archive that the reader sees.</summary>
    public int Projects { get; set; }
}

public sealed class ProjectFolders(AuditLog log, ITextLocalizer texts)
{
    private const int LongestName = 100;

    public static IReadOnlyList<ProjectFolder> List(IDbConnection connection, TaskActor actor)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return [.. connection.Query<ProjectFolder>($"""
            SELECT f."FolderId", f."Name", (SELECT count(*)::int FROM "Projects" p WHERE p."FolderId" = f."FolderId" AND p."ArchivedDate" IS NULL AND {TaskAccess.SeesProject(actor, "p")}) AS "Projects"
            FROM "ProjectFolders" f WHERE f."CompanyId" = @CompanyId ORDER BY f."Position", f."Name", f."FolderId"
            """, new { actor.CompanyId })];
    }

    /// <param name="folderId">Null for a new folder, which becomes the last one.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? folderId, string? name)
    {
        var connection = Begin(uow, actor);
        name = name.TrimToNull();
        if (name is null || name.Length > LongestName)
            throw Refuse("NameNeeded", nameof(ProjectFolder.Name), TaskRuleTexts.NameNeeded, LongestName);
        var before = folderId is int id ? Stored(connection, actor, id) : null;
        try
        {
            if (before is null)
                folderId = connection.Query<int>("""
                    INSERT INTO "ProjectFolders" ("CompanyId", "Name", "Position") SELECT @CompanyId, @name, COALESCE(max("Position"), 0) + 1 FROM "ProjectFolders" WHERE "CompanyId" = @CompanyId RETURNING "FolderId"
                    """, new { actor.CompanyId, name }).Single();
            else
                connection.Execute("""UPDATE "ProjectFolders" SET "Name" = @name WHERE "FolderId" = @folderId""", new { folderId, name });
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw Refuse("NameTaken", nameof(ProjectFolder.Name), TaskRuleTexts.NameTaken);
        }
        var after = Stored(connection, actor, folderId!.Value);
        log.Write(connection, before is null ? AuditActions.Insert : AuditActions.Update, after, AuditLog.Compare(before, after));
        return folderId.Value;
    }

    /// <summary>Its projects stay and are in no folder then.</summary>
    public void Delete(IUnitOfWork uow, TaskActor actor, int folderId)
    {
        var connection = Begin(uow, actor);
        var before = Stored(connection, actor, folderId);
        connection.Execute("""DELETE FROM "ProjectFolders" WHERE "FolderId" = @folderId""", new { folderId });
        log.Write(connection, AuditActions.Delete, before, AuditLog.Compare(before, null));
    }

    /// <summary>All folders of the company in their new order. Somebody who does not know of a new one would move it without seeing it.</summary>
    public void Sort(IUnitOfWork uow, TaskActor actor, IReadOnlyList<int>? folderIds)
    {
        var connection = Begin(uow, actor);
        var own = connection.Query<int>("""SELECT "FolderId" FROM "ProjectFolders" WHERE "CompanyId" = @CompanyId""", new { actor.CompanyId }).ToHashSet();
        if (folderIds is null || folderIds.Count != own.Count || !own.SetEquals(folderIds))
            throw Refuse("WrongOrder", null, ProjectRuleTexts.WrongOrder);
        connection.Execute("""UPDATE "ProjectFolders" f SET "Position" = o.place FROM unnest(@ids) WITH ORDINALITY o (id, place) WHERE f."FolderId" = o.id AND f."Position" <> o.place""", new { ids = folderIds.ToArray() });
    }

    private IDbConnection Begin(IUnitOfWork uow, TaskActor actor)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        if (!actor.Has(TaskPermissions.Projects))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        // One change of the folders at a time, so that an order never misses one that is just being added.
        uow.Connection.Execute("""SELECT pg_advisory_xact_lock(hashtext('Tasks.Folders'), @CompanyId)""", new { actor.CompanyId });
        return uow.Connection;
    }

    private ProjectFolderRow Stored(IDbConnection connection, TaskActor actor, int folderId) =>
        connection.Query<int>("""SELECT 1 FROM "ProjectFolders" WHERE "FolderId" = @folderId AND "CompanyId" = @CompanyId""", new { folderId, actor.CompanyId }).Any()
            ? connection.ById<ProjectFolderRow>(folderId) : throw Refuse("EntityNotFound", null, ProjectRuleTexts.NoSuchFolder);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

public sealed class ProjectFolderRequest : ServiceRequest
{
    /// <summary>Null for a new folder.</summary>
    public int? FolderId { get; set; }
    public string? Name { get; set; }
}

public sealed class ProjectFolderOrderRequest : ServiceRequest
{
    public List<int>? FolderIds { get; set; }
}

public sealed class ProjectFoldersResponse : ServiceResponse
{
    public required IReadOnlyList<ProjectFolder> Folders { get; init; }
}

/// <summary>Every change answers with all folders as they are now.</summary>
[Route("Services/Tasks/ProjectFolder/[action]")]
[ConnectionKey(typeof(ProjectFolderRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class ProjectFolderEndpoint(TaskActors actors, ProjectFolders folders) : ServiceEndpoint
{
    [HttpPost]
    public ProjectFoldersResponse List(IDbConnection connection, ServiceRequest request) => All(connection);

    [HttpPost, ServiceAuthorize(TaskPermissions.Projects)]
    public ProjectFoldersResponse Save(IUnitOfWork uow, ProjectFolderRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        folders.Save(uow, actors.Current, request?.FolderId, request?.Name);
        return All(uow.Connection);
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Projects)]
    public ProjectFoldersResponse Delete(IUnitOfWork uow, ProjectFolderRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        folders.Delete(uow, actors.Current, request?.FolderId ?? 0);
        return All(uow.Connection);
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Projects)]
    public ProjectFoldersResponse Sort(IUnitOfWork uow, ProjectFolderOrderRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        folders.Sort(uow, actors.Current, request?.FolderIds);
        return All(uow.Connection);
    }

    private ProjectFoldersResponse All(IDbConnection connection) => new() { Folders = ProjectFolders.List(connection, actors.Current) };
}
