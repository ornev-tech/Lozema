using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Inventory;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Sales;

/// <summary>What the customer gets back for goods: their price, less their share of the discount, with their tax, and maybe the shipping.</summary>
public sealed class MoneyBack : ServiceResponse
{
    /// <summary>Before discount and tax.</summary>
    public decimal Net { get; init; }
    public decimal Discount { get; init; }
    public decimal Tax { get; init; }
    public decimal Shipping { get; init; }
    public decimal Amount => Net - Discount + Tax + Shipping;
    /// <summary>The part of it that the customer has paid already, so a refund is asked for. The rest only lowers what is still to be paid.</summary>
    public decimal Refund { get; init; }
}

/// <summary>One line of the financial history of an order.</summary>
public sealed class MoneyEntry
{
    /// <summary>One of <see cref="MoneyKind"/>.</summary>
    public string Kind { get; set; } = "";
    /// <summary>The number of the adjustment, of the payment or of the refund, as the kind says.</summary>
    public int Id { get; set; }
    public DateTime Time { get; set; }
    /// <summary>Null for what the update of the database wrote.</summary>
    public string? Person { get; set; }
    /// <summary>With its sign: what the customer paid is above zero, and what lowers the order or goes back is below.</summary>
    public decimal Amount { get; set; }
    public string? Reason { get; set; }
    public int? ReturnId { get; set; }
    public string? Method { get; set; }
    public string? Reference { get; set; }
}

public sealed class OrderPayment
{
    public int PaymentId { get; set; }
    public string Method { get; set; } = "";
    public decimal Amount { get; set; }
    public DateTime PaidOn { get; set; }
    public string? Reference { get; set; }
    public bool IsVoided { get; set; }
}

public sealed class OrderRefund
{
    public int RefundId { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = "";
    public string? Reason { get; set; }
    public DateTime RequestedDate { get; set; }
    public string? RequestedBy { get; set; }
    public DateTime? DecidedDate { get; set; }
    public string? DecidedBy { get; set; }
    public string? DecisionReason { get; set; }
    public DateTime? CompletedDate { get; set; }
    public string? CompletedBy { get; set; }
    public string? Method { get; set; }
    public DateTime? PaidOn { get; set; }
    public string? Reference { get; set; }
    /// <summary>False when another person has to decide, because this one asked for it.</summary>
    public bool MayDecide { get; set; }
}

/// <summary>The money of an order. Everything is added up here, so a page only shows it.</summary>
public sealed class OrderMoneyState
{
    /// <summary>What was agreed. It never changes once the order is confirmed.</summary>
    public decimal Original { get; init; }
    /// <summary>Of the whole order, before tax.</summary>
    public decimal Discount { get; init; }
    /// <summary>Tax included.</summary>
    public decimal Shipping { get; init; }
    /// <summary>What cancelled goods lowered the total by, without shipping.</summary>
    public decimal Cancelled { get; init; }
    public decimal Returned { get; init; }
    public decimal ShippingBack { get; init; }
    public decimal Adjusted => Original - Cancelled - Returned - ShippingBack;
    public decimal Paid { get; init; }
    /// <summary>What has gone back to the customer.</summary>
    public decimal Refunded { get; init; }
    /// <summary>In refunds that wait for a decision.</summary>
    public decimal Requested { get; init; }
    /// <summary>In refunds that were approved and not paid out yet.</summary>
    public decimal Approved { get; init; }
    /// <summary>What the customer still has to pay.</summary>
    public decimal Outstanding => Math.Max(0, Math.Max(0, Adjusted) - Paid + Refunded + Requested + Approved);
    /// <summary>What the customer paid too much and no refund covers, for example because one was refused.</summary>
    public decimal Unclaimed => Math.Max(0, Paid - Refunded - Requested - Approved - Math.Max(0, Adjusted));
    /// <summary>The newest first.</summary>
    public required IReadOnlyList<MoneyEntry> History { get; init; }
    public required IReadOnlyList<OrderPayment> Payments { get; init; }
    public required IReadOnlyList<OrderRefund> Refunds { get; init; }
}

/// <summary>
/// The money of an order, as the owner decided on 2026-12-23. The amount that was agreed stays for good. What is cancelled or taken back
/// is written beside it, in proportion to its goods, and a customer who paid too much for what is left gets a request for a refund. It
/// needs the approval of a person with that right. No money moves here: whoever paid it out writes down that it happened.
/// </summary>
/// <remarks>Whoever calls this has locked the order. The database checks the sums once more, see M202612240710_OrderMoney and M202612240760_OrderMoneyGuards.</remarks>
public sealed class OrderMoney(IUserAccessor users, NoticeStore notices, ITextLocalizer texts, TimeProvider clock)
{
    private sealed class Line
    {
        public long OrderLineId { get; set; }
        public int Quantity { get; set; }
        public int Shipped { get; set; }
        public decimal Net { get; set; }
        public decimal Discount { get; set; }
        public decimal Tax { get; set; }
        /// <summary>Cancelled, or returned and approved.</summary>
        public int Gone { get; set; }
        /// <summary>The part of <see cref="Gone"/> that has its adjustment.</summary>
        public int Settled { get; set; }
    }

