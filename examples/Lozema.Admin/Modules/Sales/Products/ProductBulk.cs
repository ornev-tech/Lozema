using System.Data;
using Lozema.Admin.Inventory;
using Lozema.Admin.Marks;

namespace Lozema.Admin.Sales;

public sealed class ProductStatusChange
{
    public required int ProductId { get; set; }
    public required string Status { get; set; }

    /// <summary>In an answer, the status before. In a request, the product is left alone when its status is another one by now.</summary>
    public string? WasStatus { get; set; }
}

public sealed class ProductStatusRequest : ServiceRequest
{
    public List<ProductStatusChange>? Changes { get; set; }
}

/// <summary>To undo, send <see cref="Changed"/> back with the two statuses swapped.</summary>
public sealed class ProductStatusResponse : ServiceResponse
{
    public List<ProductStatusChange> Changed { get; } = [];
    public List<ProductFailure> Failed { get; } = [];
}

public sealed class ProductDeleteRequest : ServiceRequest
{
    public List<int>? ProductIds { get; set; }
}

public sealed class ProductDeleteResponse : ServiceResponse
{
    public List<int> Deleted { get; } = [];
    public List<ProductFailure> Failed { get; } = [];
}

public sealed class ProductFailure
{
    public required int ProductId { get; init; }
    /// <summary>Empty when the product is gone.</summary>
    public string? Code { get; init; }
    public string? ArabicName { get; init; }
    public string? EnglishName { get; init; }
    public required string ErrorCode { get; init; }
    public required string Message { get; init; }
}

/// <summary>
/// WF-4. Changes several products in one request. A product that is refused does not stop the others; the answer names it with the
/// reason. A failure that nobody planned undoes all of them.
/// </summary>
public sealed class ProductBulk(IProductSaveHandler save, IProductDeleteHandler delete, ITextLocalizer texts)
{
    /// <summary>A longer selection is sent in parts, so a screen can show how far it is.</summary>
    public const int Most = 100;

    public async Task<ProductStatusResponse> SetStatusAsync(IUnitOfWork uow, ProductStatusRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var changes = Checked(request?.Changes, change => change.ProductId);
        if (changes.Any(change => !StringEnum.IsDefined<ProductStatus>(change.Status)))
            throw new ValidationError("InvalidStatus", "Status", "The status is unknown.");
        var answer = new ProductStatusResponse();
        // Always in the same order, so that two such requests at once cannot wait for each other.
        foreach (var change in changes.OrderBy(change => change.ProductId))
            await EachAsync(uow, change.ProductId, answer.Failed, async product =>
            {
                if (change.WasStatus is not null && change.WasStatus != product.Status)
                    throw new ValidationError("StatusChanged", null, SalesTexts.StatusChanged.ToString(texts));
                if (product.Status == change.Status)
                    return;
                // The product is locked, and only its status is written, so the change of somebody else to another field stays.
                await save.UpdateAsync(uow, new SaveRequest<ProductRow>
                {
                    EntityId = change.ProductId,
                    Entity = new() { Status = change.Status },
                    IgnoreConcurrencyVersion = true,
                }, cancellationToken);
                answer.Changed.Add(new() { ProductId = change.ProductId, Status = change.Status, WasStatus = product.Status });
            });
        return answer;
    }

    public async Task<ProductDeleteResponse> DeleteAsync(IUnitOfWork uow, ProductDeleteRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var answer = new ProductDeleteResponse();
        foreach (var id in Checked(request?.ProductIds, id => id).Order())
            await EachAsync(uow, id, answer.Failed, async _ =>
            {
                await delete.DeleteAsync(uow, new DeleteRequest { EntityId = id }, cancellationToken);
                answer.Deleted.Add(id);
            });
        return answer;
    }

    private static List<T> Checked<T>(List<T>? items, Func<T, int> id)
    {
        if (items is not { Count: > 0 and <= Most })
            throw new ValidationError("InvalidCount", $"Send 1 to {Most} products.");
        return [.. items.DistinctBy(id)];
    }

    private async Task EachAsync(IUnitOfWork uow, int id, List<ProductFailure> failed, Func<ProductRow, Task> action)
    {
        var connection = uow.Connection;
        connection.Execute("""SELECT 1 FROM "Products" WHERE "ProductId" = @id FOR UPDATE""", new { id });
        var product = connection.TryById<ProductRow>(id);
        connection.Execute("SAVEPOINT one_product");
        try
        {
            await action(product ?? throw DataValidation.EntityNotFoundError(new ProductRow(), id, texts));
            connection.Execute("RELEASE SAVEPOINT one_product");
        }
        catch (ValidationError error)
        {
            connection.Execute("ROLLBACK TO SAVEPOINT one_product");
            failed.Add(new()
            {
                ProductId = id,
                Code = product?.Code,
                ArabicName = product?.ArabicName,
                EnglishName = product?.EnglishName,
                ErrorCode = error.ErrorCode ?? "Refused",
                Message = error.Message,
            });
        }
    }
}

public interface IProductDeleteHandler : IDeleteHandlerAsync<ProductRow>;

public sealed class ProductDeleteHandler(IRequestContext context, StockLedger ledger) : DeleteRequestHandlerAsync<ProductRow>(context), IProductDeleteHandler
{
    /// <summary>The lines of finished orders stay and lose only the link. The caller has locked the product, so no new line can appear.</summary>
    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        await base.ValidateRequestAsync(cancellationToken);
        if (Connection.Query<int>("""
            SELECT 1 FROM "OrderLines" l JOIN "Orders" o ON o."OrderId" = l."OrderId"
            WHERE l."ProductId" = @id AND o."Status" NOT IN (@done, @cancelled) LIMIT 1
            """, new { id = Row.ProductId, done = OrderStatus.Done, cancelled = OrderStatus.Cancelled }).Any())
            throw new ValidationError("InOpenOrder", null, SalesTexts.InOpenOrder.ToString(Localizer));
        // The ledger keeps the last word: what was still there goes out with the product.
        foreach (var level in StockLedger.Lock(Connection, [Row.ProductId!.Value]).Where(level => level.OnHand > 0 || level.Quarantined > 0))
            ledger.Move(Connection, new(MovementKind.Removed, level.ProductId, level.WarehouseId, -level.OnHand, 0) { Quarantine = -level.Quarantined });
        RecordMarks.Forget(Connection, ProductMarks.Subject, Row.ProductId!.Value);
    }
}
