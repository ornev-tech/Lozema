namespace Lozema.Admin.Inventory;

/// <summary>One line of the ledger. The database refuses to change or remove one.</summary>
[ConnectionKey("Default"), Module("Inventory"), TableName("StockMovements")]
[DisplayText("حركات المخزون"), InstanceName("حركة مخزون")]
[ReadPermission(InventoryPermissions.View), ModifyPermission("?")]
public sealed class StockMovementRow : Row<StockMovementRow.RowFields>, IIdRow, INameRow
{
    private const string Warehouse = "jWarehouse";

    [DisplayText("رقم الحركة"), Identity, IdProperty, SortOrder(1, true)]
    public long? MovementId { get => fields.MovementId[this]; set => fields.MovementId[this] = value; }

    [DisplayText("الوقت"), NotNull, DateTimeKind(DateTimeKind.Utc)]
    public DateTime? Time { get => fields.Time[this]; set => fields.Time[this] = value; }

    [DisplayText("نوع الحركة"), Size(12), NotNull]
    public string? Kind { get => fields.Kind[this]; set => fields.Kind[this] = value; }

    /// <summary>The product may be gone by now.</summary>
    [DisplayText("المنتج"), NotNull]
    public int? ProductId { get => fields.ProductId[this]; set => fields.ProductId[this] = value; }

    [DisplayText("رمز المنتج"), Size(12), NotNull, QuickSearch]
    public string? ProductCode { get => fields.ProductCode[this]; set => fields.ProductCode[this] = value; }

    /// <summary>As it was called then.</summary>
    [DisplayText("اسم المنتج"), Size(200), NotNull, QuickSearch, NameProperty]
    public string? ProductName { get => fields.ProductName[this]; set => fields.ProductName[this] = value; }

    [DisplayText("المستودع"), NotNull, ForeignKey(typeof(WarehouseRow)), LeftJoin(Warehouse)]
    public int? WarehouseId { get => fields.WarehouseId[this]; set => fields.WarehouseId[this] = value; }

    [DisplayText("المستودع بالعربية"), MinSelectLevel(SelectLevel.List), Expression($"{Warehouse}.[ArabicName]")]
    public string? WarehouseArabicName { get => fields.WarehouseArabicName[this]; set => fields.WarehouseArabicName[this] = value; }

    [DisplayText("المستودع بالإنجليزية"), MinSelectLevel(SelectLevel.List), Expression($"{Warehouse}.[EnglishName]")]
    public string? WarehouseEnglishName { get => fields.WarehouseEnglishName[this]; set => fields.WarehouseEnglishName[this] = value; }

    [DisplayText("تغيّر الموجود"), NotNull]
    public int? OnHandChange { get => fields.OnHandChange[this]; set => fields.OnHandChange[this] = value; }

    [DisplayText("تغيّر المحجوز"), NotNull]
    public int? ReservedChange { get => fields.ReservedChange[this]; set => fields.ReservedChange[this] = value; }

    [DisplayText("الموجود بعدها"), NotNull]
    public int? OnHandAfter { get => fields.OnHandAfter[this]; set => fields.OnHandAfter[this] = value; }

    [DisplayText("المحجوز بعدها"), NotNull]
    public int? ReservedAfter { get => fields.ReservedAfter[this]; set => fields.ReservedAfter[this] = value; }

    [DisplayText("تغيّر الحجر"), NotNull]
    public int? QuarantineChange { get => fields.QuarantineChange[this]; set => fields.QuarantineChange[this] = value; }

    [DisplayText("الحجر بعدها"), NotNull]
    public int? QuarantineAfter { get => fields.QuarantineAfter[this]; set => fields.QuarantineAfter[this] = value; }

    [DisplayText("الطلب")]
    public int? OrderId { get => fields.OrderId[this]; set => fields.OrderId[this] = value; }

    [DisplayText("الشحنة")]
    public int? ShipmentId { get => fields.ShipmentId[this]; set => fields.ShipmentId[this] = value; }

    [DisplayText("المرتجع")]
    public int? ReturnId { get => fields.ReturnId[this]; set => fields.ReturnId[this] = value; }

    [DisplayText("السبب"), Size(300)]
    public string? Reason { get => fields.Reason[this]; set => fields.Reason[this] = value; }

    /// <summary>Empty for what the update of the database wrote.</summary>
    [DisplayText("المستخدم"), Size(100)]
    public string? Username { get => fields.Username[this]; set => fields.Username[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field MovementId = null!;
        public DateTimeField Time = null!;
        public StringEnumField<MovementKind> Kind = null!;
        public Int32Field ProductId = null!;
        public StringField ProductCode = null!;
        public StringField ProductName = null!;
        public Int32Field WarehouseId = null!;
        public StringField WarehouseArabicName = null!;
        public StringField WarehouseEnglishName = null!;
        public Int32Field OnHandChange = null!;
        public Int32Field ReservedChange = null!;
        public Int32Field OnHandAfter = null!;
        public Int32Field ReservedAfter = null!;
        public Int32Field QuarantineChange = null!;
        public Int32Field QuarantineAfter = null!;
        public Int32Field OrderId = null!;
        public Int32Field ShipmentId = null!;
        public Int32Field ReturnId = null!;
        public StringField Reason = null!;
        public StringField Username = null!;
    }
}
