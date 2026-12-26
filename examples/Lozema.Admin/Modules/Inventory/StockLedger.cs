using System.Data;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Inventory;

/// <summary>What a product has in one warehouse.</summary>
public sealed class StockLevel
{
    public int ProductId { get; set; }
    public int WarehouseId { get; set; }
    /// <summary>Goods that lie there.</summary>
    public int OnHand { get; set; }
    /// <summary>The part of them that is promised to confirmed orders.</summary>
    public int Reserved { get; set; }
    public int Available => OnHand - Reserved;
    /// <summary>Damaged goods. They are no part of <see cref="OnHand"/>.</summary>
    public int Quarantined { get; set; }
    public bool IsDefault { get; set; }
}

/// <param name="OnHand">How much is added to the goods, or taken when it is negative.</param>
/// <param name="Reserved">The same for the reserved part.</param>
public sealed record StockChange(string Kind, int ProductId, int WarehouseId, int OnHand, int Reserved)
{
    /// <summary>The same for the damaged goods that lie apart.</summary>
    public int Quarantine { get; init; }
    public int? OrderId { get; init; }
    public long? OrderLineId { get; init; }
    public int? ShipmentId { get; init; }
    public int? ReturnId { get; init; }
    public string? Reason { get; init; }
    public Guid? RequestId { get; init; }
}

/// <summary>
/// The only way to change a quantity: every change and its line in the ledger are one statement. Whoever changes quantities first locks
/// them with <see cref="Lock"/>, always in the same order, so two orders for the same goods wait for each other and never block each
/// other for good. The database refuses less than nothing, and more reserved than there is.
/// </summary>
public sealed class StockLedger(IUserAccessor users, ITextLocalizer texts, NoticeStore notices)
{
    /// <summary>For one movement.</summary>
    public const int Most = 1_000_000;
    public const int LongestReason = 300;

    public static List<StockLevel> Lock(IDbConnection connection, IEnumerable<int> productIds) => [.. connection.Query<StockLevel>("""
        SELECT s."ProductId", s."WarehouseId", s."OnHand", s."Reserved", s."Quarantined", w."IsDefault" FROM "WarehouseStock" s JOIN "Warehouses" w USING ("WarehouseId")
        WHERE s."ProductId" = ANY(@ids) ORDER BY s."ProductId", s."WarehouseId" FOR UPDATE OF s
        """, new { ids = productIds.Distinct().ToArray() })];

    /// <summary>Makes sure that goods can come into the warehouse, and that nobody closes it before the end of the transaction.</summary>
    public void Open(IDbConnection connection, int warehouseId, IEnumerable<int> productIds)
    {
        ArgumentNullException.ThrowIfNull(connection);
        if (!connection.Query<int>("""SELECT 1 FROM "Warehouses" WHERE "WarehouseId" = @warehouseId AND "IsActive" = 1 FOR SHARE""", new { warehouseId }).Any())
            throw new ValidationError("NoSuchWarehouse", "WarehouseId", InventoryTexts.NoSuchWarehouse.ToString(texts));
        connection.Execute("""
            INSERT INTO "WarehouseStock" ("ProductId", "WarehouseId") SELECT p."ProductId", @warehouseId FROM "Products" p WHERE p."ProductId" = ANY(@ids)
            ORDER BY p."ProductId" ON CONFLICT DO NOTHING
            """, new { warehouseId, ids = productIds.Distinct().ToArray() });
    }

    public static int DefaultWarehouse(IDbConnection connection) => connection.Query<int>("""SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault" """).Single();

