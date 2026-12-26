using System.Data;
using System.Security.Claims;

namespace Lozema.Admin.Sales;

/// <summary>
/// SEC-05 for orders: the only place that says who sees which order. <see cref="OrderPermissions.View"/> opens the orders that a person added
/// themselves; <see cref="OrderPermissions.Team"/>, <see cref="OrderPermissions.Warehouse"/> and <see cref="OrderPermissions.All"/> open more, and
/// with several roles their sum counts. Every query for people, also counts, sums, reports, searches and steps, puts this condition into its WHERE.
/// It holds numbers of the server only, so it can stand in the text of a query. An order that is not seen does not exist for the person.
/// </summary>
/// <remarks>
/// Questions of the application itself stay without it, such as whether a product still stands in an open order. The audit log has a right of its own.
/// </remarks>
public sealed class OrderAccess(IPermissionService permissions, IUserAccessor users, ITextLocalizer texts)
{
    public const string Everything = "true";

    /// <summary>The orders that the signed-in person sees.</summary>
    /// <param name="alias">The name of "Orders" in the query.</param>
    public string Sees(string alias) => Sees(permissions, users.User, alias);

    public static string Sees(IPermissionService permissions, ClaimsPrincipal? person, string alias)
    {
        ArgumentNullException.ThrowIfNull(permissions);
        return Sees(permissions.HasPermission, int.TryParse(person?.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id
            : throw new ValidationError("NotLoggedIn", "Nobody is signed in."), alias);
    }

    /// <summary>For anybody, such as the owner of a rule that runs by itself.</summary>
    public static string Sees(Func<string, bool> has, int userId, string alias)
    {
        ArgumentNullException.ThrowIfNull(has);
        if (has(OrderPermissions.All))
            return Everything;
        var id = userId.ToString(CultureInfo.InvariantCulture);
        return $"({string.Join(" OR ", Ways())})";

        IEnumerable<string> Ways()
        {
            yield return $"""{alias}."InsertUserId" = {id}""";
            if (has(OrderPermissions.Team))
                yield return $"""{alias}."InsertUserId" IN ({Colleagues(id)})""";
            if (has(OrderPermissions.Warehouse))
                yield return $"""{alias}."OrderId" IN ({Handled($"""SELECT w."WarehouseId" FROM "UserWarehouses" w WHERE w."UserId" = {id}""")})""";
        }
    }

    /// <summary>A team that is switched off opens nothing.</summary>
    private static string Colleagues(string userId) => $"""
        SELECT c."UserId" FROM "TeamMembers" c JOIN "TeamMembers" m ON m."TeamId" = c."TeamId" JOIN "Teams" t ON t."TeamId" = c."TeamId" WHERE m."UserId" = {userId} AND t."IsActive" = 1
        """;

    /// <summary>What reserved, left or came back in one of the warehouses. A movement stays, so an order does not vanish once it is shipped. Older shipments have none.</summary>
    private static string Handled(string warehouses) => $"""
        SELECT s."OrderId" FROM "StockMovements" s WHERE s."OrderId" IS NOT NULL AND s."WarehouseId" IN ({warehouses})
        UNION SELECT s."OrderId" FROM "Shipments" s WHERE s."WarehouseId" IN ({warehouses})
        UNION SELECT s."OrderId" FROM "Returns" s WHERE s."WarehouseId" IN ({warehouses})
        """;

    public bool MaySee(IDbConnection connection, int orderId) =>
        connection.Query<int>($"""SELECT 1 FROM "Orders" o WHERE o."OrderId" = @orderId AND {Sees("o")}""", new { orderId }).Any();

    /// <summary>The same answer for an order that is not there and for one that the person does not see.</summary>
    public void Require(IDbConnection connection, int orderId)
    {
        if (!MaySee(connection, orderId))
            throw DataValidation.EntityNotFoundError(new OrderRow(), orderId, texts);
    }

    /// <summary>The other way round, for notices: who of these people sees this one order.</summary>
    /// <param name="with">Everybody who has a right.</param>
    public static IReadOnlyList<int> WhoSees(IDbConnection connection, int orderId, IReadOnlyList<int> people, Func<string, IReadOnlyList<int>> with)
    {
        ArgumentNullException.ThrowIfNull(people);
        ArgumentNullException.ThrowIfNull(with);
        var rights = new[] { OrderPermissions.All, OrderPermissions.Team, OrderPermissions.Warehouse }.ToDictionary(right => right, right => with(right).ToHashSet());
        return [.. people.Where(id => connection.Query<int>($"""SELECT 1 FROM "Orders" o WHERE o."OrderId" = @orderId AND {Sees(right => rights[right].Contains(id), id, "o")}""", new { orderId }).Any())];
    }
}