    private sealed class Sums
    {
        public decimal Original { get; set; }
        public decimal Discount { get; set; }
        public decimal Shipping { get; set; }
        public decimal Cancelled { get; set; }
        public decimal Returned { get; set; }
        public decimal ShippingBack { get; set; }
        public decimal Paid { get; set; }
        public decimal Refunded { get; set; }
        public decimal Requested { get; set; }
        public decimal Approved { get; set; }

        public decimal Adjusted => Original - Cancelled - Returned - ShippingBack;
        /// <summary>What the customer has paid and does not owe, less what is on its way back.</summary>
        public decimal Free => FreeAt(Adjusted);
        /// <summary>An order is never worth less than nothing, so nobody is owed more than was paid.</summary>
        public decimal FreeAt(decimal adjusted) => Paid - Refunded - Requested - Approved - Math.Max(0, adjusted);
    }

    private sealed class Policy
    {
        public string ShippingRefund { get; set; } = "";
        public bool RefundsDamaged { get; set; }
        public bool RefundNeedsSecond { get; set; }
    }

    /// <summary>How many of a returned part count for the customer, by the policy of now.</summary>
    public static int CountsFor(IDbConnection connection, ReturnPart part)
    {
        ArgumentNullException.ThrowIfNull(part);
        return PolicyOf(connection).RefundsDamaged ? part.Quantity : part.Sellable ?? part.Quantity;
    }

    /// <summary>What it would come to if this many more of each line were gone.</summary>
    public static MoneyBack Preview(IDbConnection connection, int orderId, IReadOnlyDictionary<long, int> more)
    {
        ArgumentNullException.ThrowIfNull(more);
        var lines = LinesOf(connection, orderId);
        foreach (var line in lines)
            line.Gone = Math.Min(line.Quantity, line.Gone + more.GetValueOrDefault(line.OrderLineId));
        var sums = SumsOf(connection, orderId);
        var back = Calculate(lines, sums, PolicyOf(connection));
        return new() { Net = back.Net, Discount = back.Discount, Tax = back.Tax, Shipping = back.Shipping, Refund = Math.Clamp(sums.FreeAt(sums.Adjusted - back.Amount), 0, back.Amount) };
    }

    /// <summary>What the customer pays for what is left of the order, also while a step still has to write its adjustment.</summary>
    public static decimal TotalNow(IDbConnection connection, int orderId)
    {
        var sums = SumsOf(connection, orderId);
        return sums.Adjusted - Calculate(LinesOf(connection, orderId), sums, PolicyOf(connection)).Amount;
    }

