using Serenity.Extensions.Entities;

namespace Lozema.Admin.Sales;

[ConnectionKey("Default"), Module("Sales"), TableName("Categories")]
[DisplayText("الفئات"), InstanceName("فئة")]
[DataAuditLog, ReadPermission(ProductPermissions.View), ModifyPermission(ProductPermissions.Edit)]
public sealed class CategoryRow : LoggingRow<CategoryRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    [DisplayText("الرقم"), Identity, IdProperty]
    public int? CategoryId { get => fields.CategoryId[this]; set => fields.CategoryId[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, QuickSearch, NameProperty, SortOrder(1)]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    /// <summary>Without it the Arabic name is shown.</summary>
    [DisplayText("الاسم بالإنجليزية"), Size(100), QuickSearch]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    /// <summary>The category above this one. Empty on the first level.</summary>
    [DisplayText("ضمن فئة")]
    public int? ParentId { get => fields.ParentId[this]; set => fields.ParentId[this] = value; }

    /// <summary>Only its own, without those of the categories below it. Counted when a request names it.</summary>
    [DisplayText("المنتجات"), MinSelectLevel(SelectLevel.Explicit), Expression("(SELECT COUNT(*) FROM [Products] p WHERE p.[CategoryId] = T0.[CategoryId])")]
    public int? Products { get => fields.Products[this]; set => fields.Products[this] = value; }

    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field CategoryId = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public Int32Field ParentId = null!;
        public Int32Field Products = null!;
        public Int32Field Version = null!;
    }
}
