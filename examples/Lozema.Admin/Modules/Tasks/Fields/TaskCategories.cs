using System.Data;
using Lozema.Admin.Audit;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Lozema.Admin.Tasks;

public sealed class TaskCategory
{
    public int CategoryId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
}

public sealed class TaskCategoryDesk(AuditLog log, ITextLocalizer texts)
{
    private const int LongestName = 100;

    public static IReadOnlyList<TaskCategory> List(IDbConnection connection, TaskActor actor)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return [.. connection.Query<TaskCategory>($"""SELECT "CategoryId", "ArabicName", "EnglishName" FROM "TaskCategories" c WHERE "CompanyId" = @CompanyId ORDER BY {TaskDesk.Name("c")}, "CategoryId" """, new { actor.CompanyId })];
    }

    public void Save(IUnitOfWork uow, TaskActor actor, TaskCategory wish, bool isNew)
    {
        ArgumentNullException.ThrowIfNull(wish);
        var connection = Begin(uow, actor);
        var before = isNew ? null : Stored(connection, actor, wish.CategoryId);
        (wish.ArabicName, wish.EnglishName) = (wish.ArabicName.TrimToNull(), wish.EnglishName.TrimToNull());
        if (wish.ArabicName is null || wish.ArabicName.Length > LongestName || wish.EnglishName?.Length > LongestName)
            throw Refuse("NameNeeded", nameof(TaskCategory.ArabicName), TaskRuleTexts.NameNeeded, LongestName);
        try
        {
            wish.CategoryId = connection.Query<int>(isNew
                ? """INSERT INTO "TaskCategories" ("CompanyId", "ArabicName", "EnglishName") VALUES (@CompanyId, @ArabicName, @EnglishName) RETURNING "CategoryId" """
                : """UPDATE "TaskCategories" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName WHERE "CategoryId" = @CategoryId RETURNING "CategoryId" """,
                new { actor.CompanyId, wish.CategoryId, wish.ArabicName, wish.EnglishName }).Single();
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw Refuse("NameTaken", nameof(TaskCategory.ArabicName), TaskRuleTexts.NameTaken);
        }
        var after = Stored(connection, actor, wish.CategoryId);
        log.Write(connection, isNew ? AuditActions.Insert : AuditActions.Update, after, AuditLog.Compare(before, after));
    }

    /// <summary>Its tasks go to another one, or stay without.</summary>
    public void Delete(IUnitOfWork uow, TaskActor actor, int categoryId, int? replaceId)
    {
        var connection = Begin(uow, actor);
        var before = Stored(connection, actor, categoryId);
        var other = replaceId is int id && id != categoryId ? Stored(connection, actor, id) : null;
        if (replaceId is not null && other is null)
            throw Refuse("WrongValue", nameof(TaskCategoryRequest.ReplaceId), TaskRuleTexts.WrongValue);
        // No new version of the tasks: nothing that somebody could be writing about them is lost by it.
        connection.Execute("""UPDATE "Tasks" SET "CategoryId" = @replaceId WHERE "CategoryId" = @categoryId""", new { categoryId, replaceId });
        connection.Execute("""DELETE FROM "TaskCategories" WHERE "CategoryId" = @categoryId""", new { categoryId });
        log.Write(connection, AuditActions.Delete, before, AuditLog.Compare(before, null)
            .Concat(other is null ? [] : [new FieldChange { Field = nameof(AuditFieldTexts.ReplacedCategory), Old = categoryId, OldText = before.ArabicName, New = replaceId, NewText = other.ArabicName }]));
    }

    private IDbConnection Begin(IUnitOfWork uow, TaskActor actor)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        return actor.Has(TaskPermissions.Settings) ? uow.Connection : throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
    }

    private TaskCategoryRow Stored(IDbConnection connection, TaskActor actor, int categoryId) =>
        connection.Query<int>("""SELECT 1 FROM "TaskCategories" WHERE "CategoryId" = @categoryId AND "CompanyId" = @CompanyId FOR UPDATE""", new { categoryId, actor.CompanyId }).Any()
            ? connection.ById<TaskCategoryRow>(categoryId) : throw Refuse("EntityNotFound", null, TaskFieldTexts.NoSuchCategory);

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

public sealed class TaskCategoryRequest : ServiceRequest
{
    /// <summary>Null for a new one.</summary>
    public int? CategoryId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    /// <summary>For <c>Delete</c>: where its tasks go.</summary>
    public int? ReplaceId { get; set; }
}

public sealed class TaskCategoriesResponse : ServiceResponse
{
    public required IReadOnlyList<TaskCategory> Categories { get; init; }
}

/// <summary>Every change answers with all of them as they are now.</summary>
[Route("Services/Tasks/Category/[action]")]
[ConnectionKey(typeof(TaskCategoryRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TaskCategoryEndpoint(TaskActors actors, TaskCategoryDesk desk) : ServiceEndpoint
{
    [HttpPost]
    public TaskCategoriesResponse List(IDbConnection connection, ServiceRequest request) => new() { Categories = TaskCategoryDesk.List(connection, actors.Current) };

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public TaskCategoriesResponse Save(IUnitOfWork uow, TaskCategoryRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.Save(uow, actors.Current, new() { CategoryId = request.CategoryId ?? 0, ArabicName = request.ArabicName, EnglishName = request.EnglishName }, request.CategoryId is null);
        return new() { Categories = TaskCategoryDesk.List(uow.Connection, actors.Current) };
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public TaskCategoriesResponse Delete(IUnitOfWork uow, TaskCategoryRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.Delete(uow, actors.Current, request.CategoryId ?? 0, request.ReplaceId);
        return new() { Categories = TaskCategoryDesk.List(uow.Connection, actors.Current) };
    }
}