    /// <summary>
    /// Writes the adjustment for goods that are gone since the last time, and asks for a refund when the customer has now paid too much.
    /// Returns by how much the total went down, or null when nothing is new. What changed is added for the log.
    /// </summary>
    public decimal? Settle(IDbConnection connection, int orderId, int? returnId, string? reason, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(changes);
        var lines = LinesOf(connection, orderId);
        var fresh = lines.Where(line => line.Gone > line.Settled).ToList();
        if (fresh.Count == 0)
            return null;
        var before = SumsOf(connection, orderId);
        var back = Calculate(lines, before, PolicyOf(connection));
        var now = clock.GetUtcNow();
        var id = connection.Query<int>("""
            INSERT INTO "OrderAdjustments" ("OrderId", "Kind", "ReturnId", "Net", "Discount", "Tax", "Shipping", "Amount", "Reason", "Time", "UserId")
            VALUES (@orderId, @kind, @returnId, @Net, @Discount, @Tax, @Shipping, @Amount, @reason, @now, @UserId) RETURNING "AdjustmentId"
            """, new { orderId, kind = returnId is null ? MoneyKind.Cancel : MoneyKind.Return, returnId, back.Net, back.Discount, back.Tax, back.Shipping, back.Amount, reason, now, UserId }).Single();
        foreach (var line in fresh)
            connection.Execute("""INSERT INTO "OrderAdjustmentLines" ("AdjustmentId", "OrderLineId", "Quantity") VALUES (@id, @line, @quantity)""",
                new { id, line = line.OrderLineId, quantity = line.Gone - line.Settled });
        var after = SumsOf(connection, orderId);
        changes.Add(Number(nameof(AuditFieldTexts.AdjustedTotal), before.Adjusted, after.Adjusted));
        // What was free before, because a refund was refused, is not asked for again by itself.
        var refund = Math.Min(back.Amount, after.Free);
        if (refund > 0)
            Request(connection, orderId, refund, id, reason, changes);
        return back.Amount;
    }

    /// <summary>The customer paid. Never more than is still to be paid.</summary>
    public void Pay(IDbConnection connection, OrderMoneyRequest request, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(changes);
        var amount = AmountOf(request.Amount);
        var open = Math.Max(0, -SumsOf(connection, request.OrderId).Free);
        if (amount > open)
            throw Refuse("TooMuch", "Amount", MoneyTexts.MoreThanOpen, Shown(open));
        connection.Execute("""
            INSERT INTO "OrderPayments" ("OrderId", "Method", "Amount", "PaidOn", "Reference", "InsertDate", "InsertUserId") VALUES (@OrderId, @method, @amount, @day::date, @reference, @now, @UserId)
            """, new { request.OrderId, method = MethodOf(request), amount, day = DayOf(request), reference = ReferenceOf(request, isNeeded: false), now = clock.GetUtcNow(), UserId });
        changes.Add(Number(nameof(AuditFieldTexts.PaymentReceived), null, amount));
    }

    /// <summary>A payment that was written down by mistake. Both lines stay in the history.</summary>
    public void VoidPayment(IDbConnection connection, OrderMoneyRequest request, string reason, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(changes);
        var amount = connection.Query<decimal?>("""
            SELECT p."Amount" FROM "OrderPayments" p WHERE p."PaymentId" = @PaymentId AND p."OrderId" = @OrderId AND p."VoidsPaymentId" IS NULL
                AND NOT EXISTS (SELECT 1 FROM "OrderPayments" v WHERE v."VoidsPaymentId" = p."PaymentId")
            """, new { request.PaymentId, request.OrderId }).FirstOrDefault() ?? throw Refuse("InvalidStep", "PaymentId", MoneyTexts.NoSuchPayment);
        var sums = SumsOf(connection, request.OrderId);
        if (sums.Refunded + sums.Requested + sums.Approved > Math.Max(0, sums.Free + sums.Refunded + sums.Requested + sums.Approved - amount))
            throw Refuse("PaymentRefunded", "PaymentId", MoneyTexts.PaymentRefunded);
        connection.Execute("""
            INSERT INTO "OrderPayments" ("OrderId", "Method", "Amount", "PaidOn", "Reference", "VoidsPaymentId", "Reason", "InsertDate", "InsertUserId")
            SELECT "OrderId", "Method", -"Amount", "PaidOn", "Reference", "PaymentId", @reason, @now, @UserId FROM "OrderPayments" WHERE "PaymentId" = @PaymentId
            """, new { request.PaymentId, reason, now = clock.GetUtcNow(), UserId });
        changes.Add(Number(nameof(AuditFieldTexts.PaymentVoided), amount, null));
        changes.Add(new() { Field = nameof(AuditFieldTexts.Reason), New = reason });
    }

