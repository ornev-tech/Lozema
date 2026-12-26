using System.Data;
using Lozema.Admin.Administration;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Tasks;

/// <summary>
/// For whom something is done. Usually it is the signed-in person. A rule or a job acts for the person who set it up, with the rights that
/// this person has at that moment, so nothing that runs by itself can do more than its owner.
/// </summary>
public sealed record TaskActor(int UserId, int CompanyId, Func<string, bool> Has)
{
    public bool HasAll => Has(TaskPermissions.All);
}

public sealed class TaskActors(IPermissionService permissions, IUserAccessor users, AccessRules rules)
{
    /// <summary>The signed-in person.</summary>
    public TaskActor Current => new(
        int.TryParse(users.User?.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id : throw new ValidationError("NotLoggedIn", "Nobody is signed in."),
        CompanyRow.FirstId, permissions.HasPermission);

    /// <summary>For work without a request. Somebody whose account is switched off has no rights.</summary>
    public TaskActor Of(IDbConnection connection, int userId) => new(userId, CompanyRow.FirstId, rules.RightsOf(connection, userId));
}
