using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Inventory;

namespace Lozema.Admin.Sales;

public sealed class OrderPart
{
    public long OrderLineId { get; set; }
    public int Quantity { get; set; }
}

public class OrderStepRequest : ServiceRequest
{
    /// <summary>The same for every try to do this one thing, see <see cref="HandledRequests"/>.</summary>
    public Guid? RequestId { get; set; }
    public int OrderId { get; set; }
    /// <summary>Of the order as the person saw it. A step is only right from there.</summary>
    public int? Version { get; set; }
    /// <summary>To ship or cancel a part. When cancelling, null is everything that was not shipped.</summary>
    public List<OrderPart>? Lines { get; set; }
    /// <summary>Where the goods leave, or where returned goods come in.</summary>
    public int? WarehouseId { get; set; }
    public int? ShipmentId { get; set; }
    public int? ReturnId { get; set; }
    public string? Reason { get; set; }
}

/// <summary>A step of the money of an order. Each step reads the fields that it needs.</summary>
public sealed class OrderMoneyRequest : OrderStepRequest
{
    public decimal? Amount { get; set; }
    /// <summary>One of <see cref="Payment"/>: how the customer paid, or how the money went back.</summary>
    public string? Method { get; set; }
    public DateOnly? PaidOn { get; set; }
    /// <summary>The number of the transfer, or whatever finds it again.</summary>
    public string? Reference { get; set; }
    public int? PaymentId { get; set; }
    public int? RefundId { get; set; }
}

public sealed class OrderReservation
{
    public long OrderLineId { get; set; }
    public int WarehouseId { get; set; }
    public int Quantity { get; set; }
}

public sealed class OrderShipment
{
    public int ShipmentId { get; set; }
    public int WarehouseId { get; set; }
    public DateTime ShippedDate { get; set; }
    public string? ShippedBy { get; set; }
    public DateTime? DeliveredDate { get; set; }
    public string? DeliveredBy { get; set; }
    public IReadOnlyList<OrderPart> Lines { get; set; } = [];
}

public sealed class ReturnPart
{
    public long OrderLineId { get; set; }
    public int Quantity { get; set; }
    /// <summary>What can be sold again. Known after the inspection.</summary>
    public int? Sellable { get; set; }
    /// <summary>The rest. With the approval it goes into the quarantine of the warehouse that received the return.</summary>
    public int? Damaged => Quantity - Sellable;
}

public sealed class OrderReturn
{
    public int ReturnId { get; set; }
    public int WarehouseId { get; set; }
    public string Status { get; set; } = "";
    public string? Reason { get; set; }
    public DateTime InsertDate { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public DateTime? InspectedDate { get; set; }
    public DateTime? DecidedDate { get; set; }
    public string? DecidedBy { get; set; }
    public IReadOnlyList<ReturnPart> Lines { get; set; } = [];
}

/// <summary>An order with everything that happened to its goods.</summary>
public sealed class OrderStateResponse : ServiceResponse
{
    public required OrderRow Order { get; init; }
    public required IReadOnlyList<OrderReservation> Reservations { get; init; }
    public required IReadOnlyList<OrderShipment> Shipments { get; init; }
    public required IReadOnlyList<OrderReturn> Returns { get; init; }
    public required OrderMoneyState Money { get; init; }
    /// <summary>All of them, because an old shipment may name one that is closed.</summary>
    public required IReadOnlyList<OrderWarehouse> Warehouses { get; init; }
}

public sealed class OrderWarehouse
{
    public int WarehouseId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; }
}