    /// <summary>For money that the customer is owed and no refund covers.</summary>
    public void RequestRefund(IDbConnection connection, OrderMoneyRequest request, string reason, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(changes);
        var amount = AmountOf(request.Amount);
        var free = Math.Max(0, SumsOf(connection, request.OrderId).Free);
        if (amount > free)
            throw Refuse("TooMuch", "Amount", MoneyTexts.MoreThanOwed, Shown(free));
        Request(connection, request.OrderId, amount, null, reason, changes);
        changes.Add(new() { Field = nameof(AuditFieldTexts.Reason), New = reason });
    }

    /// <returns>The amount of the refund.</returns>
    public decimal Approve(IDbConnection connection, OrderMoneyRequest request, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        var refund = RefundOf(connection, request);
        if (refund.RequestedUserId == UserId && PolicyOf(connection).RefundNeedsSecond)
            throw Refuse("NeedsSecondPerson", "RefundId", MoneyTexts.NeedsSecondPerson);
        Move(connection, refund, [RefundStatus.Requested], RefundStatus.Approved, """ "DecidedDate" = @now, "DecidedUserId" = @UserId """, new { }, changes);
        return refund.Amount;
    }

    /// <summary>Also an approved one, as long as it was not paid out.</summary>
    public void RefuseRefund(IDbConnection connection, OrderMoneyRequest request, string reason, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(changes);
        Move(connection, RefundOf(connection, request), [RefundStatus.Requested, RefundStatus.Approved], RefundStatus.Refused,
            """ "DecidedDate" = @now, "DecidedUserId" = @UserId, "DecisionReason" = @reason """, new { reason }, changes);
        changes.Add(new() { Field = nameof(AuditFieldTexts.Reason), New = reason });
    }

    /// <summary>Somebody paid it out, outside of this application, and writes down how. Nothing here moves money.</summary>
    /// <returns>The amount of the refund.</returns>
    public decimal Complete(IDbConnection connection, OrderMoneyRequest request, ICollection<FieldChange> changes)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(changes);
        var refund = RefundOf(connection, request);
        var reference = ReferenceOf(request, isNeeded: true);
        Move(connection, refund, [RefundStatus.Approved], RefundStatus.Completed,
            """ "CompletedDate" = @now, "CompletedUserId" = @UserId, "Method" = @method, "PaidOn" = @day::date, "Reference" = @reference """,
            new { method = MethodOf(request), day = DayOf(request), reference }, changes);
        changes.Add(new() { Field = nameof(AuditFieldTexts.RefundReference), New = reference });
        return refund.Amount;
    }

    public static bool HasPayments(IDbConnection connection, int orderId) => SumsOf(connection, orderId).Paid != 0;

