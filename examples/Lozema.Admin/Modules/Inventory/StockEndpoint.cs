using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Inventory;

public sealed class StockRequest : ServiceRequest
{
    /// <summary>The same for every try to do this one thing, see <see cref="HandledRequests"/>.</summary>
    public Guid? RequestId { get; set; }
    public int ProductId { get; set; }
    public int WarehouseId { get; set; }
    /// <summary>To move goods: where they go.</summary>
    public int? ToWarehouseId { get; set; }
    /// <summary>What comes in or moves. After counting: what lies there.</summary>
    public int? Quantity { get; set; }
    /// <summary>After counting: the quantity that the person saw, so nobody corrects a number that has changed since.</summary>
    public int? Was { get; set; }
    public string? Reason { get; set; }
}

/// <summary>One line for each active warehouse, also where the product has nothing.</summary>
public sealed class WarehouseLevel
{
    public int WarehouseId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    public bool IsDefault { get; set; }
    public int OnHand { get; set; }
    public int Reserved { get; set; }
    public int Quarantined { get; set; }
    public int Available => OnHand - Reserved;
}

public sealed class StockResponse : ServiceResponse
{
    public required IReadOnlyList<WarehouseLevel> Warehouses { get; init; }
    public int OnHand => Warehouses.Sum(one => one.OnHand);
    public int Reserved => Warehouses.Sum(one => one.Reserved);
    public int Quarantined => Warehouses.Sum(one => one.Quarantined);
    public int Available => OnHand - Reserved;
}

[Route("Services/Inventory/Stock/[action]")]
[ConnectionKey(typeof(StockMovementRow)), ServiceAuthorize]
public sealed class StockEndpoint : ServiceEndpoint
{
    [HttpPost, ServiceAuthorize(ProductPermissions.View)]
    public StockResponse OfProduct(IDbConnection connection, StockRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return StockDesk.Read(connection, request.ProductId);
    }

    /// <summary>Goods came in.</summary>
    [HttpPost, ServiceAuthorize(ProductPermissions.Stock)]
    public StockResponse Receive(IUnitOfWork uow, StockRequest request, [FromServices] StockDesk desk) => Desk(desk).Receive(uow, request);

    /// <summary>Somebody counted. The difference becomes a movement with a reason.</summary>
    [HttpPost, ServiceAuthorize(ProductPermissions.Stock)]
    public StockResponse Count(IUnitOfWork uow, StockRequest request, [FromServices] StockDesk desk) => Desk(desk).Count(uow, request);

    [HttpPost, ServiceAuthorize(ProductPermissions.Stock)]
    public StockResponse Transfer(IUnitOfWork uow, StockRequest request, [FromServices] StockDesk desk) => Desk(desk).Transfer(uow, request);

    /// <summary>Damaged goods were repaired, or were not damaged after all.</summary>
    [HttpPost, ServiceAuthorize(ProductPermissions.Stock)]
    public StockResponse Restore(IUnitOfWork uow, StockRequest request, [FromServices] StockDesk desk) => Desk(desk).Restore(uow, request);

    /// <summary>Damaged goods are thrown away or sent back to the supplier.</summary>
    [HttpPost, ServiceAuthorize(ProductPermissions.Stock)]
    public StockResponse Scrap(IUnitOfWork uow, StockRequest request, [FromServices] StockDesk desk) => Desk(desk).Scrap(uow, request);

    private static StockDesk Desk(StockDesk desk)
    {
        ArgumentNullException.ThrowIfNull(desk);
        return desk;
    }
}

/// <summary>What people do to the stock by hand. Orders have <see cref="OrderFlow"/>.</summary>
public sealed class StockDesk(StockLedger ledger, HandledRequests handled, AuditLog log, ITextLocalizer texts)
{
    public static StockResponse Read(IDbConnection connection, int productId) => new()
    {
        Warehouses = [.. connection.Query<WarehouseLevel>("""
            SELECT w."WarehouseId", w."ArabicName", w."EnglishName", w."IsDefault", COALESCE(s."OnHand", 0) AS "OnHand", COALESCE(s."Reserved", 0) AS "Reserved", COALESCE(s."Quarantined", 0) AS "Quarantined"
            FROM "Warehouses" w LEFT JOIN "WarehouseStock" s ON s."WarehouseId" = w."WarehouseId" AND s."ProductId" = @productId
            WHERE w."IsActive" = 1 ORDER BY w."IsDefault" DESC, w."Code"
            """, new { productId })],
    };

