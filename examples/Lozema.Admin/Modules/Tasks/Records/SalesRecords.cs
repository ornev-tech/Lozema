using System.Data;
using Lozema.Admin.Sales;

namespace Lozema.Admin.Tasks;

/// <summary>The products and the orders of the Core, and the pattern for the records of any other module.</summary>
public sealed class ProductRecords : ITaskRecordProvider
{
    private sealed class Found
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public string Code { get; set; } = "";
    }

    public string RecordType => ProductRow.Fields.RowIdentifier;
    public LocalText Name => TaskRuleTexts.Product;

    public IEnumerable<TaskRecord> Read(IDbConnection connection, TaskActor actor, IReadOnlyCollection<string> recordIds)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return !actor.Has(ProductPermissions.View) ? []
            : connection.Query<Found>($"""SELECT p."ProductId" AS "Id", {TaskDesk.Name("p")} AS "Name", p."Code" FROM "Products" p WHERE p."ProductId" = ANY(@ids) ORDER BY p."ProductId" """, new { ids = Numbers(recordIds) })
                .Select(one => new TaskRecord(RecordType, one.Id.ToString(CultureInfo.InvariantCulture), one.Name, one.Code, actor.Has(ProductPermissions.Edit) ? $"/products/{one.Id}" : $"/products?q={Uri.EscapeDataString(one.Code)}", "box"));
    }

    /// <summary>A key that is written in another way, such as 007, is no key.</summary>
    internal static int[] Numbers(IEnumerable<string> keys) =>
        [.. keys.Where(key => int.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out var number) && number.ToString(CultureInfo.InvariantCulture) == key).Select(key => int.Parse(key, CultureInfo.InvariantCulture))];
}

public sealed class OrderRecords(ITextLocalizer texts) : ITaskRecordProvider
{
    private sealed class Found
    {
        public int Id { get; set; }
        public string Customer { get; set; } = "";
    }

    public string RecordType => OrderRow.Fields.RowIdentifier;
    public LocalText Name => OrderTexts.Order;

    public IEnumerable<TaskRecord> Read(IDbConnection connection, TaskActor actor, IReadOnlyCollection<string> recordIds)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return !actor.Has(OrderPermissions.View) ? []
            : connection.Query<Found>($"""SELECT o."OrderId" AS "Id", o."CustomerName" AS "Customer" FROM "Orders" o WHERE o."OrderId" = ANY(@ids) AND {OrderAccess.Sees(actor.Has, actor.UserId, "o")} ORDER BY o."OrderId" """, new { ids = ProductRecords.Numbers(recordIds) })
                .Select(one => new TaskRecord(RecordType, one.Id.ToString(CultureInfo.InvariantCulture), $"{OrderTexts.Order.ToString(texts)} {one.Id}", one.Customer, $"/orders/{one.Id}", "cart"));
    }
}