    public void Move(IDbConnection connection, StockChange change)
    {
        ArgumentNullException.ThrowIfNull(connection);
        ArgumentNullException.ThrowIfNull(change);
        var person = users.User;
        var written = connection.Execute("""
            WITH stock AS (
                UPDATE "WarehouseStock" SET "OnHand" = "OnHand" + @OnHand, "Reserved" = "Reserved" + @Reserved, "Quarantined" = "Quarantined" + @Quarantine
                WHERE "ProductId" = @ProductId AND "WarehouseId" = @WarehouseId RETURNING "OnHand", "Reserved", "Quarantined")
            INSERT INTO "StockMovements" ("Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter", "QuarantineChange", "QuarantineAfter",
                "OrderId", "OrderLineId", "ShipmentId", "ReturnId", "Reason", "UserId", "Username", "RequestId")
            SELECT @Kind, p."ProductId", p."Code", p."ArabicName", @WarehouseId, @OnHand, @Reserved, stock."OnHand", stock."Reserved", @Quarantine, stock."Quarantined",
                @OrderId, @OrderLineId, @ShipmentId, @ReturnId, @Reason, @userId, @username, @RequestId
            FROM stock, "Products" p WHERE p."ProductId" = @ProductId
            """, new
        {
            change.Kind, change.ProductId, change.WarehouseId, change.OnHand, change.Reserved, change.Quarantine, change.OrderId, change.OrderLineId, change.ShipmentId, change.ReturnId,
            change.Reason, change.RequestId,
            userId = int.TryParse(person?.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id : (int?)null,
            username = person?.Identity?.Name,
        });
        if (written != 1)
            throw new InvalidOperationException($"Product {change.ProductId} has no stock in warehouse {change.WarehouseId}.");
        if (change.OnHand < change.Reserved && change.Kind is not (MovementKind.Transfer or MovementKind.Removed))
            WarnWhenLow(connection, change);
    }

    private sealed class Low
    {
        public string Code { get; set; } = "";
        public string Name { get; set; } = "";
        public int Available { get; set; }
        public int Limit { get; set; }
    }

    /// <summary>Once, when this change takes the product to its limit. A transfer between warehouses takes nothing from what can be sold.</summary>
    private void WarnWhenLow(IDbConnection connection, StockChange change)
    {
        var low = connection.Query<Low>("""
            SELECT p."Code", p."ArabicName" AS "Name", p."LowStockLimit" AS "Limit", sum(s."OnHand" - s."Reserved")::int AS "Available"
            FROM "Products" p JOIN "WarehouseStock" s USING ("ProductId") WHERE p."ProductId" = @ProductId AND p."LowStockLimit" IS NOT NULL
            GROUP BY p."ProductId" HAVING sum(s."OnHand" - s."Reserved") <= p."LowStockLimit" AND sum(s."OnHand" - s."Reserved") + @taken > p."LowStockLimit"
            """, new { change.ProductId, taken = change.Reserved - change.OnHand }).FirstOrDefault();
        if (low is not null)
            notices.TellEveryoneWith(connection, NoticeKinds.StockLow, null, $"/products?q={Uri.EscapeDataString(low.Code)}", low.Name, low.Code,
                low.Available.ToString(CultureInfo.InvariantCulture), low.Limit.ToString(CultureInfo.InvariantCulture));
    }

    /// <summary>A text that a person has to give, without spaces around it.</summary>
    public string ReasonOf(string? typed) => typed?.Trim() is { Length: > 0 and <= LongestReason } reason ? reason
        : throw new ValidationError("NeedsReason", "Reason", string.Format(CultureInfo.CurrentCulture, InventoryTexts.NeedsReason.ToString(texts), LongestReason));

    public int QuantityOf(int? typed) => typed is > 0 and <= Most ? typed.Value
        : throw new ValidationError("InvalidQuantity", "Quantity", string.Format(CultureInfo.CurrentCulture, InventoryTexts.InvalidQuantity.ToString(texts), Most.ToString("N0", CultureInfo.InvariantCulture)));

    public ValidationError NotEnough(string product, int available, int asked) =>
        new("NotEnoughStock", "Quantity", string.Format(CultureInfo.CurrentCulture, InventoryTexts.NotEnough.ToString(texts), product, available, asked));
}
