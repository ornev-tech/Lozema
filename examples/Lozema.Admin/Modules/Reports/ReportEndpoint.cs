using System.Data;
using Lozema.Admin.Dashboard;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Reports;

public sealed class ReportRequest : ServiceRequest
{
    /// <summary>Days of the reader, both included.</summary>
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    /// <summary>Where the reader is, such as Asia/Riyadh.</summary>
    public string? TimeZone { get; set; }
    /// <summary>A cancelled order is no sale, so it is counted only when asked for. A draft is never counted.</summary>
    public bool WithCancelled { get; set; }
}

/// <summary>What all orders of one day with the same status and payment come to.</summary>
public sealed class OrderReportRow
{
    public string? Day { get; set; }
    public string? Status { get; set; }
    public string? Payment { get; set; }
    public int Orders { get; set; }
    /// <summary>With tax.</summary>
    public decimal Total { get; set; }
}

/// <summary>What one product sold in one month. Everything but the month is null for products that were deleted later.</summary>
public sealed class ProductReportRow
{
    public string? Month { get; set; }
    public int? ProductId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    public int? CategoryId { get; set; }
    public string? CategoryArabicName { get; set; }
    public string? CategoryEnglishName { get; set; }
    /// <summary>How many lines of orders.</summary>
    public int Lines { get; set; }
    public int Quantity { get; set; }
    /// <summary>Before tax, because the tax belongs to the order and not to its lines.</summary>
    public decimal Amount { get; set; }
}

public sealed class ReportResponse<TRow> : ServiceResponse
{
    public required IReadOnlyList<TRow> Rows { get; init; }
}

/// <summary>LZ-ADM-13. The database adds up the stored orders, and the page only arranges the sums. No customer is named in them.</summary>
[Route("Services/Reports/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(OrderPermissions.View)]
public sealed class ReportEndpoint(OrderAccess access, ITextLocalizer texts) : ServiceEndpoint
{
    /// <summary>More rows are refused, and never cut off without a word.</summary>
    public const int Most = 20_000;
    private const string Counted = """o."OrderDate" >= @start AND o."OrderDate" < @end AND o."Status" <> @draft AND (@withCancelled OR o."Status" <> @cancelled)""";

    [HttpPost]
    public ReportResponse<OrderReportRow> Orders(IDbConnection connection, ReportRequest request) => Read<OrderReportRow>(connection, request, $"""
        SELECT to_char(o."OrderDate" AT TIME ZONE @zone, 'YYYY-MM-DD') AS "Day", o."Status", o."Payment", count(*)::int AS "Orders", sum(o."Total") AS "Total"
        FROM "Orders" o WHERE {Counted} AND {access.Sees("o")} GROUP BY 1, 2, 3 ORDER BY 1, 2, 3 LIMIT @most
        """);

    [HttpPost, ServiceAuthorize(OrderPermissions.View + "&" + ProductPermissions.View)]
    public ReportResponse<ProductReportRow> Products(IDbConnection connection, ReportRequest request) => Read<ProductReportRow>(connection, request, $"""
        SELECT to_char(o."OrderDate" AT TIME ZONE @zone, 'YYYY-MM') AS "Month", p."ProductId", p."ArabicName", p."EnglishName",
            c."CategoryId", c."ArabicName" AS "CategoryArabicName", c."EnglishName" AS "CategoryEnglishName",
            count(*)::int AS "Lines", sum(l."Quantity")::int AS "Quantity", sum(l."Quantity" * l."Price" - l."Discount") AS "Amount"
        FROM "Orders" o JOIN "OrderLines" l ON l."OrderId" = o."OrderId" LEFT JOIN "Products" p ON p."ProductId" = l."ProductId"
            LEFT JOIN "Categories" c ON c."CategoryId" = p."CategoryId"
        WHERE {Counted} AND {access.Sees("o")} GROUP BY 1, p."ProductId", c."CategoryId" ORDER BY 1, 2 LIMIT @most
        """);

    private ReportResponse<TRow> Read<TRow>(IDbConnection connection, ReportRequest request, string sql)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (request is not { From: { } from, To: { } to } || to < from || from.Year < 1900 || to.Year > 9000)
            throw new ValidationError("InvalidPeriod", nameof(request.From), "From and To are days, and To is not before From.");
        var zone = ReaderZone.Of(request.TimeZone);
        var rows = connection.Query<TRow>(sql, new
        {
            start = FigurePeriod.StartOf(from, zone),
            end = FigurePeriod.StartOf(to.AddDays(1), zone),
            zone = zone.Id,
            withCancelled = request.WithCancelled,
            draft = OrderStatus.New,
            cancelled = OrderStatus.Cancelled,
            most = Most + 1,
        }).ToList();
        return rows.Count > Most
            ? throw new ValidationError("TooMany", null, string.Format(CultureInfo.CurrentCulture, ReportTexts.TooMany.ToString(texts), Most.ToString("N0", CultureInfo.InvariantCulture)))
            : new() { Rows = rows };
    }
}