/// <summary>
/// The way of an order and of its goods, as the owner decided on 2026-12-23. A draft does not touch the stock. Confirming reserves
/// everything or nothing. Shipping takes goods from the stock together with their reservation; delivery takes nothing more. Cancelling
/// gives back what was reserved. Returned goods can be sold again only after they were received, inspected and approved.
/// </summary>
/// <remarks>
/// Every step is one transaction. It locks the order first and then the quantities, always in the same order, and is carried out once
/// however often its request arrives.
/// </remarks>
public sealed class OrderFlow(StockLedger ledger, HandledRequests handled, AuditLog log, OrderMoney money, CustomerNotices customer, IPermissionService permissions, OrderAccess access, IOrderRetrieveHandler orders,
    IUserAccessor users, ITextLocalizer texts, TimeProvider clock)
{
    private sealed class Line
    {
        public long OrderLineId { get; set; }
        public int? ProductId { get; set; }
        public string Name { get; set; } = "";
        public int Quantity { get; set; }
        public int Shipped { get; set; }
        public int Cancelled { get; set; }
        /// <summary>Neither shipped nor cancelled.</summary>
        public int Open => Quantity - Shipped - Cancelled;
    }

    /// <summary>An order that is locked until the end of the transaction, and what the step has to write about it.</summary>
    private sealed class Step
    {
        public required IDbConnection Connection { get; init; }
        public required OrderStepRequest Request { get; init; }
        public required OrderRow Order { get; init; }
        public required List<Line> Lines { get; init; }
        public required List<OrderReservation> Reservations { get; init; }
        public string Status { get; set; } = "";
        public List<FieldChange> Changes { get; } = [];

        public int ReservedOf(Line line) => Reservations.Where(one => one.OrderLineId == line.OrderLineId).Sum(one => one.Quantity);
    }

    /// <summary>Reserves the whole order, or tells what is missing and reserves nothing.</summary>
    public Task<OrderStateResponse> ConfirmAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "Confirm", OrderPermissions.ChangeStatus, [OrderStatus.New], step =>
        {
            Reserve(step);
            step.Status = OrderStatus.Confirmed;
            Tell(step, CustomerNoticeKinds.Confirmed, step.Lines.Where(line => line.Open > 0).Select(line => (line, line.Open)));
        }, cancellationToken);

    /// <summary>For an order from before these rules that the stock did not cover.</summary>
    public Task<OrderStateResponse> ReserveMissingAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "ReserveMissing", OrderPermissions.ChangeStatus, [OrderStatus.Confirmed, OrderStatus.Packing], Reserve, cancellationToken);

    public Task<OrderStateResponse> StartPackingAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "StartPacking", OrderPermissions.ChangeStatus, [OrderStatus.Confirmed], step => step.Status = OrderStatus.Packing, cancellationToken);

    /// <summary>Undoes the last of the two steps above, as long as nothing has left the house.</summary>
    public Task<OrderStateResponse> StepBackAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "StepBack", OrderPermissions.ChangeStatus, [OrderStatus.Confirmed, OrderStatus.Packing], step =>
        {
            if (step.Lines.Any(line => line.Shipped > 0 || line.Cancelled > 0))
                throw Refuse("InvalidStep", "Status", SalesTexts.InvalidStep);
            if (step.Status == OrderStatus.Packing)
            {
                step.Status = OrderStatus.Confirmed;
                return;
            }
            if (OrderMoney.HasPayments(step.Connection, step.Order.OrderId!.Value))
                throw Refuse("HasPayments", "Status", MoneyTexts.HasPayments);
            LockStock(step);
            foreach (var line in step.Lines)
                Release(step, line, step.ReservedOf(line));
            step.Status = OrderStatus.New;
            CustomerNotices.TakeBack(step.Connection, CustomerNoticeKinds.Confirmed, step.Order.OrderId!.Value);
        }, cancellationToken);

    /// <summary>All or a part of what is reserved in one warehouse leaves it.</summary>
    public Task<OrderStateResponse> ShipAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "Ship", OrderPermissions.ChangeStatus, [OrderStatus.Packing], step =>
        {
            var warehouse = request.WarehouseId ?? throw Refuse("NoSuchWarehouse", "WarehouseId", InventoryTexts.NoSuchWarehouse);
            var parts = PartsOf(step);
            LockStock(step);
            foreach (var (line, quantity) in parts)
            {
                var held = step.Reservations.Where(one => one.OrderLineId == line.OrderLineId && one.WarehouseId == warehouse).Sum(one => one.Quantity);
                if (quantity > held)
                    throw Refuse("NotReserved", "Lines", SalesTexts.NotReserved, line.Name, held);
            }
            var shipment = step.Connection.Query<int>("""
                INSERT INTO "Shipments" ("OrderId", "WarehouseId", "ShippedDate", "ShippedUserId") VALUES (@id, @warehouse, @now, @user) RETURNING "ShipmentId"
                """, new { id = step.Order.OrderId, warehouse, now = clock.GetUtcNow(), user = UserId }).Single();
            foreach (var (line, quantity) in parts)
            {
                step.Connection.Execute("""INSERT INTO "ShipmentLines" ("ShipmentId", "OrderLineId", "Quantity") VALUES (@shipment, @line, @quantity)""", new { shipment, line = line.OrderLineId, quantity });
                TakeReservation(step, line, warehouse, quantity);
                line.Shipped += quantity;
                step.Connection.Execute("""UPDATE "OrderLines" SET "Shipped" = @shipped WHERE "OrderLineId" = @id""", new { shipped = line.Shipped, id = line.OrderLineId });
                Move(step, line, MovementKind.Shipment, warehouse, -quantity, -quantity, shipment);
            }
            step.Changes.Add(Goods(nameof(AuditFieldTexts.ShippedGoods), parts));
            Settle(step);
            Tell(step, step.Lines.Any(line => line.Open > 0) ? CustomerNoticeKinds.PartShipped : CustomerNoticeKinds.Shipped, parts);
        }, cancellationToken);

    /// <summary>The customer has the shipment. The goods left the stock when they were shipped, so nothing is taken again.</summary>
    public Task<OrderStateResponse> DeliverAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "Deliver", OrderPermissions.ChangeStatus, [OrderStatus.Packing, OrderStatus.Shipped], step =>
        {
            if (step.Connection.Execute("""
                UPDATE "Shipments" SET "DeliveredDate" = @now, "DeliveredUserId" = @user WHERE "ShipmentId" = @shipment AND "OrderId" = @id AND "DeliveredDate" IS NULL
                """, new { now = clock.GetUtcNow(), user = UserId, shipment = request.ShipmentId, id = step.Order.OrderId }) != 1)
                throw Refuse("InvalidStep", "ShipmentId", SalesTexts.InvalidStep);
            step.Changes.Add(new() { Field = nameof(AuditFieldTexts.DeliveredShipment), New = request.ShipmentId!.Value.ToString(CultureInfo.InvariantCulture) });
            Settle(step);
            Tell(step, CustomerNoticeKinds.Delivered, PartsIn(step, """SELECT "OrderLineId", "Quantity" FROM "ShipmentLines" WHERE "ShipmentId" = @id""", request.ShipmentId));
        }, cancellationToken);

    /// <summary>Everything that has not left, or a part of it.</summary>
    public Task<OrderStateResponse> CancelAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "Cancel", OrderPermissions.Cancel, [OrderStatus.New, OrderStatus.Confirmed, OrderStatus.Packing], step =>
        {
            var parts = request.Lines is null ? [.. step.Lines.Where(line => line.Open > 0).Select(line => (line, line.Open))] : PartsOf(step);
            LockStock(step);
            foreach (var (line, quantity) in parts)
            {
                if (quantity > line.Open)
                    throw Refuse("TooMany", "Lines", SalesTexts.NotOpen, line.Name, line.Open);
                // What was never reserved goes first, so that the rest of the line keeps its goods.
                Release(step, line, Math.Max(0, quantity - (line.Open - step.ReservedOf(line))));
                line.Cancelled += quantity;
                step.Connection.Execute("""UPDATE "OrderLines" SET "Cancelled" = @cancelled WHERE "OrderLineId" = @id""", new { cancelled = line.Cancelled, id = line.OrderLineId });
            }
            step.Changes.Add(Goods(nameof(AuditFieldTexts.CancelledGoods), parts));
            if (request.Reason is not null)
                step.Changes.Add(new() { Field = nameof(AuditFieldTexts.Reason), New = ledger.ReasonOf(request.Reason) });
            Settle(step);
            // Nobody told the customer about a draft.
            if (step.Order.Status != OrderStatus.New)
                Tell(step, step.Status == OrderStatus.Cancelled ? CustomerNoticeKinds.Cancelled : CustomerNoticeKinds.PartCancelled, parts);
        }, cancellationToken);

    /// <summary>The customer sends goods back. Nothing has arrived yet.</summary>
    public Task<OrderStateResponse> ExpectReturnAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "ExpectReturn", OrderPermissions.Returns, [OrderStatus.Packing, OrderStatus.Shipped, OrderStatus.Done], step =>
        {
            var warehouse = request.WarehouseId ?? StockLedger.DefaultWarehouse(step.Connection);
            ledger.Open(step.Connection, warehouse, []);
            var parts = PartsOf(step);
            var before = step.Connection.Query<OrderPart>("""
                SELECT l."OrderLineId", sum(l."Quantity")::int AS "Quantity" FROM "ReturnLines" l JOIN "Returns" r USING ("ReturnId")
                WHERE r."OrderId" = @id AND r."Status" <> 'refused' GROUP BY 1
                """, new { id = step.Order.OrderId }).ToDictionary(one => one.OrderLineId, one => one.Quantity);
            foreach (var (line, quantity) in parts)
                if (quantity > line.Shipped - before.GetValueOrDefault(line.OrderLineId))
                    throw Refuse("TooMany", "Lines", SalesTexts.NotReturnable, line.Name, line.Shipped - before.GetValueOrDefault(line.OrderLineId));
            var id = step.Connection.Query<int>("""
                INSERT INTO "Returns" ("OrderId", "WarehouseId", "Reason", "InsertDate", "InsertUserId") VALUES (@order, @warehouse, @reason, @now, @user) RETURNING "ReturnId"
                """, new { order = step.Order.OrderId, warehouse, reason = ledger.ReasonOf(request.Reason), now = clock.GetUtcNow(), user = UserId }).Single();
            foreach (var (line, quantity) in parts)
                step.Connection.Execute("""INSERT INTO "ReturnLines" ("ReturnId", "OrderLineId", "Quantity") VALUES (@id, @line, @quantity)""", new { id, line = line.OrderLineId, quantity });
            step.Changes.Add(Goods(nameof(AuditFieldTexts.ReturnedGoods), parts));
            Tell(step, CustomerNoticeKinds.ReturnRequested, parts);
        }, cancellationToken);

    /// <summary>The goods are in the house. They cannot be sold yet.</summary>
    public Task<OrderStateResponse> ReceiveReturnAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        ReturnStepAsync(uow, request, "ReceiveReturn", OrderPermissions.Returns, [ReturnStatus.Expected], ReturnStatus.Received, "Received", (_, _) => { }, cancellationToken);

    /// <summary>Lines says for every part how many of it can be sold again; the rest is damaged.</summary>
    public Task<OrderStateResponse> InspectReturnAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        ReturnStepAsync(uow, request, "InspectReturn", OrderPermissions.Returns, [ReturnStatus.Received], ReturnStatus.Inspected, "Inspected", (step, parts) =>
        {
            var found = (request.Lines ?? []).GroupBy(one => one.OrderLineId).ToDictionary(group => group.Key, group => group.ToList());
            if (found.Count != parts.Count || parts.Any(part => !found.TryGetValue(part.OrderLineId, out var one) || one.Count != 1 || one[0].Quantity < 0 || one[0].Quantity > part.Quantity))
                throw Refuse("InvalidInspection", "Lines", SalesTexts.InvalidInspection);
            foreach (var part in parts)
                step.Connection.Execute("""UPDATE "ReturnLines" SET "Sellable" = @sellable WHERE "ReturnId" = @id AND "OrderLineId" = @line""",
                    new { sellable = found[part.OrderLineId][0].Quantity, id = request.ReturnId, line = part.OrderLineId });
        }, cancellationToken);

    /// <summary>Only now the goods that passed the inspection are in the stock again.</summary>
    public Task<OrderStateResponse> ApproveReturnAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        ReturnStepAsync(uow, request, "ApproveReturn", OrderPermissions.ApproveReturns, [ReturnStatus.Inspected], ReturnStatus.Approved, "Decided", (step, parts) =>
        {
            var warehouse = step.Connection.Query<int>("""SELECT "WarehouseId" FROM "Returns" WHERE "ReturnId" = @id""", new { id = request.ReturnId }).Single();
            foreach (var part in parts)
                step.Connection.Execute("""UPDATE "ReturnLines" SET "Refunded" = @counts WHERE "ReturnId" = @id AND "OrderLineId" = @line""",
                    new { counts = OrderMoney.CountsFor(step.Connection, part), id = request.ReturnId, line = part.OrderLineId });
            // Damaged goods of a product that is gone have no place to be counted in.
            var back = parts.Select(part => (Line: step.Lines.Single(line => line.OrderLineId == part.OrderLineId), Sellable: part.Sellable!.Value, Damaged: part.Damaged!.Value))
                .Where(one => one.Sellable > 0 || one.Line.ProductId is not null).ToList();
            if (back.Any(one => one.Line.ProductId is null))
                throw Refuse("ProductDeleted", "Lines", InventoryTexts.ProductDeleted);
            if (back.Count == 0)
                return;
            var products = back.Select(one => one.Line.ProductId!.Value).ToList();
            ledger.Open(step.Connection, warehouse, products);
            StockLedger.Lock(step.Connection, products);
            foreach (var (line, sellable, damaged) in back)
            {
                if (sellable > 0)
                    Move(step, line, MovementKind.Return, warehouse, sellable, 0, null, request.ReturnId);
                if (damaged > 0)
                    Move(step, line, MovementKind.Quarantine, warehouse, 0, 0, null, request.ReturnId, damaged);
            }
        }, cancellationToken);

    /// <summary>The goods do not come back into the stock: they never arrived, or are not taken.</summary>
    public Task<OrderStateResponse> RefuseReturnAsync(IUnitOfWork uow, OrderStepRequest request, CancellationToken cancellationToken) =>
        ReturnStepAsync(uow, request, "RefuseReturn", OrderPermissions.ApproveReturns, [ReturnStatus.Expected, ReturnStatus.Received, ReturnStatus.Inspected], ReturnStatus.Refused, "Decided", (_, _) => { }, cancellationToken);

    private static readonly string[] Agreed = [OrderStatus.Confirmed, OrderStatus.Packing, OrderStatus.Shipped, OrderStatus.Done];

    /// <summary>The customer paid something.</summary>
    public Task<OrderStateResponse> PayAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "Pay", OrderPermissions.Payments, Agreed, step => money.Pay(step.Connection, request, step.Changes), cancellationToken);

    public Task<OrderStateResponse> VoidPaymentAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "VoidPayment", OrderPermissions.Payments, [.. Agreed, OrderStatus.Cancelled],
            step => money.VoidPayment(step.Connection, request, ledger.ReasonOf(request.Reason), step.Changes), cancellationToken);

    public Task<OrderStateResponse> RequestRefundAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "RequestRefund", OrderPermissions.Payments, [.. Agreed, OrderStatus.Cancelled],
            step => money.RequestRefund(step.Connection, request, ledger.ReasonOf(request.Reason), step.Changes), cancellationToken);

    public Task<OrderStateResponse> ApproveRefundAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "ApproveRefund", OrderPermissions.ApproveRefunds, [.. Agreed, OrderStatus.Cancelled],
            step => customer.Tell(step.Connection, CustomerNoticeKinds.RefundApproved, request.OrderId, amount: money.Approve(step.Connection, request, step.Changes)), cancellationToken);

    public Task<OrderStateResponse> RefuseRefundAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "RefuseRefund", OrderPermissions.ApproveRefunds, [.. Agreed, OrderStatus.Cancelled],
            step => money.RefuseRefund(step.Connection, request, ledger.ReasonOf(request.Reason), step.Changes), cancellationToken);

    /// <summary>Writes down that the money went back. This application moves none.</summary>
    public Task<OrderStateResponse> CompleteRefundAsync(IUnitOfWork uow, OrderMoneyRequest request, CancellationToken cancellationToken) =>
        RunAsync(uow, request, "CompleteRefund", OrderPermissions.CompleteRefunds, [.. Agreed, OrderStatus.Cancelled],
            step => customer.Tell(step.Connection, CustomerNoticeKinds.RefundCompleted, request.OrderId, amount: money.Complete(step.Connection, request, step.Changes)), cancellationToken);

    /// <summary>What the customer would get back. For a return by its number, or for the goods in Lines; without both it is everything that has not left.</summary>
    public MoneyBack Preview(IDbConnection connection, OrderStepRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        access.Require(connection, request.OrderId);
        var by = new { id = request.OrderId, back = request.ReturnId };
        var more = request.ReturnId is not null
            ? connection.Query<ReturnPart>("""
                SELECT l."OrderLineId", l."Quantity", l."Sellable" FROM "ReturnLines" l JOIN "Returns" r USING ("ReturnId") WHERE r."ReturnId" = @back AND r."OrderId" = @id AND r."Status" NOT IN ('approved', 'refused')
                """, by).ToDictionary(part => part.OrderLineId, part => OrderMoney.CountsFor(connection, part))
            : request.Lines is { } lines ? lines.GroupBy(line => line.OrderLineId).ToDictionary(group => group.Key, group => Math.Clamp(group.First().Quantity, 0, StockLedger.Most))
            : connection.Query<OrderPart>("""SELECT "OrderLineId", "Quantity" - "Shipped" - "Cancelled" AS "Quantity" FROM "OrderLines" WHERE "OrderId" = @id""", by).ToDictionary(part => part.OrderLineId, part => part.Quantity);
        return OrderMoney.Preview(connection, request.OrderId, more);
    }

    public async Task<OrderStateResponse> ReadAsync(IDbConnection connection, int orderId, CancellationToken cancellationToken)
    {
        var order = (await orders.RetrieveAsync(connection, new RetrieveRequest { EntityId = orderId }, cancellationToken)).Entity;
        var by = new { id = orderId };
        var shipped = connection.Query<ShipmentPart>("""SELECT l.* FROM "ShipmentLines" l JOIN "Shipments" s USING ("ShipmentId") WHERE s."OrderId" = @id ORDER BY l."OrderLineId" """, by).ToLookup(one => one.ShipmentId);
        var returned = connection.Query<ReturnedPart>("""SELECT l.* FROM "ReturnLines" l JOIN "Returns" r USING ("ReturnId") WHERE r."OrderId" = @id ORDER BY l."OrderLineId" """, by).ToLookup(one => one.ReturnId);
        var shipments = connection.Query<OrderShipment>("""
            SELECT s."ShipmentId", s."WarehouseId", s."ShippedDate" AT TIME ZONE 'UTC' AS "ShippedDate", a."DisplayName" AS "ShippedBy",
                s."DeliveredDate" AT TIME ZONE 'UTC' AS "DeliveredDate", b."DisplayName" AS "DeliveredBy"
            FROM "Shipments" s LEFT JOIN "Users" a ON a."UserId" = s."ShippedUserId" LEFT JOIN "Users" b ON b."UserId" = s."DeliveredUserId"
            WHERE s."OrderId" = @id ORDER BY s."ShipmentId"
            """, by).ToList();
        var returns = connection.Query<OrderReturn>("""
            SELECT r."ReturnId", r."WarehouseId", r."Status", r."Reason", r."InsertDate" AT TIME ZONE 'UTC' AS "InsertDate", r."ReceivedDate" AT TIME ZONE 'UTC' AS "ReceivedDate",
                r."InspectedDate" AT TIME ZONE 'UTC' AS "InspectedDate", r."DecidedDate" AT TIME ZONE 'UTC' AS "DecidedDate", u."DisplayName" AS "DecidedBy"
            FROM "Returns" r LEFT JOIN "Users" u ON u."UserId" = r."DecidedUserId" WHERE r."OrderId" = @id ORDER BY r."ReturnId"
            """, by).ToList();
        foreach (var one in shipments)
        {
            one.Lines = [.. shipped[one.ShipmentId].Select(part => new OrderPart { OrderLineId = part.OrderLineId, Quantity = part.Quantity })];
            one.ShippedDate = Utc(one.ShippedDate);
            one.DeliveredDate = one.DeliveredDate is DateTime delivered ? Utc(delivered) : null;
        }
        foreach (var one in returns)
        {
            one.Lines = [.. returned[one.ReturnId].Select(part => new ReturnPart { OrderLineId = part.OrderLineId, Quantity = part.Quantity, Sellable = part.Sellable })];
            one.InsertDate = Utc(one.InsertDate);
            (one.ReceivedDate, one.InspectedDate, one.DecidedDate) = (UtcOrNull(one.ReceivedDate), UtcOrNull(one.InspectedDate), UtcOrNull(one.DecidedDate));
        }
        return new()
        {
            Order = order!,
            Reservations = ReservationsOf(connection, orderId),
            Shipments = shipments,
            Returns = returns,
            Money = money.Read(connection, orderId),
            Warehouses = [.. connection.Query<OrderWarehouse>("""SELECT "WarehouseId", "ArabicName", "EnglishName", "IsDefault", "IsActive" = 1 AS "IsActive" FROM "Warehouses" ORDER BY "IsDefault" DESC, "Code" """)],
        };

        static DateTime Utc(DateTime time) => DateTime.SpecifyKind(time, DateTimeKind.Utc);
        static DateTime? UtcOrNull(DateTime? time) => time is DateTime known ? Utc(known) : null;
    }

    private sealed class ShipmentPart
    {
        public int ShipmentId { get; set; }
        public long OrderLineId { get; set; }
        public int Quantity { get; set; }
    }

    private sealed class ReturnedPart
    {
        public int ReturnId { get; set; }
        public long OrderLineId { get; set; }
        public int Quantity { get; set; }
        public int? Sellable { get; set; }
    }

    private int UserId => int.Parse(users.User!.GetIdentifier()!, CultureInfo.InvariantCulture);

    private async Task<OrderStateResponse> RunAsync(IUnitOfWork uow, OrderStepRequest request, string action, string right, string[] from, Action<Step> act, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        permissions.ValidatePermission(right, texts);
        var connection = uow.Connection;
        if (handled.IsNew(connection, request.RequestId, $"Order.{action}", request))
        {
            access.Require(connection, request.OrderId);
            var order = (OrderRow?)AuditLog.Read(connection, new OrderRow(), request.OrderId) ?? throw DataValidation.EntityNotFoundError(new OrderRow(), request.OrderId, texts);
            var version = connection.Query<int>("""SELECT "Version" FROM "Orders" WHERE "OrderId" = @id""", new { id = request.OrderId }).Single();
            if (request.Version != version)
                throw DataValidation.ConcurrencyConflictError(texts);
            if (!from.Contains(order.Status))
                throw Refuse("InvalidStep", "Status", SalesTexts.InvalidStep);
            var step = new Step
            {
                Connection = connection,
                Request = request,
                Order = order,
                Status = order.Status ?? "",
                Reservations = ReservationsOf(connection, request.OrderId),
                Lines = [.. connection.Query<Line>($"""
                    SELECT l."OrderLineId", l."ProductId", l."Quantity", l."Shipped", l."Cancelled",
                        COALESCE({(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? """p."EnglishName", """ : "")}p."ArabicName", '') AS "Name"
                    FROM "OrderLines" l LEFT JOIN "Products" p USING ("ProductId") WHERE l."OrderId" = @id ORDER BY l."OrderLineId"
                    """, new { id = request.OrderId })],
            };
            act(step);
            // A draft has no amount that was agreed. What was cancelled in it is settled when it is confirmed.
            if (step.Status != OrderStatus.New)
                money.Settle(connection, request.OrderId, action == "ApproveReturn" ? request.ReturnId : null, request.Reason.TrimToNull(), step.Changes);
            // Also when the status stays: the version tells everybody else that something happened to the goods.
            connection.Execute("""UPDATE "Orders" SET "Status" = @status, "UpdateDate" = @now, "UpdateUserId" = @user WHERE "OrderId" = @id""",
                new { status = step.Status, now = clock.GetUtcNow(), user = UserId, id = request.OrderId });
            if (step.Status != order.Status)
                step.Changes.Insert(0, new() { Field = nameof(OrderRow.Status), Old = order.Status, New = step.Status });
            log.Write(connection, AuditActions.Update, order, step.Changes);
        }
        return await ReadAsync(connection, request.OrderId, cancellationToken);
    }

    private Task<OrderStateResponse> ReturnStepAsync(IUnitOfWork uow, OrderStepRequest request, string action, string right, string[] from, string to, string moment,
        Action<Step, List<ReturnPart>> act, CancellationToken cancellationToken) =>
        RunAsync(uow, request, action, right, [OrderStatus.Packing, OrderStatus.Shipped, OrderStatus.Done], step =>
        {
            // The order is locked, so nobody else changes its returns.
            var by = new { id = request.ReturnId, order = step.Order.OrderId };
            var status = step.Connection.Query<string>("""SELECT "Status" FROM "Returns" WHERE "ReturnId" = @id AND "OrderId" = @order""", by).FirstOrDefault();
            if (!from.Contains(status))
                throw Refuse("InvalidStep", "ReturnId", SalesTexts.InvalidReturnStep);
            act(step, [.. step.Connection.Query<ReturnPart>("""SELECT "OrderLineId", "Quantity", "Sellable" FROM "ReturnLines" WHERE "ReturnId" = @id ORDER BY "OrderLineId" """, by)]);
            step.Connection.Execute($"""UPDATE "Returns" SET "Status" = @to, "{moment}Date" = @now, "{moment}UserId" = @user WHERE "ReturnId" = @id""",
                new { to, now = clock.GetUtcNow(), user = UserId, id = request.ReturnId });
            if (to is ReturnStatus.Approved or ReturnStatus.Refused)
                Tell(step, to == ReturnStatus.Approved ? CustomerNoticeKinds.ReturnApproved : CustomerNoticeKinds.ReturnRefused,
                    PartsIn(step, """SELECT "OrderLineId", "Quantity" FROM "ReturnLines" WHERE "ReturnId" = @id""", request.ReturnId));
            step.Changes.Add(new() { Field = nameof(AuditFieldTexts.ReturnStatus), Old = status, New = to, OldText = NameOf(status!), NewText = NameOf(to) });
        }, cancellationToken);

    private string NameOf(string status) => EnumNames.Of(typeof(ReturnStatus), texts)[status];

    private static List<OrderReservation> ReservationsOf(IDbConnection connection, int orderId) => [.. connection.Query<OrderReservation>("""
        SELECT r."OrderLineId", r."WarehouseId", r."Quantity" FROM "Reservations" r JOIN "OrderLines" l USING ("OrderLineId") WHERE l."OrderId" = @orderId ORDER BY 1, 2
        """, new { orderId })];

    /// <summary>The lines that the request names, each once and with a sensible quantity.</summary>
    private List<(Line Line, int Quantity)> PartsOf(Step step)
    {
        var parts = step.Request.Lines ?? [];
        if (parts.Count == 0 || parts.DistinctBy(part => part.OrderLineId).Count() != parts.Count)
            throw Refuse("InvalidLines", "Lines", SalesTexts.ChooseGoods);
        return [.. parts.OrderBy(part => part.OrderLineId).Select(part =>
            (step.Lines.Find(line => line.OrderLineId == part.OrderLineId) ?? throw Refuse("InvalidLines", "Lines", SalesTexts.ChooseGoods), ledger.QuantityOf(part.Quantity)))];
    }

    private static List<StockLevel> LockStock(Step step) => StockLedger.Lock(step.Connection, step.Lines.Where(line => line.Open > 0 && line.ProductId is not null).Select(line => line.ProductId!.Value));

    /// <summary>
    /// From one warehouse when one has everything, so that the customer gets one parcel: the default one first. Otherwise each product
    /// from the default warehouse and then from those that have most of it.
    /// </summary>
    private void Reserve(Step step)
    {
        var levels = LockStock(step);
        var wanted = step.Lines.Select(line => (Line: line, Missing: line.Open - step.ReservedOf(line))).Where(one => one.Missing > 0).ToList();
        var perProduct = wanted.GroupBy(one => one.Line.ProductId ?? throw Refuse("ProductDeleted", "Lines", InventoryTexts.ProductDeleted))
            .Select(group => (Id: group.Key, group.First().Line.Name, Missing: group.Sum(one => one.Missing), Available: levels.Where(level => level.ProductId == group.Key).Sum(level => level.Available))).ToList();
        if (perProduct.Where(one => one.Available < one.Missing).ToList() is { Count: > 0 } lacking)
            throw new ValidationError("NotEnoughStock", "Lines", string.Join(' ', lacking.Select(one => ledger.NotEnough(one.Name, one.Available, one.Missing).Message)));

        var whole = levels.GroupBy(level => level.WarehouseId).Where(group => perProduct.All(one => group.Any(level => level.ProductId == one.Id && level.Available >= one.Missing)))
            .OrderByDescending(group => group.First().IsDefault).ThenBy(group => group.Key).FirstOrDefault()?.Key;
        foreach (var (line, missing) in wanted)
        {
            var left = missing;
            foreach (var level in levels.Where(level => level.ProductId == line.ProductId && (whole is null || level.WarehouseId == whole))
                .OrderByDescending(level => level.IsDefault).ThenByDescending(level => level.Available).ThenBy(level => level.WarehouseId).ToList())
            {
                var part = Math.Min(left, level.Available);
                if (part <= 0)
                    continue;
                step.Connection.Execute("""
                    INSERT INTO "Reservations" AS r ("OrderLineId", "WarehouseId", "Quantity") VALUES (@line, @warehouse, @part)
                    ON CONFLICT ("OrderLineId", "WarehouseId") DO UPDATE SET "Quantity" = r."Quantity" + EXCLUDED."Quantity"
                    """, new { line = line.OrderLineId, warehouse = level.WarehouseId, part });
                Move(step, line, MovementKind.Reserve, level.WarehouseId, 0, part);
                level.Reserved += part;
                left -= part;
            }
        }
    }

    private void Release(Step step, Line line, int quantity)
    {
        foreach (var held in step.Reservations.Where(one => one.OrderLineId == line.OrderLineId).ToList())
        {
            var part = Math.Min(quantity, held.Quantity);
            if (part <= 0)
                return;
            TakeReservation(step, line, held.WarehouseId, part);
            Move(step, line, MovementKind.Release, held.WarehouseId, 0, -part);
            quantity -= part;
        }
    }

    private static void TakeReservation(Step step, Line line, int warehouse, int quantity)
    {
        var held = step.Reservations.Single(one => one.OrderLineId == line.OrderLineId && one.WarehouseId == warehouse);
        held.Quantity -= quantity;
        var by = new { line = line.OrderLineId, warehouse, quantity = held.Quantity };
        step.Connection.Execute(held.Quantity == 0
            ? """DELETE FROM "Reservations" WHERE "OrderLineId" = @line AND "WarehouseId" = @warehouse"""
            : """UPDATE "Reservations" SET "Quantity" = @quantity WHERE "OrderLineId" = @line AND "WarehouseId" = @warehouse""", by);
        if (held.Quantity == 0)
            step.Reservations.Remove(held);
    }

    private void Move(Step step, Line line, string kind, int warehouse, int onHand, int reserved, int? shipment = null, int? returned = null, int quarantine = 0) =>
        ledger.Move(step.Connection, new(kind, line.ProductId!.Value, warehouse, onHand, reserved)
        {
            OrderId = step.Order.OrderId,
            OrderLineId = line.OrderLineId,
            ShipmentId = shipment,
            ReturnId = returned,
            Quarantine = quarantine,
            RequestId = step.Request.RequestId,
        });

    /// <summary>What the order is now that some of its goods have moved. While a part is open it stays where it is.</summary>
    private static void Settle(Step step)
    {
        if (step.Lines.Any(line => line.Open > 0))
            return;
        if (step.Lines.All(line => line.Shipped == 0))
            step.Status = OrderStatus.Cancelled;
        else
            step.Status = step.Connection.Query<int>("""SELECT 1 FROM "Shipments" WHERE "OrderId" = @id AND "DeliveredDate" IS NULL LIMIT 1""", new { id = step.Order.OrderId }).Any()
                ? OrderStatus.Shipped : OrderStatus.Done;
    }

    private void Tell(Step step, CustomerNoticeKind kind, IEnumerable<(Line Line, int Quantity)> parts) =>
        customer.Tell(step.Connection, kind, step.Order.OrderId!.Value, [.. parts.Select(part => new OrderPart { OrderLineId = part.Line.OrderLineId, Quantity = part.Quantity })]);

    private static IEnumerable<(Line Line, int Quantity)> PartsIn(Step step, string query, int? id) =>
        step.Connection.Query<OrderPart>(query, new { id }).Select(part => (step.Lines.Single(line => line.OrderLineId == part.OrderLineId), part.Quantity)).OrderBy(part => part.Item1.OrderLineId);

    private static FieldChange Goods(string field, IEnumerable<(Line Line, int Quantity)> parts) =>
        new() { Field = field, New = string.Join(" | ", parts.Select(part => $"{part.Line.Name} × {part.Quantity}")) };

    private ValidationError Refuse(string code, string field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
