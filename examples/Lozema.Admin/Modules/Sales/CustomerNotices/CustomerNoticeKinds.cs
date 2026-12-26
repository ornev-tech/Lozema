namespace Lozema.Admin.Sales;

/// <summary>Something that happens to an order and that its customer can be told.</summary>
/// <param name="Text">The sentence of the letter. Above it stands the greeting.</param>
/// <param name="After">What stands below the goods.</param>
/// <param name="Marks">What its texts may name, beside <see cref="CustomerNoticeKinds.AlwaysThere"/>.</param>
/// <param name="Wait">In minutes. So long a letter can still be taken back.</param>
public sealed record CustomerNoticeKind(string Key, LocalText Name, LocalText Subject, LocalText Text, LocalText? After, IReadOnlyList<string> Marks, int Wait = 0)
{
    public IEnumerable<string> AllMarks => CustomerNoticeKinds.AlwaysThere.Concat(Marks);
}

/// <summary>Every kind, in the order of the page. A new one also needs its row, in a migration.</summary>
public static class CustomerNoticeKinds
{
    /// <summary>What the kinds of all these letters begin with in the outbox.</summary>
    public const string Prefix = "order.";
    /// <summary>What a text can name, written in braces.</summary>
    public const string Customer = "customer", Order = "order", Company = "company", Goods = "goods", Total = "total", Amount = "amount";
    public static readonly IReadOnlyList<string> AlwaysThere = [Customer, Order, Company];

    public static readonly CustomerNoticeKind
        Confirmed = new(Prefix + "confirmed", CustomerNoticeTexts.Confirmed, CustomerNoticeTexts.ConfirmedSubject, CustomerNoticeTexts.ConfirmedText, CustomerNoticeTexts.ConfirmedAfter, [Goods, Total], Wait: 5),
        Cancelled = new(Prefix + "cancelled", CustomerNoticeTexts.Cancelled, CustomerNoticeTexts.CancelledSubject, CustomerNoticeTexts.CancelledText, null, [Goods]),
        PartCancelled = new(Prefix + "partCancelled", CustomerNoticeTexts.PartCancelled, CustomerNoticeTexts.PartCancelledSubject, CustomerNoticeTexts.PartCancelledText, null, [Goods]),
        Shipped = new(Prefix + "shipped", CustomerNoticeTexts.Shipped, CustomerNoticeTexts.ShippedSubject, CustomerNoticeTexts.ShippedText, null, [Goods]),
        PartShipped = new(Prefix + "partShipped", CustomerNoticeTexts.PartShipped, CustomerNoticeTexts.PartShippedSubject, CustomerNoticeTexts.ShippedText, CustomerNoticeTexts.PartShippedAfter, [Goods]),
        Delivered = new(Prefix + "delivered", CustomerNoticeTexts.Delivered, CustomerNoticeTexts.DeliveredSubject, CustomerNoticeTexts.DeliveredText, null, [Goods]),
        ReturnRequested = new(Prefix + "returnRequested", CustomerNoticeTexts.ReturnRequested, CustomerNoticeTexts.ReturnRequestedSubject, CustomerNoticeTexts.ReturnRequestedText, CustomerNoticeTexts.ReturnRequestedAfter, [Goods]),
        ReturnApproved = new(Prefix + "returnApproved", CustomerNoticeTexts.ReturnApproved, CustomerNoticeTexts.ReturnApprovedSubject, CustomerNoticeTexts.ReturnApprovedText, null, [Goods]),
        ReturnRefused = new(Prefix + "returnRefused", CustomerNoticeTexts.ReturnRefused, CustomerNoticeTexts.ReturnRefusedSubject, CustomerNoticeTexts.ReturnRefusedText, null, [Goods]),
        RefundApproved = new(Prefix + "refundApproved", CustomerNoticeTexts.RefundApproved, CustomerNoticeTexts.RefundApprovedSubject, CustomerNoticeTexts.RefundApprovedText, null, [Amount]),
        RefundCompleted = new(Prefix + "refundCompleted", CustomerNoticeTexts.RefundCompleted, CustomerNoticeTexts.RefundCompletedSubject, CustomerNoticeTexts.RefundCompletedText, null, [Amount]);

    public static IReadOnlyList<CustomerNoticeKind> All { get; } =
        [Confirmed, Cancelled, PartCancelled, Shipped, PartShipped, Delivered, ReturnRequested, ReturnApproved, ReturnRefused, RefundApproved, RefundCompleted];
}