    public OrderMoneyState Read(IDbConnection connection, int orderId)
    {
        var by = new { orderId };
        var sums = SumsOf(connection, orderId);
        var needsSecond = PolicyOf(connection).RefundNeedsSecond;
        var refunds = connection.Query<StoredRefund>("""
            SELECT r."RefundId", r."Amount", r."Status", r."Reason", r."RequestedDate" AT TIME ZONE 'UTC' AS "RequestedDate", r."RequestedUserId", a."DisplayName" AS "RequestedBy",
                r."DecidedDate" AT TIME ZONE 'UTC' AS "DecidedDate", b."DisplayName" AS "DecidedBy", r."DecisionReason",
                r."CompletedDate" AT TIME ZONE 'UTC' AS "CompletedDate", c."DisplayName" AS "CompletedBy", r."Method", r."PaidOn"::timestamp AS "PaidOn", r."Reference"
            FROM "OrderRefunds" r LEFT JOIN "Users" a ON a."UserId" = r."RequestedUserId" LEFT JOIN "Users" b ON b."UserId" = r."DecidedUserId" LEFT JOIN "Users" c ON c."UserId" = r."CompletedUserId"
            WHERE r."OrderId" = @orderId ORDER BY r."RefundId"
            """, by).ToList();
        var history = connection.Query<MoneyEntry>("""
            SELECT e."Kind", e."Id", e."Time" AT TIME ZONE 'UTC' AS "Time", u."DisplayName" AS "Person", e."Amount", e."Reason", e."ReturnId", e."Method", e."Reference" FROM (
                SELECT "Kind", "AdjustmentId" AS "Id", "Time", "UserId", -"Amount" AS "Amount", "Reason", "ReturnId", NULL AS "Method", NULL AS "Reference", 1 AS "Rank" FROM "OrderAdjustments" WHERE "OrderId" = @orderId
                UNION ALL SELECT CASE WHEN "VoidsPaymentId" IS NULL THEN 'payment' ELSE 'void' END, "PaymentId", "InsertDate", "InsertUserId", "Amount", "Reason", NULL, "Method", "Reference", 1 FROM "OrderPayments" WHERE "OrderId" = @orderId
                UNION ALL SELECT s."Status", s."RefundId", s."Time", s."UserId", -r."Amount", s."Reason", NULL, CASE s."Status" WHEN 'completed' THEN r."Method" END, CASE s."Status" WHEN 'completed' THEN r."Reference" END, 2
                    FROM "OrderRefundSteps" s JOIN "OrderRefunds" r USING ("RefundId") WHERE r."OrderId" = @orderId
            ) e LEFT JOIN "Users" u ON u."UserId" = e."UserId" ORDER BY e."Time" DESC, e."Rank" DESC, e."Id" DESC
            """, by).ToList();
        foreach (var entry in history)
            entry.Time = Utc(entry.Time);
        foreach (var refund in refunds)
        {
            refund.RequestedDate = Utc(refund.RequestedDate);
            refund.DecidedDate = refund.DecidedDate is { } decided ? Utc(decided) : null;
            refund.CompletedDate = refund.CompletedDate is { } completed ? Utc(completed) : null;
            refund.MayDecide = !needsSecond || refund.RequestedUserId != UserId;
        }
        return new()
        {
            Original = sums.Original,
            Discount = sums.Discount,
            Shipping = sums.Shipping,
            Cancelled = sums.Cancelled,
            Returned = sums.Returned,
            ShippingBack = sums.ShippingBack,
            Paid = sums.Paid,
            Refunded = sums.Refunded,
            Requested = sums.Requested,
            Approved = sums.Approved,
            History = history,
            Refunds = [.. refunds.Select(OrderRefund (one) => one.Shown())],
            Payments = [.. connection.Query<OrderPayment>("""
                SELECT p."PaymentId", p."Method", p."Amount", p."PaidOn"::timestamp AS "PaidOn", p."Reference", EXISTS (SELECT 1 FROM "OrderPayments" v WHERE v."VoidsPaymentId" = p."PaymentId") AS "IsVoided"
                FROM "OrderPayments" p WHERE p."OrderId" = @orderId AND p."VoidsPaymentId" IS NULL ORDER BY p."PaymentId"
                """, by)],
        };

        static DateTime Utc(DateTime time) => DateTime.SpecifyKind(time, DateTimeKind.Utc);
    }

    /// <summary>
    /// The part of each line is worked out from everything that is gone of it, less what the adjustments before took. So the parts always
    /// add up to the whole, however they are divided.
    /// </summary>
    private static MoneyBack Calculate(List<Line> lines, Sums sums, Policy policy)
    {
        var (net, discount, tax) = (0m, 0m, 0m);
        foreach (var line in lines.Where(line => line.Gone > line.Settled))
        {
            net += Between(line.Net, line);
            discount += Between(line.Discount, line);
            tax += Between(line.Tax, line);
        }
        var isEverything = lines.TrueForAll(line => line.Gone >= line.Quantity);
        // An order of which nothing left the house has no shipping to pay for, whatever the policy is.
        var shipping = isEverything && (policy.ShippingRefund != ShippingRefund.Unshipped || lines.TrueForAll(line => line.Shipped == 0)) ? sums.Shipping
            : policy.ShippingRefund == ShippingRefund.Proportional && lines.Sum(line => line.Net) is > 0 and var all ? Part(sums.Shipping, lines.Sum(line => line.Net * line.Gone / line.Quantity), all)
            : 0;
        return new() { Net = net, Discount = discount, Tax = tax, Shipping = Math.Max(0, shipping - sums.ShippingBack) };

        static decimal Between(decimal whole, Line line) => Part(whole, line.Gone, line.Quantity) - Part(whole, line.Settled, line.Quantity);
        static decimal Part(decimal whole, decimal part, decimal of) => decimal.Round(whole * part / of, 2, MidpointRounding.AwayFromZero);
    }

