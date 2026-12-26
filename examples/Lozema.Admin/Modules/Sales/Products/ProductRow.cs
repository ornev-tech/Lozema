using System.ComponentModel;
using Serenity.Extensions.Entities;

namespace Lozema.Admin.Sales;

/// <summary>Only the fields of today's product page. Those that it marks as proposed are not here until the owner confirms them.</summary>
[ConnectionKey("Default"), Module("Sales"), TableName("Products")]
[DisplayText("المنتجات"), InstanceName("منتج")]
[DataAuditLog, ReadPermission(ProductPermissions.View), UpdatePermission(ProductPermissions.Edit), DeletePermission(ProductPermissions.Delete)]
// A product has a price from the start, so adding one needs the right to set it.
[InsertPermission(ProductPermissions.Edit + "&" + ProductPermissions.Price)]
public sealed class ProductRow : LoggingRow<ProductRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    private const string Category = "jCategory";
    private const string OnHand = "(SELECT COALESCE(SUM(s.[OnHand]), 0) FROM [WarehouseStock] s WHERE s.[ProductId] = T0.[ProductId])";
    private const string CanBeSold = "(SELECT COALESCE(SUM(s.[OnHand] - s.[Reserved]), 0) FROM [WarehouseStock] s WHERE s.[ProductId] = T0.[ProductId])";

    /// <summary>The same values from the sums that the database keeps, see <see cref="Host.Services.Together"/>.</summary>
    internal const string AllStock = """SELECT "ProductId", "OnHand", "Reserved" FROM "ProductStock" """;
    internal static string OnHandIn(string sums) => $"{sums}.\"OnHand\"";
    internal static string ReservedIn(string sums) => $"{sums}.\"Reserved\"";
    internal static string AvailableIn(string sums) => $"({sums}.\"OnHand\" - {sums}.\"Reserved\")";
    internal static string StockStateOf(string available) => $"(CASE WHEN {available} = 0 THEN '{StockStates.Out}' WHEN {available} < T0.\"LowStockLimit\" THEN '{StockStates.Low}' ELSE '{StockStates.Enough}' END)";

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? ProductId { get => fields.ProductId[this]; set => fields.ProductId[this] = value; }

    [DisplayText("رمز المنتج"), Size(12), NotNull, QuickSearch]
    public string? Code { get => fields.Code[this]; set => fields.Code[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(200), NotNull, QuickSearch, NameProperty]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    /// <summary>Without it the Arabic name is shown.</summary>
    [DisplayText("الاسم بالإنجليزية"), Size(200), QuickSearch]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    [DisplayText("الفئة"), NotNull, ForeignKey(typeof(CategoryRow)), LeftJoin(Category), TextualField(nameof(CategoryArabicName))]
    public int? CategoryId { get => fields.CategoryId[this]; set => fields.CategoryId[this] = value; }

    [DisplayText("الفئة بالعربية"), MinSelectLevel(SelectLevel.List), Expression($"{Category}.[ArabicName]")]
    public string? CategoryArabicName { get => fields.CategoryArabicName[this]; set => fields.CategoryArabicName[this] = value; }

    [DisplayText("الفئة بالإنجليزية"), MinSelectLevel(SelectLevel.List), Expression($"{Category}.[EnglishName]")]
    public string? CategoryEnglishName { get => fields.CategoryEnglishName[this]; set => fields.CategoryEnglishName[this] = value; }

    [DisplayText("الحالة"), Size(10), NotNull, DefaultValue(ProductStatus.Draft)]
    public string? Status { get => fields.Status[this]; set => fields.Status[this] = value; }

    [DisplayText("سعر البيع قبل الضريبة"), Size(12), Scale(2), NotNull, ModifyPermission(ProductPermissions.Price)]
    public decimal? Price { get => fields.Price[this]; set => fields.Price[this] = value; }

    /// <summary>What the goods cost the company. Seeing products is not enough to read it.</summary>
    [DisplayText("التكلفة"), Size(12), Scale(2), ReadPermission(ProductPermissions.Cost), ModifyPermission(ProductPermissions.Price)]
    public decimal? Cost { get => fields.Cost[this]; set => fields.Cost[this] = value; }

    /// <summary>In percent: 15, or 0 when exempt.</summary>
    [DisplayText("الضريبة"), NotNull, DefaultValue(15), ModifyPermission(ProductPermissions.Price)]
    public short? TaxRate { get => fields.TaxRate[this]; set => fields.TaxRate[this] = value; }

    /// <summary>What lies in all warehouses. Only <see cref="Inventory.StockLedger"/> changes it; the column of this name in the table is from before and is not read.</summary>
    [DisplayText("الموجود"), MinSelectLevel(SelectLevel.List), Expression(OnHand)]
    public int? Stock { get => fields.Stock[this]; set => fields.Stock[this] = value; }

    [DisplayText("المحجوز"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COALESCE(SUM(s.[Reserved]), 0) FROM [WarehouseStock] s WHERE s.[ProductId] = T0.[ProductId])")]
    public int? Reserved { get => fields.Reserved[this]; set => fields.Reserved[this] = value; }

    /// <summary>What can still be sold.</summary>
    [DisplayText("المتاح"), MinSelectLevel(SelectLevel.List), Expression(CanBeSold)]
    public int? Available { get => fields.Available[this]; set => fields.Available[this] = value; }

    /// <summary>Only for a new product: goes to the default warehouse as its first movement.</summary>
    [DisplayText("الكمية الافتتاحية"), NotMapped, Updatable(false), ModifyPermission(ProductPermissions.Stock), MinSelectLevel(SelectLevel.Never)]
    public int? OpeningStock { get => fields.OpeningStock[this]; set => fields.OpeningStock[this] = value; }

    [DisplayText("الحد الأدنى للتنبيه"), ModifyPermission(ProductPermissions.Stock)]
    public int? LowStockLimit { get => fields.LowStockLimit[this]; set => fields.LowStockLimit[this] = value; }

    [DisplayText("حالة المخزون"), MinSelectLevel(SelectLevel.List), Expression($"(CASE WHEN {CanBeSold} = 0 THEN '{StockStates.Out}' WHEN {CanBeSold} < T0.[LowStockLimit] THEN '{StockStates.Low}' ELSE '{StockStates.Enough}' END)")]
    public string? StockState { get => fields.StockState[this]; set => fields.StockState[this] = value; }

    [DisplayText("متاح منذ")]
    public DateTime? AvailableSince { get => fields.AvailableSince[this]; set => fields.AvailableSince[this] = value; }

    [DisplayText("وصف مختصر"), Size(300)]
    public string? Note { get => fields.Note[this]; set => fields.Note[this] = value; }

    /// <summary>Sent back with a change, so that nobody saves over a change they have not seen.</summary>
    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    [DisplayText("آخر تعديل"), MinSelectLevel(SelectLevel.List), Expression("COALESCE(T0.[UpdateDate], T0.[InsertDate])"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? LastChanged { get => fields.LastChanged[this]; set => fields.LastChanged[this] = value; }

    /// <summary>For the message that somebody else changed the product.</summary>
    [DisplayText("آخر من عدّل"), Expression("(SELECT u.[DisplayName] FROM [Users] u WHERE u.[UserId] = COALESCE(T0.[UpdateUserId], T0.[InsertUserId]))")]
    [MinSelectLevel(SelectLevel.Details)]
    public string? LastChangedBy { get => fields.LastChangedBy[this]; set => fields.LastChangedBy[this] = value; }

    /// <summary>What the reader marked: flag, favorite or both with a comma between them. As a filter it is one of the two. See <see cref="ProductMarks"/>.</summary>
    [DisplayText("العلامات"), NotMapped, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.Never)]
    public string? Marks { get => fields.Marks[this]; set => fields.Marks[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field ProductId = null!;
        public StringField Code = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public Int32Field CategoryId = null!;
        public StringField CategoryArabicName = null!;
        public StringField CategoryEnglishName = null!;
        public StringEnumField<ProductStatus> Status = null!;
        public DecimalField Price = null!;
        public DecimalField Cost = null!;
        public Int16Field TaxRate = null!;
        public Int32Field Stock = null!;
        public Int32Field Reserved = null!;
        public Int32Field Available = null!;
        public Int32Field OpeningStock = null!;
        public Int32Field LowStockLimit = null!;
        public StringEnumField<StockStates> StockState = null!;
        public DateTimeField AvailableSince = null!;
        public StringField Note = null!;
        public Int32Field Version = null!;
        public DateTimeField LastChanged = null!;
        public StringField LastChangedBy = null!;
        public StringField Marks = null!;
    }
}
