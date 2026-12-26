namespace Lozema.Admin.Sales;

[ConnectionKey("Default"), Module("Sales"), TableName("OrderLines")]
[DisplayText("منتجات الطلب"), InstanceName("منتج في طلب")]
[ReadPermission(OrderPermissions.View), ModifyPermission("?")]
public sealed class OrderLineRow : Row<OrderLineRow.RowFields>, IIdRow
{
    private const string Product = "jProduct";

    [DisplayText("الرقم"), Identity, IdProperty]
    public long? OrderLineId { get => fields.OrderLineId[this]; set => fields.OrderLineId[this] = value; }

    [DisplayText("الطلب"), NotNull, ForeignKey(typeof(OrderRow))]
    public int? OrderId { get => fields.OrderId[this]; set => fields.OrderId[this] = value; }

    /// <summary>Empty when the product was deleted later.</summary>
    [DisplayText("المنتج"), ForeignKey(typeof(ProductRow)), LeftJoin(Product)]
    public int? ProductId { get => fields.ProductId[this]; set => fields.ProductId[this] = value; }

    [DisplayText("اسم المنتج بالعربية"), Expression($"{Product}.[ArabicName]")]
    public string? ProductArabicName { get => fields.ProductArabicName[this]; set => fields.ProductArabicName[this] = value; }

    [DisplayText("اسم المنتج بالإنجليزية"), Expression($"{Product}.[EnglishName]")]
    public string? ProductEnglishName { get => fields.ProductEnglishName[this]; set => fields.ProductEnglishName[this] = value; }

    [DisplayText("الكمية"), NotNull]
    public int? Quantity { get => fields.Quantity[this]; set => fields.Quantity[this] = value; }

    [DisplayText("المشحون"), NotNull]
    public int? Shipped { get => fields.Shipped[this]; set => fields.Shipped[this] = value; }

    [DisplayText("الملغى"), NotNull]
    public int? Cancelled { get => fields.Cancelled[this]; set => fields.Cancelled[this] = value; }

    [DisplayText("المحجوز"), Expression("(SELECT COALESCE(SUM(r.[Quantity]), 0) FROM [Reservations] r WHERE r.[OrderLineId] = T0.[OrderLineId])")]
    public int? Reserved { get => fields.Reserved[this]; set => fields.Reserved[this] = value; }

    /// <summary>In returns that were not refused, whatever the state of them is.</summary>
    [DisplayText("المرتجع"), Expression("(SELECT COALESCE(SUM(b.[Quantity]), 0) FROM [ReturnLines] b JOIN [Returns] a ON a.[ReturnId] = b.[ReturnId] WHERE b.[OrderLineId] = T0.[OrderLineId] AND a.[Status] <> 'refused')")]
    public int? Returned { get => fields.Returned[this]; set => fields.Returned[this] = value; }

    /// <summary>What one piece cost then, before tax.</summary>
    [DisplayText("السعر"), Size(12), Scale(2), NotNull]
    public decimal? Price { get => fields.Price[this]; set => fields.Price[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field OrderLineId = null!;
        public Int32Field OrderId = null!;
        public Int32Field ProductId = null!;
        public StringField ProductArabicName = null!;
        public StringField ProductEnglishName = null!;
        public Int32Field Quantity = null!;
        public Int32Field Shipped = null!;
        public Int32Field Cancelled = null!;
        public Int32Field Reserved = null!;
        public Int32Field Returned = null!;
        public DecimalField Price = null!;
    }
}
