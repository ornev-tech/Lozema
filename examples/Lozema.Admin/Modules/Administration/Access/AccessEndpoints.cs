using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Notices;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

public sealed class PersonRequest : ServiceRequest
{
    public int? UserId { get; set; }
}

public sealed class PersonRolesRequest : ServiceRequest
{
    public int? UserId { get; set; }
    public List<int>? Roles { get; set; }
}

public sealed class PersonWarehousesRequest : ServiceRequest
{
    public int? UserId { get; set; }
    public List<int>? Warehouses { get; set; }
}

/// <summary>The people who get a role, and those who lose it.</summary>
public sealed class RolePeopleRequest : ServiceRequest
{
    public int? RoleId { get; set; }
    public List<int>? Add { get; set; }
    public List<int>? Remove { get; set; }
}

/// <summary>The rights of one person besides those of the roles: true gives a right, false refuses it although a role gives it.</summary>
public sealed class PersonRightsRequest : ServiceRequest
{
    public int? UserId { get; set; }
    public Dictionary<string, bool>? Rights { get; set; }
}

public sealed class RoleRequest : ServiceRequest
{
    public int? RoleId { get; set; }
}

public sealed class RoleRightsRequest : ServiceRequest
{
    public int? RoleId { get; set; }
    public List<string>? Rights { get; set; }
}

public sealed class PersonRightsResponse : ServiceResponse
{
    public Dictionary<string, bool> Rights { get; init; } = [];
}

/// <summary>Reads and replaces the roles of a person. The list that is sent becomes the whole list.</summary>
[Route("Services/Administration/UserRole/[action]")]
[ConnectionKey(typeof(UserRoleRow)), ServiceAuthorize(typeof(UserRoleRow))]
public sealed class UserRoleEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(UserRoleRow))]
    public ListResponse<int> List(IDbConnection connection, PersonRequest request)
    {
        var userId = Required.Of(request?.UserId, nameof(PersonRequest.UserId));
        return new() { Entities = [.. connection.Query<int>("""SELECT "RoleId" FROM "UserRoles" WHERE "UserId" = @userId ORDER BY "RoleId" """, new { userId })] };
    }

    [HttpPost, AuthorizeUpdate(typeof(UserRoleRow)), RequiresRecentPassword]
    public SaveResponse Update(IUnitOfWork uow, PersonRolesRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log,
        [FromServices] ITextLocalizer texts, [FromServices] NoticeStore notices)
    {
        ArgumentNullException.ThrowIfNull(notices);
        var userId = Required.Of(request?.UserId, nameof(PersonRolesRequest.UserId));
        var roles = Required.Of(request?.Roles, nameof(PersonRolesRequest.Roles)).Distinct().ToArray();
        rules.ChangePerson(uow, userId, () =>
        {
            var before = RolesOf(uow.Connection, userId);
            uow.Connection.Execute("""DELETE FROM "UserRoles" WHERE "UserId" = @userId""", new { userId });
            foreach (var roleId in roles)
                if (uow.Connection.Execute("""INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT @userId, "RoleId" FROM "Roles" WHERE "RoleId" = @roleId""", new { userId, roleId }) != 1)
                    throw new ValidationError("EntityNotFound", null, AccessTexts.NoSuchRole.ToString(texts));
            log.Write(uow.Connection, AuditActions.PermissionChange, AuditLog.Read(uow.Connection, new UserRow(), userId)!,
                FieldChange.OfList("Roles", before, RolesOf(uow.Connection, userId)));
            if (!before.Keys.ToHashSet().SetEquals(RolesOf(uow.Connection, userId).Keys))
                notices.Tell(uow.Connection, NoticeKinds.AccessChanged, userId, null, NoticeStore.NameOf(uow.Connection, User));
        });
        return new SaveResponse();
    }

    /// <summary>Gives a role to several people, or takes it away. All of it happens or nothing. Who has the role already stays as they are.</summary>
    [HttpPost, AuthorizeUpdate(typeof(UserRoleRow)), RequiresRecentPassword]
    public ServiceResponse ChangePeople(IUnitOfWork uow, RolePeopleRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log,
        [FromServices] ITextLocalizer texts)
    {
        var roleId = Required.Of(request?.RoleId, nameof(RolePeopleRequest.RoleId));
        var add = (request!.Add ?? []).ToHashSet();
        var remove = (request.Remove ?? []).ToHashSet();
        if (add.Overlaps(remove) || add.Count + remove.Count is 0 or > MostPeople)
            throw new ValidationError("InvalidPeople", nameof(request.Add), $"Send 1 to {MostPeople} people, each of them once.");
        if (!uow.Connection.Exists<RoleRow>(RoleRow.Fields.RoleId == roleId))
            throw new ValidationError("EntityNotFound", null, AccessTexts.NoSuchRole.ToString(texts));
        // In the order of their numbers, so the audit log reads the same every time.
        foreach (var userId in add.Concat(remove).Order())
            try
            {
                rules.ChangePerson(uow, userId, () => Change(userId));
            }
            catch (ValidationError refusal) when (uow.Connection.TryById<UserRow>(userId, query => query.Select(UserRow.Fields.DisplayName)) is { } person)
            {
                throw new ValidationError(refusal.ErrorCode ?? "Refused", null, $"{person.DisplayName}: {refusal.Message}", refusal);
            }
        return new();

        void Change(int userId)
        {
            var before = RolesOf(uow.Connection, userId);
            var changed = uow.Connection.Execute(add.Contains(userId)
                ? """INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT @userId, @roleId WHERE NOT EXISTS (SELECT 1 FROM "UserRoles" WHERE "UserId" = @userId AND "RoleId" = @roleId)"""
                : """DELETE FROM "UserRoles" WHERE "UserId" = @userId AND "RoleId" = @roleId""", new { userId, roleId });
            if (changed > 0)
                log.Write(uow.Connection, AuditActions.PermissionChange, AuditLog.Read(uow.Connection, new UserRow(), userId)!, FieldChange.OfList("Roles", before, RolesOf(uow.Connection, userId)));
        }
    }

    /// <summary>In one request, because each person is checked and written to the audit log.</summary>
    private const int MostPeople = 100;

    /// <summary>The key and the name of each role.</summary>
    internal static Dictionary<string, string?> RolesOf(IDbConnection connection, int userId) =>
        connection.List<UserRoleRow>(q => q.Select(UserRoleRow.Fields.RoleKey, UserRoleRow.Fields.RoleName).Where(UserRoleRow.Fields.UserId == userId))
            .ToDictionary(row => row.RoleKey!, row => row.RoleName);
}

