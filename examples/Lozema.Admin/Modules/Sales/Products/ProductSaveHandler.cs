using System.Text.RegularExpressions;
using Lozema.Admin.Inventory;

namespace Lozema.Admin.Sales;

public interface IProductSaveHandler : ISaveHandlerAsync<ProductRow>;

public sealed partial class ProductSaveHandler(IRequestContext context, StockLedger ledger) : VersionedSaveHandler<ProductRow>(context), IProductSaveHandler
{
    private const decimal LargestAmount = 9_999_999_999.99m;

    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        if (((IRow)Row).IsAssigned(ProductRow.Fields.Code))
            Row.Code = Row.Code?.Trim().ToUpperInvariant();
        await base.ValidateRequestAsync(cancellationToken);

        if (!CodeShape().IsMatch(Row.Code ?? ""))
            throw Refuse("InvalidCode", nameof(ProductRow.Code), SalesTexts.InvalidCode);
        if (Row.ArabicName!.Length < 3)
            throw Refuse("NameTooShort", nameof(ProductRow.ArabicName), SalesTexts.NameTooShort);
        if (!IsMoney(Row.Price) || Row.Price == 0)
            throw Refuse("InvalidPrice", nameof(ProductRow.Price), SalesTexts.InvalidPrice);
        if (!IsMoney(Row.Cost))
            throw Refuse("InvalidCost", nameof(ProductRow.Cost), SalesTexts.InvalidCost);
        if (Row.TaxRate is not (null or 0 or 15))
            throw Refuse("InvalidTax", nameof(ProductRow.TaxRate), SalesTexts.InvalidTax);
        if (IsUpdate && ((IRow)Request!.Entity!).IsAssigned(ProductRow.Fields.OpeningStock))
            throw DataValidation.ReadOnlyError(ProductRow.Fields.OpeningStock, Localizer);
        if (Row.OpeningStock is < 0 or > StockLedger.Most)
            throw Refuse("InvalidQuantity", nameof(ProductRow.OpeningStock), SalesTexts.InvalidQuantity);
        if (Row.LowStockLimit < 0)
            throw Refuse("InvalidQuantity", nameof(ProductRow.LowStockLimit), SalesTexts.InvalidQuantity);

        var fields = ProductRow.Fields;
        if ((IsCreate || Row.CategoryId != Old!.CategoryId)
            && !await Connection.ExistsAsync<CategoryRow>(CategoryRow.Fields.CategoryId == Row.CategoryId!.Value, cancellationToken))
            throw Refuse("NoSuchCategory", nameof(ProductRow.CategoryId), SalesTexts.NoSuchCategory);
        if ((IsCreate || Row.Code != Old!.Code)
            && await Connection.ExistsAsync<ProductRow>(fields.Code == Row.Code! & fields.ProductId != (Row.ProductId ?? 0), cancellationToken))
            throw Refuse("UniqueViolation", nameof(ProductRow.Code), SalesTexts.CodeTaken);
    }

    protected override async Task SetInternalFieldsAsync(CancellationToken cancellationToken = default)
    {
        await base.SetInternalFieldsAsync(cancellationToken);
        // Empty is one thing in the database, not two.
        if (Row.EnglishName is "")
            Row.EnglishName = null;
        if (Row.Note is "")
            Row.Note = null;
    }

    protected override async Task AfterSaveAsync(CancellationToken cancellationToken = default)
    {
        await base.AfterSaveAsync(cancellationToken);
        if (!IsCreate)
            return;
        var id = Row.ProductId!.Value;
        var warehouse = StockLedger.DefaultWarehouse(Connection);
        ledger.Open(Connection, warehouse, [id]);
        if (Row.OpeningStock > 0)
            ledger.Move(Connection, new(MovementKind.Opening, id, warehouse, Row.OpeningStock.Value, 0));
    }

    private ValidationError Refuse(string code, string field, LocalText text) => new(code, field, text.ToString(Localizer));

    private static bool IsMoney(decimal? value) => value is null || (value is >= 0 and <= LargestAmount && decimal.Round(value.Value, 2) == value);

    [GeneratedRegex(@"\A[A-Z]{2}-[0-9]{3,6}\z")]
    private static partial Regex CodeShape();
}