    public StockResponse Receive(IUnitOfWork uow, StockRequest request) => Run(uow, request, nameof(Receive), [request?.WarehouseId ?? 0], (connection, _) =>
    {
        ledger.Move(connection, new(MovementKind.Receipt, request!.ProductId, request.WarehouseId, ledger.QuantityOf(request.Quantity), 0)
        {
            Reason = request.Reason is null ? null : ledger.ReasonOf(request.Reason),
            RequestId = request.RequestId,
        });
    });

    public StockResponse Count(IUnitOfWork uow, StockRequest request) => Run(uow, request, nameof(Count), [request?.WarehouseId ?? 0], (connection, levels) =>
    {
        if (request!.Quantity is not (>= 0 and <= StockLedger.Most))
            throw Refuse("InvalidQuantity", "Quantity", InventoryTexts.InvalidCount, StockLedger.Most.ToString("N0", CultureInfo.InvariantCulture));
        var reason = ledger.ReasonOf(request.Reason);
        var level = levels.Single(one => one.WarehouseId == request.WarehouseId);
        if (request.Was != level.OnHand)
            throw Refuse("StockChanged", "Quantity", InventoryTexts.StockChanged, level.OnHand);
        if (request.Quantity == level.OnHand)
            throw Refuse("NothingToChange", "Quantity", InventoryTexts.NothingToChange);
        if (request.Quantity < level.Reserved)
            throw Refuse("BelowReserved", "Quantity", InventoryTexts.BelowReserved, level.Reserved);
        ledger.Move(connection, new(MovementKind.Count, request.ProductId, request.WarehouseId, request.Quantity.Value - level.OnHand, 0) { Reason = reason, RequestId = request.RequestId });
    });

    /// <summary>Only what is not reserved can go: an order ships from the warehouse where it reserved.</summary>
    public StockResponse Transfer(IUnitOfWork uow, StockRequest request) => Run(uow, request, nameof(Transfer), [request?.WarehouseId ?? 0, request?.ToWarehouseId ?? 0], (connection, levels) =>
    {
        var quantity = ledger.QuantityOf(request!.Quantity);
        if (request.WarehouseId == request.ToWarehouseId)
            throw Refuse("SameWarehouse", "ToWarehouseId", InventoryTexts.SameWarehouse);
        var from = levels.Single(one => one.WarehouseId == request.WarehouseId);
        if (from.Available < quantity)
            throw ledger.NotEnough(ProductNames.Of(connection, request.ProductId), from.Available, quantity);
        foreach (var (warehouse, change) in new[] { (request.WarehouseId, -quantity), (request.ToWarehouseId!.Value, quantity) })
            ledger.Move(connection, new(MovementKind.Transfer, request.ProductId, warehouse, change, 0)
            {
                Reason = request.Reason is null ? null : ledger.ReasonOf(request.Reason),
                RequestId = request.RequestId,
            });
    });

    public StockResponse Restore(IUnitOfWork uow, StockRequest request) => FromQuarantine(uow, request, nameof(Restore), MovementKind.Restore);

    public StockResponse Scrap(IUnitOfWork uow, StockRequest request) => FromQuarantine(uow, request, nameof(Scrap), MovementKind.Scrap);

    /// <summary>Always with a reason, because it decides about goods that a customer was paid back for.</summary>
    private StockResponse FromQuarantine(IUnitOfWork uow, StockRequest request, string action, string kind) => Run(uow, request, action, [request?.WarehouseId ?? 0], (connection, levels) =>
    {
        var quantity = ledger.QuantityOf(request!.Quantity);
        var reason = ledger.ReasonOf(request.Reason);
        var there = levels.Single(one => one.WarehouseId == request.WarehouseId).Quarantined;
        if (quantity > there)
            throw Refuse("NotInQuarantine", "Quantity", InventoryTexts.NotInQuarantine, there);
        ledger.Move(connection, new(kind, request.ProductId, request.WarehouseId, kind == MovementKind.Restore ? quantity : 0, 0) { Quarantine = -quantity, Reason = reason, RequestId = request.RequestId });
    });