/// <summary>Reads and replaces the rights that a person has besides those of the roles.</summary>
[Route("Services/Administration/UserPermission/[action]")]
[ConnectionKey(typeof(UserPermissionRow)), ServiceAuthorize(typeof(UserPermissionRow))]
public sealed class UserPermissionEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(UserPermissionRow))]
    public PersonRightsResponse List(IDbConnection connection, PersonRequest request)
    {
        var userId = Required.Of(request?.UserId, nameof(PersonRequest.UserId));
        return new() { Rights = RightsOf(connection, userId) };
    }

    [HttpPost, AuthorizeUpdate(typeof(UserPermissionRow)), RequiresRecentPassword]
    public SaveResponse Update(IUnitOfWork uow, PersonRightsRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log,
        [FromServices] NoticeStore notices)
    {
        ArgumentNullException.ThrowIfNull(notices);
        var userId = Required.Of(request?.UserId, nameof(PersonRightsRequest.UserId));
        var rights = Required.Of(request?.Rights, nameof(PersonRightsRequest.Rights));
        rules.EnsureKnown(rights.Keys);
        rules.ChangePerson(uow, userId, () =>
        {
            var before = RightsOf(uow.Connection, userId);
            uow.Connection.Execute("""DELETE FROM "UserPermissions" WHERE "UserId" = @userId""", new { userId });
            foreach (var (right, granted) in rights)
                uow.Connection.Insert(new UserPermissionRow { UserId = userId, PermissionKey = right, Granted = granted });
            log.Write(uow.Connection, AuditActions.PermissionChange, AuditLog.Read(uow.Connection, new UserRow(), userId)!,
                [.. FieldChange.OfList("GrantedRights", Those(before, true), Those(rights, true)), .. FieldChange.OfList("RefusedRights", Those(before, false), Those(rights, false))]);
            if (!before.ToHashSet().SetEquals(rights))
                notices.Tell(uow.Connection, NoticeKinds.AccessChanged, userId, null, NoticeStore.NameOf(uow.Connection, User));
        });
        return new SaveResponse();

        static IEnumerable<string> Those(Dictionary<string, bool> all, bool granted) => all.Where(right => right.Value == granted).Select(right => right.Key);
    }

    private static Dictionary<string, bool> RightsOf(IDbConnection connection, int userId) =>
        connection.List<UserPermissionRow>(q => q.Select(UserPermissionRow.Fields.PermissionKey, UserPermissionRow.Fields.Granted)
            .Where(UserPermissionRow.Fields.UserId == userId)).ToDictionary(row => row.PermissionKey!, row => row.Granted!.Value);
}

