using System.Security.Claims;
using Lozema.Admin.Administration;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// Rights come from roles, and from grants or refusals for one person. The administrator role has every right.
/// No username has special rights.
/// </summary>
public sealed class PermissionService(ITwoLevelCache cache, ISqlConnections connections, ITypeSource types, IUserAccessor users,
    IRolePermissionService rolePermissions, IHttpContextItemsAccessor? items = null, IOptions<PermissionServiceOptions>? options = null)
    : BasePermissionService<UserPermissionRow, UserRoleRow>(cache, connections, types, users, rolePermissions, items, options)
{
    protected override bool IsSuperAdmin(ClaimsPrincipal user) => GetUserRoles(user).Contains(RoleKeys.Administrator, StringComparer.Ordinal);
}

public sealed class RolePermissionService(ITwoLevelCache cache, ISqlConnections connections, ITypeSource types)
    : BaseRolePermissionService<RolePermissionRow>(cache, connections, types);

public sealed class PermissionKeyLister(ITwoLevelCache cache, ITypeSource types) : BasePermissionKeyLister(cache, types)
{
    protected override string GetCacheGroupKey() => RoleRow.Fields.GenerationKey;
}
