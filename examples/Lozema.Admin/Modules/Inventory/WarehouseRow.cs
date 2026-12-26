using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;
using System.Text.RegularExpressions;
using Serenity.Extensions.Entities;

namespace Lozema.Admin.Inventory;

[ConnectionKey("Default"), Module("Inventory"), TableName("Warehouses")]
[DisplayText("المستودعات"), InstanceName("مستودع")]
[DataAuditLog, ReadPermission(InventoryPermissions.View + "|" + ProductPermissions.View + "|" + OrderPermissions.View), ModifyPermission(InventoryPermissions.Warehouses)]
public sealed class WarehouseRow : LoggingRow<WarehouseRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    [DisplayText("الرقم"), Identity, IdProperty]
    public int? WarehouseId { get => fields.WarehouseId[this]; set => fields.WarehouseId[this] = value; }

    [DisplayText("رمز المستودع"), Size(12), NotNull, QuickSearch]
    public string? Code { get => fields.Code[this]; set => fields.Code[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, QuickSearch, NameProperty, SortOrder(1)]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    /// <summary>Without it the Arabic name is shown.</summary>
    [DisplayText("الاسم بالإنجليزية"), Size(100), QuickSearch]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    /// <summary>Orders reserve here first, and the stock of a new product goes here. There is always one.</summary>
    [DisplayText("الافتراضي"), NotNull, DefaultValue(false)]
    public bool? IsDefault { get => fields.IsDefault[this]; set => fields.IsDefault[this] = value; }

    [DisplayText("يعمل"), NotNull, DefaultValue(1)]
    public short? IsActive { get => fields.IsActive[this]; set => fields.IsActive[this] = value; }

    [DisplayText("الكمية الموجودة"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COALESCE(SUM(s.[OnHand]), 0) FROM [WarehouseStock] s WHERE s.[WarehouseId] = T0.[WarehouseId])")]
    public int? OnHand { get => fields.OnHand[this]; set => fields.OnHand[this] = value; }

    [DisplayText("المحجوز"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COALESCE(SUM(s.[Reserved]), 0) FROM [WarehouseStock] s WHERE s.[WarehouseId] = T0.[WarehouseId])")]
    public int? Reserved { get => fields.Reserved[this]; set => fields.Reserved[this] = value; }

    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field WarehouseId = null!;
        public StringField Code = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public BooleanField IsDefault = null!;
        public Int16Field IsActive = null!;
        public Int32Field OnHand = null!;
        public Int32Field Reserved = null!;
        public Int32Field Version = null!;
    }
}

/// <summary>There is no deleting: movements and shipments name their warehouse. One that is not used any more is switched off.</summary>
[Route("Services/Inventory/Warehouse/[action]")]
[ConnectionKey(typeof(WarehouseRow)), ServiceAuthorize(typeof(WarehouseRow))]
public sealed class WarehouseEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(WarehouseRow))]
    public Task<SaveResponse> Create(IUnitOfWork uow, SaveRequest<WarehouseRow> request, [FromServices] IWarehouseSaveHandler handler,
        CancellationToken cancellationToken) => handler.CreateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeUpdate(typeof(WarehouseRow))]
    public Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<WarehouseRow> request, [FromServices] IWarehouseSaveHandler handler,
        CancellationToken cancellationToken) => handler.UpdateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(WarehouseRow))]
    public Task<ListResponse<WarehouseRow>> List(IDbConnection connection, ListRequest request, [FromServices] IWarehouseListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);
}

public interface IWarehouseListHandler : IListHandlerAsync<WarehouseRow>;

public sealed class WarehouseListHandler(IRequestContext context) : SearchListHandler<WarehouseRow>(context), IWarehouseListHandler;

public interface IWarehouseSaveHandler : ISaveHandlerAsync<WarehouseRow>;

public sealed partial class WarehouseSaveHandler(IRequestContext context) : VersionedSaveHandler<WarehouseRow>(context), IWarehouseSaveHandler
{
    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        if (((IRow)Row).IsAssigned(WarehouseRow.Fields.Code))
            Row.Code = Row.Code?.Trim().ToUpperInvariant();
        await base.ValidateRequestAsync(cancellationToken);
        Row.EnglishName = Row.EnglishName.TrimToNull();
        if (!CodeShape().IsMatch(Row.Code ?? ""))
            throw Refuse("InvalidCode", nameof(WarehouseRow.Code), InventoryTexts.InvalidWarehouseCode);
        var fields = WarehouseRow.Fields;
        if (await Connection.ExistsAsync<WarehouseRow>((fields.Code == Row.Code! | fields.ArabicName == Row.ArabicName!) & fields.WarehouseId != (Row.WarehouseId ?? 0), cancellationToken))
            throw Refuse("UniqueViolation", nameof(WarehouseRow.Code), InventoryTexts.WarehouseTaken);
        // One at a time, so that there is always exactly one default.
        Connection.Execute("""SELECT 1 FROM "Warehouses" ORDER BY "WarehouseId" FOR UPDATE""");
        if (IsUpdate && Old!.IsDefault == true && (Row.IsDefault != true || Row.IsActive != 1) || (Row.IsDefault == true && Row.IsActive == 0))
            throw Refuse("DefaultStays", nameof(WarehouseRow.IsDefault), InventoryTexts.DefaultStays);
        if (IsUpdate && Old!.IsActive == 1 && Row.IsActive != 1 && Connection.Query<int>("""
            SELECT 1 WHERE EXISTS (SELECT 1 FROM "WarehouseStock" WHERE "WarehouseId" = @id AND ("OnHand" > 0 OR "Quarantined" > 0))
                OR EXISTS (SELECT 1 FROM "Returns" WHERE "WarehouseId" = @id AND "Status" NOT IN ('approved', 'refused'))
            """, new { id = Row.WarehouseId }).Any())
            throw Refuse("WarehouseInUse", nameof(WarehouseRow.IsActive), InventoryTexts.WarehouseInUse);
        if (Row.IsDefault == true && (IsCreate || Old!.IsDefault != true))
            Connection.Execute("""UPDATE "Warehouses" SET "IsDefault" = false WHERE "IsDefault" """);
    }

    private ValidationError Refuse(string code, string field, LocalText text) => new(code, field, text.ToString(Localizer));

    [GeneratedRegex(@"\A[A-Z0-9][A-Z0-9-]{1,11}\z")]
    private static partial Regex CodeShape();
}
