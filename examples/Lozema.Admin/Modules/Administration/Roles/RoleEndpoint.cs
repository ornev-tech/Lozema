using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

/// <summary>Roles and their names. A new role has no rights; those are set by <see cref="RolePermissionEndpoint"/>.</summary>
[Route("Services/Administration/Role/[action]")]
[ConnectionKey(typeof(RoleRow)), ServiceAuthorize(typeof(RoleRow))]
public sealed class RoleEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(RoleRow)), RequiresRecentPassword]
    public Task<SaveResponse> Create(IUnitOfWork uow, SaveRequest<RoleRow> request, [FromServices] IRoleSaveHandler handler,
        CancellationToken cancellationToken) => handler.CreateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeUpdate(typeof(RoleRow)), RequiresRecentPassword]
    public Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<RoleRow> request, [FromServices] IRoleSaveHandler handler,
        CancellationToken cancellationToken) => handler.UpdateAsync(uow, request, cancellationToken);

    /// <summary>A role that somebody has is not removed.</summary>
    [HttpPost, AuthorizeDelete(typeof(RoleRow)), RequiresRecentPassword]
    public DeleteResponse Delete(IUnitOfWork uow, DeleteRequest request, [FromServices] AccessRules rules, [FromServices] AuditLog log,
        [FromServices] ITextLocalizer texts)
    {
        var roleId = Convert.ToInt32(request?.EntityId ?? throw new ValidationError("Required", "EntityId", "EntityId is required."), System.Globalization.CultureInfo.InvariantCulture);
        rules.ChangeRole(uow, roleId, () =>
        {
            if (uow.Connection.Query<int>("""SELECT 1 FROM "UserRoles" WHERE "RoleId" = @roleId LIMIT 1""", new { roleId }).Any())
                throw new ValidationError("RoleInUse", null, AccessTexts.RoleInUse.ToString(texts));
            var role = AuditLog.Read(uow.Connection, new RoleRow(), roleId)!;
            log.Write(uow.Connection, AuditActions.Delete, role,
                [.. AuditLog.Compare(role, null), .. FieldChange.OfList("Rights", RolePermissionEndpoint.RightsOf(uow.Connection, roleId), [])]);
            uow.Connection.Execute("""DELETE FROM "Roles" WHERE "RoleId" = @roleId""", new { roleId });
        });
        return new DeleteResponse();
    }

    [HttpPost, AuthorizeRetrieve(typeof(RoleRow))]
    public Task<RetrieveResponse<RoleRow>> Retrieve(IDbConnection connection, RetrieveRequest request, [FromServices] IRoleRetrieveHandler handler,
        CancellationToken cancellationToken) => handler.RetrieveAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(RoleRow))]
    public Task<ListResponse<RoleRow>> List(IDbConnection connection, ListRequest request, [FromServices] IRoleListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);
}

public interface IRoleSaveHandler : ISaveHandlerAsync<RoleRow>;

public sealed partial class RoleSaveHandler(IRequestContext context) : SaveRequestHandlerAsync<RoleRow>(context), IRoleSaveHandler
{
    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        await base.ValidateRequestAsync(cancellationToken);
        if (IsCreate && !Key().IsMatch(Row.RoleKey ?? ""))
            throw new ValidationError("InvalidRoleKey", nameof(RoleRow.RoleKey), AccessTexts.InvalidRoleKey.ToString(Localizer));
    }

    protected override async Task AfterSaveAsync(CancellationToken cancellationToken = default)
    {
        await base.AfterSaveAsync(cancellationToken);
        Cache.InvalidateOnCommit(UnitOfWork, RoleRow.Fields);
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"\A[a-z][a-z0-9-]{1,49}\z")]
    private static partial System.Text.RegularExpressions.Regex Key();
}

public interface IRoleRetrieveHandler : IRetrieveHandlerAsync<RoleRow>;

public sealed class RoleRetrieveHandler(IRequestContext context) : RetrieveRequestHandlerAsync<RoleRow>(context), IRoleRetrieveHandler;

public interface IRoleListHandler : IListHandlerAsync<RoleRow>;

public sealed class RoleListHandler(IRequestContext context) : SearchListHandler<RoleRow>(context), IRoleListHandler;