/// <summary>Reads and replaces the warehouses of a person. They decide which orders <see cref="Sales.OrderPermissions.Warehouse"/> opens, so they are changed under the same rules as rights.</summary>
[Route("Services/Administration/UserWarehouse/[action]")]
[ConnectionKey(typeof(UserRow)), ServiceAuthorize(AdministrationPermissions.Security)]
public sealed class UserWarehouseEndpoint : ServiceEndpoint
{
    [HttpPost]
    public ListResponse<int> List(IDbConnection connection, PersonRequest request)
    {
        var userId = Required.Of(request?.UserId, nameof(PersonRequest.UserId));
        return new() { Entities = [.. connection.Query<int>("""SELECT "WarehouseId" FROM "UserWarehouses" WHERE "UserId" = @userId ORDER BY "WarehouseId" """, new { userId })] };
    }

    [HttpPost, RequiresRecentPassword]
    public SaveResponse Update(IUnitOfWork uow, PersonWarehousesRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log, [FromServices] ITextLocalizer texts)
    {
        var userId = Required.Of(request?.UserId, nameof(PersonWarehousesRequest.UserId));
        var warehouses = Required.Of(request?.Warehouses, nameof(PersonWarehousesRequest.Warehouses)).Distinct().ToArray();
        rules.ChangePerson(uow, userId, () =>
        {
            var before = Of(uow.Connection, userId);
            uow.Connection.Execute("""DELETE FROM "UserWarehouses" WHERE "UserId" = @userId""", new { userId });
            if (uow.Connection.Execute("""INSERT INTO "UserWarehouses" ("UserId", "WarehouseId") SELECT @userId, "WarehouseId" FROM "Warehouses" WHERE "WarehouseId" = ANY(@warehouses)""", new { userId, warehouses }) != warehouses.Length)
                throw new ValidationError("EntityNotFound", null, AccessTexts.NoSuchWarehouse.ToString(texts));
            log.Write(uow.Connection, AuditActions.PermissionChange, AuditLog.Read(uow.Connection, new UserRow(), userId)!, FieldChange.OfList(nameof(AuditFieldTexts.Warehouses), before, Of(uow.Connection, userId)));
        });
        return new SaveResponse();
    }

    private static Dictionary<string, string?> Of(IDbConnection connection, int userId) =>
        connection.Query<(string Code, string? Name)>("""SELECT w."Code", w."ArabicName" FROM "UserWarehouses" u JOIN "Warehouses" w USING ("WarehouseId") WHERE u."UserId" = @userId ORDER BY w."Code" """, new { userId })
            .ToDictionary(one => one.Code, one => one.Name);
}

/// <summary>Reads and replaces the rights of a role.</summary>
[Route("Services/Administration/RolePermission/[action]")]
[ConnectionKey(typeof(RolePermissionRow)), ServiceAuthorize(typeof(RolePermissionRow))]
public sealed class RolePermissionEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(RolePermissionRow))]
    public ListResponse<string> List(IDbConnection connection, RoleRequest request)
    {
        var roleId = Required.Of(request?.RoleId, nameof(RoleRequest.RoleId));
        return new() { Entities = RightsOf(connection, roleId) };
    }

    [HttpPost, AuthorizeUpdate(typeof(RolePermissionRow)), RequiresRecentPassword]
    public SaveResponse Update(IUnitOfWork uow, RoleRightsRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log)
    {
        var roleId = Required.Of(request?.RoleId, nameof(RoleRightsRequest.RoleId));
        var rights = Required.Of(request?.Rights, nameof(RoleRightsRequest.Rights)).Distinct(StringComparer.Ordinal).ToArray();
        rules.EnsureKnown(rights);
        rules.ChangeRole(uow, roleId, () =>
        {
            var before = RightsOf(uow.Connection, roleId);
            uow.Connection.Execute("""DELETE FROM "RolePermissions" WHERE "RoleId" = @roleId""", new { roleId });
            foreach (var right in rights)
                uow.Connection.Insert(new RolePermissionRow { RoleId = roleId, PermissionKey = right });
            log.Write(uow.Connection, AuditActions.PermissionChange, AuditLog.Read(uow.Connection, new RoleRow(), roleId)!, FieldChange.OfList("Rights", before, rights));
        });
        return new SaveResponse();
    }

    internal static List<string> RightsOf(IDbConnection connection, int roleId) =>
        [.. connection.Query<string>("""SELECT "PermissionKey" FROM "RolePermissions" WHERE "RoleId" = @roleId ORDER BY 1""", new { roleId })];
}

internal static class Required
{
    public static T Of<T>(T? value, string name) where T : struct => value ?? throw Missing(name);

    public static T Of<T>(T? value, string name) where T : class => value ?? throw Missing(name);

    private static ValidationError Missing(string name) => new("Required", name, $"{name} is required.");
}
