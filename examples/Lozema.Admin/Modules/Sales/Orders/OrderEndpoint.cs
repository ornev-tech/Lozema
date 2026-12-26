using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

[Route("Services/Sales/Order/[action]")]
[ConnectionKey(typeof(OrderRow)), ServiceAuthorize(typeof(OrderRow))]
public sealed class OrderEndpoint : ServiceEndpoint
{
    /// <summary>The order with its reservations, shipments and returns.</summary>
    [HttpPost, AuthorizeRetrieve(typeof(OrderRow))]
    public Task<OrderStateResponse> State(IDbConnection connection, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) =>
        flow.ReadAsync(connection, request.OrderId, cancellationToken);

    /// <summary>A new order, or a changed draft.</summary>
    [HttpPost]
    public OrderDraftResponse SaveDraft(IUnitOfWork uow, OrderDraftRequest request, [FromServices] OrderDrafts drafts)
    {
        ArgumentNullException.ThrowIfNull(drafts);
        return drafts.Save(uow, request);
    }

    // Each step asks for its own right, see OrderFlow.
    [HttpPost]
    public Task<OrderStateResponse> Confirm(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ConfirmAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> ReserveMissing(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ReserveMissingAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> StartPacking(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.StartPackingAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> StepBack(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.StepBackAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> Ship(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ShipAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> Deliver(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.DeliverAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> Cancel(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.CancelAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> ExpectReturn(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ExpectReturnAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> ReceiveReturn(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ReceiveReturnAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> InspectReturn(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.InspectReturnAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> ApproveReturn(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.ApproveReturnAsync(uow, request, cancellationToken);

    [HttpPost]
    public Task<OrderStateResponse> RefuseReturn(IUnitOfWork uow, OrderStepRequest request, [FromServices] OrderFlow flow, CancellationToken cancellationToken) => flow.RefuseReturnAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeRetrieve(typeof(OrderRow))]
    public Task<RetrieveResponse<OrderRow>> Retrieve(IDbConnection connection, RetrieveRequest request, [FromServices] IOrderRetrieveHandler handler,
        CancellationToken cancellationToken) => handler.RetrieveAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(OrderRow))]
    public Task<ListResponse<OrderRow>> List(IDbConnection connection, ListRequest request, [FromServices] IOrderListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(OrderRow))]
    public Task<FileContentResult> Export(IUnitOfWork uow, ExportRequest request, [FromServices] IOrderListHandler handler, [FromServices] ListExport export,
        [FromServices] ITextLocalizer texts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(export);
        return export.WriteAsync(uow, request, handler, "orders", Columns(texts), cancellationToken);
    }

    [HttpPost, AuthorizeList(typeof(OrderRow))]
    public ExportColumnsResponse ExportColumns(ServiceRequest request, [FromServices] ITextLocalizer texts) => ListExport.Describe(Columns(texts));

    private static List<ExportColumn<OrderRow>> Columns(ITextLocalizer texts)
    {
        var fields = OrderRow.Fields;
        var (statuses, payments) = (EnumNames.Of(typeof(OrderStatus), texts), EnumNames.Of(typeof(Payment), texts));
        return
        [
            new(fields.OrderId, texts, order => order.OrderId),
            new(fields.CustomerName, texts, order => order.CustomerName),
            new(fields.OrderDate, texts, order => order.OrderDate),
            new(fields.LineCount, texts, order => order.LineCount, isSummed: true),
            new(fields.Status, texts, order => statuses[order.Status!]),
            new(fields.Payment, texts, order => payments[order.Payment!]),
            new(fields.Total, texts, order => order.Total, isSummed: true),
        ];
    }

    /// <summary>What all orders of a list come to, on every page of it: their sum, average, smallest and largest. The handler of the list builds the query, so both hold the same orders.</summary>
    [HttpPost, AuthorizeList(typeof(OrderRow))]
    public async Task<OrderSumResponse> Sum(IDbConnection connection, ListRequest request, [FromServices] IRequestContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var query = await new OrderListHandler(context).CaptureQueryAsync(connection, new ListRequest
        {
            ContainsText = request.ContainsText,
            EqualityFilter = request.EqualityFilter,
            Criteria = request.Criteria,
            ColumnSelection = ColumnSelection.KeyOnly,
            IncludeColumns = [nameof(OrderRow.Total), nameof(OrderRow.LineCount)],
        }, cancellationToken);
        return connection.Query<OrderSumResponse>($"""
            SELECT COALESCE(sum(q."Total"), 0) AS "Total", avg(q."Total") AS "Average", min(q."Total") AS "Smallest", max(q."Total") AS "Largest",
                COALESCE(sum(q."LineCount"), 0)::bigint AS "Lines", avg(q."LineCount") AS "AverageLines", min(q."LineCount")::int AS "FewestLines", max(q."LineCount")::int AS "MostLines"
            FROM ({query}) q
            """, query.Params).Single();
    }

    /// <summary>How many orders have each status, for the tabs above the list. The search and the dates do not change them.</summary>
    [HttpPost, AuthorizeList(typeof(OrderRow))]
    public OrderCountsResponse CountByStatus(IDbConnection connection, [FromServices] OrderAccess access)
    {
        ArgumentNullException.ThrowIfNull(access);
        var found = connection.Query<OrderCount>($"""SELECT o."Status", count(*)::int AS "Orders" FROM "Orders" o WHERE {access.Sees("o")} GROUP BY o."Status" """).ToDictionary(count => count.Status!);
        return new() { Counts = [.. StringEnum.GetValues<OrderStatus>().Select(status => found.GetValueOrDefault(status) ?? new() { Status = status })] };
    }
}

public sealed class OrderSumResponse : ServiceResponse
{
    public decimal Total { get; set; }
    /// <summary>Null without orders, like the smallest and the largest: nothing is not zero.</summary>
    public decimal? Average { get; set; }
    public decimal? Smallest { get; set; }
    public decimal? Largest { get; set; }
    public long Lines { get; set; }
    public decimal? AverageLines { get; set; }
    public int? FewestLines { get; set; }
    public int? MostLines { get; set; }
}

public sealed class OrderCount
{
    public string? Status { get; set; }
    public int Orders { get; set; }
}

public sealed class OrderCountsResponse : ServiceResponse
{
    /// <summary>Every status in its order, also those without orders.</summary>
    public required IReadOnlyList<OrderCount> Counts { get; init; }
    public int All => Counts.Sum(count => count.Orders);
}

public interface IOrderRetrieveHandler : IRetrieveHandlerAsync<OrderRow>;

public sealed class OrderRetrieveHandler(IRequestContext context) : RetrieveRequestHandlerAsync<OrderRow>(context), IOrderRetrieveHandler
{
    protected override async Task PrepareQueryAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.PrepareQueryAsync(query, cancellationToken);
        query.Where(OrderAccess.Sees(Permissions, Context.User, "T0"));
    }

    protected override async Task OnReturnAsync(CancellationToken cancellationToken = default)
    {
        await base.OnReturnAsync(cancellationToken);
        var fields = OrderLineRow.Fields;
        Row.Lines = await Connection.ListAsync<OrderLineRow>(query => query.SelectTableFields()
            .Select(fields.ProductArabicName, fields.ProductEnglishName, fields.Reserved, fields.Returned)
            .Where(fields.OrderId == Row.OrderId!.Value).OrderBy(fields.OrderLineId), cancellationToken);
    }
}

public interface IOrderListHandler : IListHandlerAsync<OrderRow>;

public sealed class OrderListHandler(IRequestContext context) : SearchListHandler<OrderRow>(context), IOrderListHandler
{
    protected override bool HasSearchText => true;

    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        if (OrderAccess.Sees(Permissions, Context.User, "T0") is var seen && seen != OrderAccess.Everything)
            query.Where(seen);
    }

    protected override IReadOnlyList<Together> AllTogether { get; } =
    [
        new("allLines", """SELECT "OrderId", "Lines" FROM "OrderSizes" """, "\"OrderId\"",
            new Dictionary<string, string> { [nameof(OrderRow.LineCount)] = "allLines.\"Lines\"" }, HasEveryRow: true),
    ];
}