    private static List<Line> LinesOf(IDbConnection connection, int orderId) => [.. connection.Query<Line>("""
        SELECT l."OrderLineId", l."Quantity", l."Shipped", m."Net", m."Discount", m."Tax",
            (l."Cancelled" + COALESCE((SELECT sum(b."Refunded") FROM "ReturnLines" b WHERE b."OrderLineId" = l."OrderLineId"), 0))::int AS "Gone",
            COALESCE((SELECT sum(a."Quantity") FROM "OrderAdjustmentLines" a WHERE a."OrderLineId" = l."OrderLineId"), 0)::int AS "Settled"
        FROM "OrderLines" l JOIN "OrderLineMoney" m USING ("OrderLineId") WHERE l."OrderId" = @orderId AND m."OrderId" = @orderId ORDER BY l."OrderLineId"
        """, new { orderId })];

    private static Sums SumsOf(IDbConnection connection, int orderId) => connection.Query<Sums>("""
        SELECT o."Total" AS "Original", o."Discount", o."Shipping", a."Cancelled", a."Returned", a."ShippingBack", r."Refunded", r."Requested", r."Approved",
            (SELECT COALESCE(sum("Amount"), 0) FROM "OrderPayments" WHERE "OrderId" = o."OrderId") AS "Paid"
        FROM "Orders" o,
            LATERAL (SELECT COALESCE(sum("Amount" - "Shipping") FILTER (WHERE "Kind" = 'cancel'), 0) AS "Cancelled", COALESCE(sum("Amount" - "Shipping") FILTER (WHERE "Kind" = 'return'), 0) AS "Returned",
                COALESCE(sum("Shipping"), 0) AS "ShippingBack" FROM "OrderAdjustments" WHERE "OrderId" = o."OrderId") a,
            LATERAL (SELECT COALESCE(sum("Amount") FILTER (WHERE "Status" = 'completed'), 0) AS "Refunded", COALESCE(sum("Amount") FILTER (WHERE "Status" = 'requested'), 0) AS "Requested",
                COALESCE(sum("Amount") FILTER (WHERE "Status" = 'approved'), 0) AS "Approved" FROM "OrderRefunds" WHERE "OrderId" = o."OrderId") r
        WHERE o."OrderId" = @orderId
        """, new { orderId }).Single();

    private static Policy PolicyOf(IDbConnection connection) => connection.Query<Policy>("""SELECT "ShippingRefund", "RefundsDamaged", "RefundNeedsSecond" FROM "SystemSettings" """).Single();

    private void Request(IDbConnection connection, int orderId, decimal amount, int? adjustmentId, string? reason, ICollection<FieldChange> changes)
    {
        var refund = connection.Query<int>("""
            WITH refund AS (INSERT INTO "OrderRefunds" ("OrderId", "AdjustmentId", "Amount", "Reason", "RequestedDate", "RequestedUserId")
                VALUES (@orderId, @adjustmentId, @amount, @reason, @now, @UserId) RETURNING "RefundId")
            INSERT INTO "OrderRefundSteps" ("RefundId", "Status", "Time", "UserId", "Reason") SELECT "RefundId", 'requested', @now, @UserId, @reason FROM refund RETURNING "RefundId"
            """, new { orderId, adjustmentId, amount, reason, now = clock.GetUtcNow(), UserId }).Single();
        changes.Add(Number(nameof(AuditFieldTexts.RefundRequested), null, amount));
        // Only those who see the order: the notice names it.
        foreach (var person in OrderAccess.WhoSees(connection, orderId, notices.PeopleWith(connection, OrderPermissions.ApproveRefunds, UserId), right => notices.PeopleWith(connection, right)))
            notices.Tell(connection, NoticeKinds.RefundRequested, person, $"/refunds?refund={refund.ToString(CultureInfo.InvariantCulture)}", Shown(amount), orderId.ToString(CultureInfo.InvariantCulture));
    }

    private sealed class StoredRefund
    {
        public int RefundId { get; set; }
        public int OrderId { get; set; }
        public decimal Amount { get; set; }
        public string Status { get; set; } = "";
        public string? Reason { get; set; }
        public DateTime RequestedDate { get; set; }
        public int RequestedUserId { get; set; }
        public string? RequestedBy { get; set; }
        public DateTime? DecidedDate { get; set; }
        public string? DecidedBy { get; set; }
        public string? DecisionReason { get; set; }
        public DateTime? CompletedDate { get; set; }
        public string? CompletedBy { get; set; }
        public string? Method { get; set; }
        public DateTime? PaidOn { get; set; }
        public string? Reference { get; set; }
        public bool MayDecide { get; set; }

