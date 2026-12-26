using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>
/// The steps of the money of an order. Each answers with the order as it is then, needs a RequestId and the Version of the order that the
/// person saw, and asks for its own right, see <see cref="OrderFlow"/>. No service here moves money.
/// </summary>
[Route("Services/Sales/OrderMoney/[action]")]
[ConnectionKey(typeof(OrderRow)), ServiceAuthorize(typeof(OrderRow))]
public sealed class OrderMoneyEndpoint : ServiceEndpoint
{
    /// <summary>What the customer would get back for a cancellation or a return, before anybody confirms it.</summary>
    [HttpPost, AuthorizeRetrieve(typeof(OrderRow))]
    public MoneyBack Preview(IDbConnection connection, OrderStepRequest request, [FromServices] OrderFlow flow) => flow.Preview(connection, request);

    [HttpPost]
    public Task<OrderStateResponse> Pay(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.PayAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> VoidPayment(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.VoidPaymentAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> RequestRefund(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.RequestRefundAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> ApproveRefund(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ApproveRefundAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> RefuseRefund(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.RefuseRefundAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> CompleteRefund(IUnitOfWork uow, OrderMoneyRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.CompleteRefundAsync(uow, request, cancellationToken);
}

/// <summary>A refund in the list for finance. Only <see cref="OrderMoney"/> writes one.</summary>
[ConnectionKey("Default"), Module("Sales"), TableName("OrderRefunds")]
[DisplayText("طلبات الاسترداد"), InstanceName("طلب استرداد")]
[ReadPermission(OrderPermissions.View), ModifyPermission("?")]
public sealed class RefundRow : Row<RefundRow.RowFields>, IIdRow
{
    private const string Order = "jOrder";

    [DisplayText("رقم الاسترداد"), Identity, IdProperty, QuickSearch(SearchType.Equals), SortOrder(1, true)]
    public int? RefundId { get => fields.RefundId[this]; set => fields.RefundId[this] = value; }

    [DisplayText("الطلب"), NotNull, ForeignKey(typeof(OrderRow)), LeftJoin(Order), QuickSearch(SearchType.Equals)]
    public int? OrderId { get => fields.OrderId[this]; set => fields.OrderId[this] = value; }

    [DisplayText("العميل"), MinSelectLevel(SelectLevel.List), Expression($"{Order}.[CustomerName]"), QuickSearch]
    public string? CustomerName { get => fields.CustomerName[this]; set => fields.CustomerName[this] = value; }

    /// <summary>A step sends it back, like on the page of the order.</summary>
    [DisplayText("إصدار الطلب"), MinSelectLevel(SelectLevel.List), Expression($"{Order}.[Version]")]
    public int? OrderVersion { get => fields.OrderVersion[this]; set => fields.OrderVersion[this] = value; }

    [DisplayText("المبلغ"), Size(14), Scale(2), NotNull]
    public decimal? Amount { get => fields.Amount[this]; set => fields.Amount[this] = value; }

    [DisplayText("الحالة"), Size(10), NotNull]
    public string? Status { get => fields.Status[this]; set => fields.Status[this] = value; }

    [DisplayText("السبب"), Size(300)]
    public string? Reason { get => fields.Reason[this]; set => fields.Reason[this] = value; }

    [DisplayText("وقت الطلب"), NotNull, DateTimeKind(DateTimeKind.Utc)]
    public DateTime? RequestedDate { get => fields.RequestedDate[this]; set => fields.RequestedDate[this] = value; }

    [DisplayText("رقم من طلب"), NotNull]
    public int? RequestedUserId { get => fields.RequestedUserId[this]; set => fields.RequestedUserId[this] = value; }

    [DisplayText("طلبه"), MinSelectLevel(SelectLevel.List), Expression("(SELECT u.[DisplayName] FROM [Users] u WHERE u.[UserId] = T0.[RequestedUserId])")]
    public string? RequestedBy { get => fields.RequestedBy[this]; set => fields.RequestedBy[this] = value; }

    [DisplayText("وقت القرار"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? DecidedDate { get => fields.DecidedDate[this]; set => fields.DecidedDate[this] = value; }

    [DisplayText("قرره"), MinSelectLevel(SelectLevel.List), Expression("(SELECT u.[DisplayName] FROM [Users] u WHERE u.[UserId] = T0.[DecidedUserId])")]
    public string? DecidedBy { get => fields.DecidedBy[this]; set => fields.DecidedBy[this] = value; }

    [DisplayText("سبب الرفض"), Size(300)]
    public string? DecisionReason { get => fields.DecisionReason[this]; set => fields.DecisionReason[this] = value; }

    [DisplayText("وقت التسجيل كمدفوع"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? CompletedDate { get => fields.CompletedDate[this]; set => fields.CompletedDate[this] = value; }

    [DisplayText("طريقة الرد"), Size(10)]
    public string? Method { get => fields.Method[this]; set => fields.Method[this] = value; }

    [DisplayText("مرجع التحويل"), Size(100)]
    public string? Reference { get => fields.Reference[this]; set => fields.Reference[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field RefundId = null!;
        public Int32Field OrderId = null!;
        public StringField CustomerName = null!;
        public Int32Field OrderVersion = null!;
        public DecimalField Amount = null!;
        public StringEnumField<RefundStatus> Status = null!;
        public StringField Reason = null!;
        public DateTimeField RequestedDate = null!;
        public Int32Field RequestedUserId = null!;
        public StringField RequestedBy = null!;
        public DateTimeField DecidedDate = null!;
        public StringField DecidedBy = null!;
        public StringField DecisionReason = null!;
        public DateTimeField CompletedDate = null!;
        public StringEnumField<Payment> Method = null!;
        public StringField Reference = null!;
    }
}

/// <summary>All refunds of all orders. Its steps are those of <see cref="OrderMoneyEndpoint"/>, with OrderId and OrderVersion of the line.</summary>
[Route("Services/Sales/Refund/[action]")]
[ConnectionKey(typeof(RefundRow)), ServiceAuthorize(typeof(RefundRow))]
public sealed class RefundEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(RefundRow))]
    public Task<ListResponse<RefundRow>> List(IDbConnection connection, ListRequest request, [FromServices] IRefundListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(RefundRow))]
    public Task<FileContentResult> Export(IUnitOfWork uow, ExportRequest request, [FromServices] IRefundListHandler handler, [FromServices] ListExport export,
        [FromServices] ITextLocalizer texts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(export);
        return export.WriteAsync(uow, request, handler, "refunds", Columns(texts), cancellationToken);
    }

    [HttpPost, AuthorizeList(typeof(RefundRow))]
    public ExportColumnsResponse ExportColumns(ServiceRequest request, [FromServices] ITextLocalizer texts) => ListExport.Describe(Columns(texts));

    private static List<ExportColumn<RefundRow>> Columns(ITextLocalizer texts)
    {
        var fields = RefundRow.Fields;
        var (statuses, methods) = (EnumNames.Of(typeof(RefundStatus), texts), EnumNames.Of(typeof(Payment), texts));
        return
        [
            new(fields.RefundId, texts, one => one.RefundId),
            new(fields.OrderId, texts, one => one.OrderId),
            new(fields.CustomerName, texts, one => one.CustomerName),
            new(fields.Amount, texts, one => one.Amount, isSummed: true),
            new(fields.Status, texts, one => statuses[one.Status!]),
            new(fields.Reason, texts, one => one.Reason),
            new(fields.RequestedDate, texts, one => one.RequestedDate),
            new(fields.RequestedBy, texts, one => one.RequestedBy),
            new(fields.DecidedDate, texts, one => one.DecidedDate),
            new(fields.DecidedBy, texts, one => one.DecidedBy),
            new(fields.DecisionReason, texts, one => one.DecisionReason),
            new(fields.CompletedDate, texts, one => one.CompletedDate),
            new(fields.Method, texts, one => one.Method is null ? null : methods[one.Method]),
            new(fields.Reference, texts, one => one.Reference),
        ];
    }
}

public interface IRefundListHandler : IListHandlerAsync<RefundRow>;

public sealed class RefundListHandler(IRequestContext context) : SearchListHandler<RefundRow>(context), IRefundListHandler
{
    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        if (OrderAccess.Sees(Permissions, Context.User, "o") is var seen && seen != OrderAccess.Everything)
            query.Where($"""T0."OrderId" IN (SELECT o."OrderId" FROM "Orders" o WHERE {seen})""");
    }
}
