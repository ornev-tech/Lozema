using Serenity.Extensions.Entities;

namespace Lozema.Admin.Sales;

/// <summary>An order. <see cref="OrderDrafts"/> writes it, and from its confirmation on only <see cref="OrderFlow"/> changes it.</summary>
[ConnectionKey("Default"), Module("Sales"), TableName("Orders")]
[DisplayText("الطلبات"), InstanceName("طلب")]
[DataAuditLog, ReadPermission(OrderPermissions.View), ModifyPermission("?")]
public sealed class OrderRow : LoggingRow<OrderRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    [DisplayText("رقم الطلب"), Identity, IdProperty, QuickSearch(SearchType.Equals), SortOrder(1, true)]
    public int? OrderId { get => fields.OrderId[this]; set => fields.OrderId[this] = value; }

    [DisplayText("العميل"), Size(200), NotNull, Insertable(false), Updatable(false), QuickSearch, NameProperty]
    public string? CustomerName { get => fields.CustomerName[this]; set => fields.CustomerName[this] = value; }

    /// <summary>Without it the customer is not written to.</summary>
    [DisplayText("بريد العميل"), Size(100), Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Details)]
    public string? CustomerEmail { get => fields.CustomerEmail[this]; set => fields.CustomerEmail[this] = value; }

    [DisplayText("لغة رسائل العميل"), Size(2), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Details)]
    public string? CustomerLanguage { get => fields.CustomerLanguage[this]; set => fields.CustomerLanguage[this] = value; }

    [DisplayText("تاريخ الطلب"), NotNull, Insertable(false), Updatable(false), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? OrderDate { get => fields.OrderDate[this]; set => fields.OrderDate[this] = value; }

    [DisplayText("الحالة"), Size(10), NotNull]
    public string? Status { get => fields.Status[this]; set => fields.Status[this] = value; }

    [DisplayText("الدفع"), Size(10), NotNull, Insertable(false), Updatable(false)]
    public string? Payment { get => fields.Payment[this]; set => fields.Payment[this] = value; }

    /// <summary>With tax, as the customer pays it.</summary>
    [DisplayText("الإجمالي"), Size(14), Scale(2), NotNull, Insertable(false), Updatable(false)]
    public decimal? Total { get => fields.Total[this]; set => fields.Total[this] = value; }

    /// <summary>Of the whole order, before tax.</summary>
    [DisplayText("الخصم"), Size(14), Scale(2), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Details)]
    public decimal? Discount { get => fields.Discount[this]; set => fields.Discount[this] = value; }

    [DisplayText("الشحن شامل الضريبة"), Size(14), Scale(2), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Details)]
    public decimal? Shipping { get => fields.Shipping[this]; set => fields.Shipping[this] = value; }

    [DisplayText("عدد المنتجات"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COUNT(*) FROM [OrderLines] l WHERE l.[OrderId] = T0.[OrderId])")]
    public int? LineCount { get => fields.LineCount[this]; set => fields.LineCount[this] = value; }

    /// <summary>Only when one order is read.</summary>
    [DisplayText("المنتجات"), NotMapped, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Explicit)]
    public List<OrderLineRow>? Lines { get => fields.Lines[this]; set => fields.Lines[this] = value; }

    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    [DisplayText("آخر من عدّل"), Expression("(SELECT u.[DisplayName] FROM [Users] u WHERE u.[UserId] = COALESCE(T0.[UpdateUserId], T0.[InsertUserId]))")]
    [MinSelectLevel(SelectLevel.Details)]
    public string? LastChangedBy { get => fields.LastChangedBy[this]; set => fields.LastChangedBy[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field OrderId = null!;
        public StringField CustomerName = null!;
        public StringField CustomerEmail = null!;
        public StringEnumField<CustomerLanguage> CustomerLanguage = null!;
        public DateTimeField OrderDate = null!;
        public StringEnumField<OrderStatus> Status = null!;
        public StringEnumField<Payment> Payment = null!;
        public DecimalField Total = null!;
        public DecimalField Discount = null!;
        public DecimalField Shipping = null!;
        public Int32Field LineCount = null!;
        public RowListField<OrderLineRow> Lines = null!;
        public Int32Field Version = null!;
        public StringField LastChangedBy = null!;
    }
}