    private StockResponse Run(IUnitOfWork uow, StockRequest? request, string action, int[] warehouses, Action<IDbConnection, List<StockLevel>> change)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var connection = uow.Connection;
        if (handled.IsNew(connection, request.RequestId, $"Stock.{action}", request))
        {
            var product = connection.TryById<ProductRow>(request.ProductId) ?? throw DataValidation.EntityNotFoundError(new ProductRow(), request.ProductId, texts);
            foreach (var warehouse in warehouses.Distinct().Order())
                ledger.Open(connection, warehouse, [request.ProductId]);
            var before = StockLedger.Lock(connection, [request.ProductId]);
            change(connection, before);
            // The history of the product shows the total, and the ledger shows the rest.
            var after = StockLedger.Lock(connection, [request.ProductId]);
            log.Write(connection, AuditActions.Update, product, Difference(nameof(ProductRow.Stock), before.Sum(one => one.OnHand), after.Sum(one => one.OnHand))
                .Concat(Difference(nameof(AuditFieldTexts.Quarantined), before.Sum(one => one.Quarantined), after.Sum(one => one.Quarantined))));
        }
        return Read(connection, request.ProductId);
    }

    internal static IEnumerable<FieldChange> Difference(string field, int before, int after) => before == after ? []
        : [new() { Field = field, Type = FieldChange.Number, Old = before, New = after }];

    private ValidationError Refuse(string code, string field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

public static class ProductNames
{
    /// <summary>In the language of the reader, for a message.</summary>
    public static string Of(IDbConnection connection, int productId) => connection.Query<string>(
        CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en"
            ? """SELECT COALESCE("EnglishName", "ArabicName") FROM "Products" WHERE "ProductId" = @productId"""
            : """SELECT "ArabicName" FROM "Products" WHERE "ProductId" = @productId""", new { productId }).Single();
}

[Route("Services/Inventory/StockMovement/[action]")]
[ConnectionKey(typeof(StockMovementRow)), ServiceAuthorize(typeof(StockMovementRow))]
public sealed class StockMovementEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(StockMovementRow))]
    public Task<ListResponse<StockMovementRow>> List(IDbConnection connection, ListRequest request, [FromServices] IStockMovementListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(StockMovementRow))]
    public Task<FileContentResult> Export(IUnitOfWork uow, ExportRequest request, [FromServices] IStockMovementListHandler handler, [FromServices] ListExport export,
        [FromServices] ITextLocalizer texts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(export);
        return export.WriteAsync(uow, request, handler, "stock-movements", Columns(texts), cancellationToken);
    }

    [HttpPost, AuthorizeList(typeof(StockMovementRow))]
    public ExportColumnsResponse ExportColumns(ServiceRequest request, [FromServices] ITextLocalizer texts) => ListExport.Describe(Columns(texts));

    private static List<ExportColumn<StockMovementRow>> Columns(ITextLocalizer texts)
    {
        var fields = StockMovementRow.Fields;
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        var kinds = EnumNames.Of(typeof(MovementKind), texts);
        return
        [
            new(fields.MovementId, texts, one => one.MovementId),
            new(fields.Time, texts, one => one.Time),
            new(fields.Kind, texts, one => kinds[one.Kind!]),
            new(fields.ProductCode, texts, one => one.ProductCode),
            new(fields.ProductName, texts, one => one.ProductName),
            new(fields.WarehouseId, texts, one => (isEnglish ? one.WarehouseEnglishName : null) ?? one.WarehouseArabicName),
            new(fields.OnHandChange, texts, one => one.OnHandChange, isSummed: true),
            new(fields.ReservedChange, texts, one => one.ReservedChange, isSummed: true),
            new(fields.OnHandAfter, texts, one => one.OnHandAfter),
            new(fields.ReservedAfter, texts, one => one.ReservedAfter),
            new(fields.QuarantineChange, texts, one => one.QuarantineChange, isSummed: true),
            new(fields.QuarantineAfter, texts, one => one.QuarantineAfter),
            new(fields.OrderId, texts, one => one.OrderId),
            new(fields.Reason, texts, one => one.Reason),
            new(fields.Username, texts, one => one.Username),
        ];
    }
}

public interface IStockMovementListHandler : IListHandlerAsync<StockMovementRow>;

public sealed class StockMovementListHandler(IRequestContext context) : SearchListHandler<StockMovementRow>(context), IStockMovementListHandler
{
    protected override bool HasSearchText => true;
}