        public OrderRefund Shown() => new()
        {
            RefundId = RefundId, Amount = Amount, Status = Status, Reason = Reason, RequestedDate = RequestedDate, RequestedBy = RequestedBy, DecidedDate = DecidedDate, DecidedBy = DecidedBy,
            DecisionReason = DecisionReason, CompletedDate = CompletedDate, CompletedBy = CompletedBy, Method = Method, PaidOn = PaidOn, Reference = Reference, MayDecide = MayDecide,
        };
    }

    private StoredRefund RefundOf(IDbConnection connection, OrderMoneyRequest request) => connection.Query<StoredRefund>("""
        SELECT "RefundId", "OrderId", "Amount", "Status", "RequestedUserId" FROM "OrderRefunds" WHERE "RefundId" = @RefundId AND "OrderId" = @OrderId FOR UPDATE
        """, new { request.RefundId, request.OrderId }).FirstOrDefault() ?? throw Refuse("InvalidStep", "RefundId", MoneyTexts.InvalidRefundStep);

    private void Move(IDbConnection connection, StoredRefund refund, string[] from, string to, string set, object values, ICollection<FieldChange> changes)
    {
        if (!from.Contains(refund.Status))
            throw Refuse("InvalidStep", "RefundId", MoneyTexts.InvalidRefundStep);
        var all = new Dictionary<string, object?> { ["id"] = refund.RefundId, ["to"] = to, ["now"] = clock.GetUtcNow(), ["UserId"] = UserId };
        foreach (var one in values.GetType().GetProperties())
            all[one.Name] = one.GetValue(values);
        connection.Execute($"""UPDATE "OrderRefunds" SET "Status" = @to, {set} WHERE "RefundId" = @id""", all);
        all.TryAdd("reason", null);
        connection.Execute("""INSERT INTO "OrderRefundSteps" ("RefundId", "Status", "Time", "UserId", "Reason") VALUES (@id, @to, @now, @UserId, @reason::varchar)""", all);
        var names = Host.Services.EnumNames.Of(typeof(RefundStatus), texts);
        changes.Add(new() { Field = nameof(AuditFieldTexts.RefundStatus), Old = refund.Status, New = to, OldText = names[refund.Status], NewText = names[to] });
    }

    private int UserId => int.Parse(users.User!.GetIdentifier()!, CultureInfo.InvariantCulture);

    private static FieldChange Number(string field, decimal? old, decimal? now) => new() { Field = field, Type = FieldChange.Number, Old = old, New = now };

    private static string Shown(decimal amount) => amount.ToString("N2", CultureInfo.InvariantCulture);

    private decimal AmountOf(decimal? typed) => typed is > 0 and < 1_000_000_000_000 && decimal.Round(typed.Value, 2) == typed ? typed.Value : throw Refuse("InvalidAmount", "Amount", MoneyTexts.InvalidAmount);

    private string MethodOf(OrderMoneyRequest request) => StringEnum.GetValues<Payment>().Contains(request.Method ?? "") ? request.Method! : throw Refuse("PaymentNeeded", "Method", SalesTexts.PaymentNeeded);

    /// <summary>A day later than here is possible, because the reader may live further east.</summary>
    private string DayOf(OrderMoneyRequest request) => request.PaidOn is { Year: > 1999 } day && day <= DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).AddDays(1)
        ? day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) : throw Refuse("InvalidDay", "PaidOn", MoneyTexts.InvalidDay);

    private string? ReferenceOf(OrderMoneyRequest request, bool isNeeded) => request.Reference.TrimToNull() is not { } typed ? isNeeded ? throw Refuse("ReferenceNeeded", "Reference", MoneyTexts.ReferenceNeeded) : null
        : typed.Length <= 100 ? typed : throw Refuse("ReferenceNeeded", "Reference", MoneyTexts.ReferenceNeeded);

    private ValidationError Refuse(string code, string field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
