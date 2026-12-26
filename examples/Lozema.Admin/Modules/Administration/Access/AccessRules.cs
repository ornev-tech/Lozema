using System.Data;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Sales;

namespace Lozema.Admin.Administration;

/// <summary>
/// SEC-07. Three rules for every change of people, roles and rights:
/// nobody changes their own roles, rights or active state; nobody touches or creates more rights than they have themselves,
/// before or after the change; and one active administrator always remains.
/// Everything is read from the database inside the transaction, one change at a time, so two changes at once cannot get around a rule.
/// </summary>
public sealed partial class AccessRules(IUserAccessor users, IPermissionKeyLister keys, ITwoLevelCache cache, ITypeSource types, ITextLocalizer texts,
    ILogger<AccessRules> log)
{
    /// <summary>Any fixed number. Changes of access wait for each other on it until their transaction ends.</summary>
    private const long LockId = 5_020_261_224;

    private int ActorId => int.Parse(users.User?.GetIdentifier() ?? throw new InvalidOperationException("Nobody is signed in."),
        System.Globalization.CultureInfo.InvariantCulture);

    public bool IsActor(int userId) => userId == ActorId;

    /// <summary>Changes the roles, rights or account of somebody else.</summary>
    public void ChangePerson(IUnitOfWork work, int userId, Action change)
    {
        ArgumentNullException.ThrowIfNull(change);
        BeginPerson(work, userId);
        change();
        FinishPerson(work, userId);
    }

    /// <summary>The first half of <see cref="ChangePerson"/>, for a handler that saves in between.</summary>
    public void BeginPerson(IUnitOfWork work, int userId)
    {
        Lock(work);
        if (IsActor(userId))
            throw Refused("OwnAccess", AccessTexts.OwnAccess);
        if (work.Connection.Query<int>("""SELECT 1 FROM "Users" WHERE "UserId" = @userId""", new { userId }).FirstOrDefault() != 1)
            throw Refused("EntityNotFound", AccessTexts.NoSuchPerson);
        EnsureWithinOwn(work.Connection, RightsOfPerson(work.Connection, userId));
    }

    public void FinishPerson(IUnitOfWork work, int userId)
    {
        ArgumentNullException.ThrowIfNull(work);
        EnsureWithinOwn(work.Connection, RightsOfPerson(work.Connection, userId));
        if (work.Connection.Query<int>("""
            SELECT 1 FROM "Users" u JOIN "UserRoles" l ON l."UserId" = u."UserId" JOIN "Roles" r ON r."RoleId" = l."RoleId"
            WHERE u."IsActive" = 1 AND r."RoleKey" = @key LIMIT 1
            """, new { key = RoleKeys.Administrator }).FirstOrDefault() != 1)
            throw Refused("LastAdministrator", AccessTexts.LastAdministrator);
        Forget(work);
        LogPerson(ActorId, userId);
    }

    /// <summary>Changes the rights of a role, or removes it. The administrator role is never changed: it has every right.</summary>
    public void ChangeRole(IUnitOfWork work, int roleId, Action change)
    {
        ArgumentNullException.ThrowIfNull(change);
        Lock(work);
        var key = work.Connection.Query<string>("""SELECT "RoleKey" FROM "Roles" WHERE "RoleId" = @roleId""", new { roleId }).FirstOrDefault()
            ?? throw Refused("EntityNotFound", AccessTexts.NoSuchRole);
        if (key == RoleKeys.Administrator)
            throw Refused("AdministratorRole", AccessTexts.AdministratorRole);
        EnsureWithinOwn(work.Connection, RightsOfRole(work.Connection, roleId));
        change();
        EnsureWithinOwn(work.Connection, RightsOfRole(work.Connection, roleId));
        Forget(work);
        LogRole(ActorId, roleId);
    }

    /// <summary>
    /// For an invitation: whoever gives the roles has every right in them, and may add people. It is asked when the invitation is written and
    /// again when it is accepted, because both the giver and the roles may have changed. Returns false when the giver may not.
    /// </summary>
    public bool MayGive(IUnitOfWork work, int giverId, IReadOnlyCollection<int> roleIds)
    {
        ArgumentNullException.ThrowIfNull(roleIds);
        Lock(work);
        if (!work.Connection.Query<int>("""SELECT 1 FROM "Users" WHERE "UserId" = @giverId AND "IsActive" = 1""", new { giverId }).Any())
            return false;
        var own = RightsOfPerson(work.Connection, giverId);
        if (own.All)
            return true;
        if (!own.Keys.Contains(AdministrationPermissions.Security))
            return false;
        foreach (var roleId in roleIds)
        {
            var key = work.Connection.Query<string>("""SELECT "RoleKey" FROM "Roles" WHERE "RoleId" = @roleId""", new { roleId }).FirstOrDefault();
            if (key == RoleKeys.Administrator || !IsWithin(RightsOfRole(work.Connection, roleId), own))
                return false;
        }
        return true;
    }

    /// <summary>What a person may do, read from the database now, for work that nobody is signed in for. Somebody whose account is switched off may do nothing.</summary>
    public Func<string, bool> RightsOf(IDbConnection connection, int userId)
    {
        ArgumentNullException.ThrowIfNull(connection);
        if (!connection.Query<int>("""SELECT 1 FROM "Users" WHERE "UserId" = @userId AND "IsActive" = 1""", new { userId }).Any())
            return _ => false;
        var own = RightsOfPerson(connection, userId);
        return right => own.All || own.Keys.Contains(right);
    }

    /// <summary>A right that the application does not know is a mistake, or a try to prepare something.</summary>
    public void EnsureKnown(IEnumerable<string> rights)
    {
        var known = keys.ListPermissionKeys(includeRoles: false).ToHashSet(StringComparer.Ordinal);
        if (rights.Any(right => !known.Contains(right)))
            throw Refused("UnknownRight", AccessTexts.UnknownRight);
    }

    private static void Lock(IUnitOfWork work)
    {
        ArgumentNullException.ThrowIfNull(work);
        work.Connection.Execute($"SELECT pg_advisory_xact_lock({LockId})");
    }

    /// <summary>
    /// These rights reach as far as the teams and warehouses of whoever has them. Two people with the same one see different orders, so only
    /// somebody who sees them all can know that they give no more than they have.
    /// </summary>
    private static readonly string[] Personal = [OrderPermissions.Team, OrderPermissions.Warehouse];

    private static bool IsWithin(Rights others, Rights own) =>
        own.All || (!others.All && others.Keys.IsSubsetOf(own.Keys) && (own.Keys.Contains(OrderPermissions.All) || !others.Keys.Overlaps(Personal)));

    private void EnsureWithinOwn(IDbConnection connection, Rights others)
    {
        var own = RightsOfPerson(connection, ActorId);
        if (!IsWithin(others, own))
            throw Refused("MoreThanOwn", AccessTexts.MoreThanOwn);
    }

    private Rights RightsOfPerson(IDbConnection connection, int userId)
    {
        var all = connection.Query<int>("""
            SELECT 1 FROM "UserRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" WHERE l."UserId" = @userId AND r."RoleKey" = @key
            """, new { userId, key = RoleKeys.Administrator }).Any();
        // A right refused to the person counts more than a role that gives it.
        var given = connection.Query<string>("""
            SELECT p."PermissionKey" FROM "RolePermissions" p JOIN "UserRoles" l ON l."RoleId" = p."RoleId" WHERE l."UserId" = @userId
            UNION SELECT "PermissionKey" FROM "UserPermissions" WHERE "UserId" = @userId AND "Granted"
            """, new { userId });
        var refused = connection.Query<string>("""SELECT "PermissionKey" FROM "UserPermissions" WHERE "UserId" = @userId AND NOT "Granted" """, new { userId });
        return new Rights(all, WithImplied(given.Except(refused)).Except(refused).ToHashSet(StringComparer.Ordinal));
    }

    private Rights RightsOfRole(IDbConnection connection, int roleId) => new(false, WithImplied(
        connection.Query<string>("""SELECT "PermissionKey" FROM "RolePermissions" WHERE "RoleId" = @roleId""", new { roleId })).ToHashSet(StringComparer.Ordinal));

    /// <summary>Some rights bring others with them.</summary>
    private IEnumerable<string> WithImplied(IEnumerable<string> rights)
    {
        var implied = BasePermissionService.GetImplicitPermissions(cache.Memory, types);
        return rights.SelectMany(right => implied.TryGetValue(right, out var more) ? more.Prepend(right) : [right]);
    }

    /// <summary>After the change is stored, the next request of everyone reads the new rights.</summary>
    private void Forget(IUnitOfWork work)
    {
        foreach (var fields in new RowFieldsBase[] { UserRow.Fields, RoleRow.Fields, UserRoleRow.Fields, UserPermissionRow.Fields, RolePermissionRow.Fields })
            cache.InvalidateOnCommit(work, fields);
    }

    private ValidationError Refused(string code, LocalText reason) => new(code, null, reason.ToString(texts));

    [LoggerMessage(1, LogLevel.Information, "User {Actor} changed the account or access of user {Person}")]
    private partial void LogPerson(int actor, int person);

    [LoggerMessage(2, LogLevel.Information, "User {Actor} changed role {Role}")]
    private partial void LogRole(int actor, int role);

    private sealed record Rights(bool All, HashSet<string> Keys);
}
