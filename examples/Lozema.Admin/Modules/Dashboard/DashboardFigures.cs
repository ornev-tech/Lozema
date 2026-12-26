using System.Data;
using System.Globalization;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;

namespace Lozema.Admin.Dashboard;

public sealed class FiguresRequest : ServiceRequest
{
    /// <summary>7, 30, 90 or 365.</summary>
    public int Days { get; set; } = 30;

    /// <summary>Where the reader is, such as Asia/Riyadh. It decides when a day begins.</summary>
    public string? TimeZone { get; set; }
}

public sealed class SalesFigures
{
    public required int Orders { get; init; }
    /// <summary>With tax.</summary>
    public required decimal Total { get; init; }
    public decimal Average => Orders == 0 ? 0 : decimal.Round(Total / Orders, 2, MidpointRounding.AwayFromZero);
}

public sealed class SalesPoint
{
    /// <summary>Days of the reader, both included.</summary>
    public required DateOnly FirstDay { get; init; }
    public required DateOnly LastDay { get; init; }
    public required int Orders { get; init; }
    public required decimal Total { get; init; }
}

public sealed class SalesResponse : ServiceResponse
{
    /// <summary>The two moments that hold the period, to open the list of orders with: from Start, and before End.</summary>
    public required DateTime Start { get; init; }
    public required DateTime End { get; init; }
    public required SalesFigures Current { get; init; }
    public required SalesFigures Previous { get; init; }
    public required IReadOnlyList<SalesPoint> Points { get; init; }
    public required IReadOnlyList<SalesPoint> PreviousPoints { get; init; }
}

public sealed class CategorySales
{
    public int CategoryId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    /// <summary>Before tax, because the tax belongs to the order and not to its lines.</summary>
    public decimal Total { get; set; }
}

public sealed class TopCategoriesResponse : ServiceResponse
{
    public required IReadOnlyList<CategorySales> Categories { get; init; }
}

public sealed class ProgressResponse : ServiceResponse
{
    /// <summary>How many orders of the period were confirmed or have gone further, and so on. An order that is packed was confirmed too.</summary>
    public required int Placed { get; init; }
    public required int Confirmed { get; init; }
    public required int Packing { get; init; }
    public required int Shipped { get; init; }
    public required int Delivered { get; init; }
}

public sealed class RestockResponse : ServiceResponse
{
    /// <summary>All that are on sale.</summary>
    public required int Active { get; init; }
    public required int Products { get; init; }
}

/// <summary>WF-1. Every figure is read from the stored orders and products at that moment. A cancelled order is no sale, and a draft (new) is none yet.</summary>
/// <remarks>What the reader sees of the orders, called o, comes from <see cref="OrderAccess"/>.</remarks>
public sealed class DashboardFigures(TimeProvider clock)
{
    private const int MostCategories = 6;

    public SalesResponse Sales(IDbConnection connection, FiguresRequest request, string seen)
    {
        var period = Period(request);
        // The parts of both periods lie in order in time. For a year there is a gap between the two, which is a part nobody reads.
        var parts = period.Previous.Concat(period.Current).ToList();
        var limits = parts.SelectMany(part => new[] { part.Start, part.End }).Distinct().Order().ToList();
        // The limits are read once, in a query of their own. Written into the call they would be read again for every order.
        var found = connection.Query<Slot>($"""
            SELECT width_bucket("OrderDate", (SELECT string_to_array(@limits, ',')::timestamptz[])) AS "Part", count(*)::int AS "Orders", sum("Total") AS "Total"
            FROM "Orders" o WHERE "OrderDate" >= @start AND "OrderDate" < @end AND "Status" NOT IN (@draft, @cancelled) AND {seen} GROUP BY 1
            """, new
        {
            limits = string.Join(',', limits.Select(limit => limit.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture))),
            start = limits[0],
            end = limits[^1],
            draft = OrderStatus.New,
            cancelled = OrderStatus.Cancelled,
        }).ToDictionary(slot => slot.Part);

        var previous = Points(period.Previous);
        var current = Points(period.Current);
        return new()
        {
            Start = period.Current[0].Start,
            End = period.Current[^1].End,
            Current = Sum(current),
            Previous = Sum(previous),
            Points = current,
            PreviousPoints = previous,
        };

        List<SalesPoint> Points(IReadOnlyList<PeriodPart> of) => [.. of.Select(part =>
        {
            var slot = found.GetValueOrDefault(limits.IndexOf(part.Start) + 1);
            return new SalesPoint { FirstDay = part.FirstDay, LastDay = part.LastDay, Orders = slot?.Orders ?? 0, Total = slot?.Total ?? 0 };
        })];
        static SalesFigures Sum(List<SalesPoint> points) => new() { Orders = points.Sum(point => point.Orders), Total = points.Sum(point => point.Total) };
    }

    /// <summary>A line whose product was deleted has no category any more and is left out.</summary>
    public TopCategoriesResponse TopCategories(IDbConnection connection, FiguresRequest request, string seen)
    {
        var period = Period(request).Current;
        return new()
        {
            Categories = [.. connection.Query<CategorySales>($"""
                SELECT c."CategoryId", c."ArabicName", c."EnglishName", sold."Total"
                FROM (SELECT p."CategoryId", sum(l."Quantity" * l."Price" - l."Discount") AS "Total"
                    FROM "Orders" o JOIN "OrderLines" l ON l."OrderId" = o."OrderId" JOIN "Products" p ON p."ProductId" = l."ProductId"
                    WHERE o."OrderDate" >= @start AND o."OrderDate" < @end AND o."Status" NOT IN (@draft, @cancelled) AND {seen} GROUP BY p."CategoryId") sold
                    JOIN "Categories" c ON c."CategoryId" = sold."CategoryId"
                WHERE sold."Total" > 0 ORDER BY sold."Total" DESC, c."CategoryId" LIMIT @most
                """, new { start = period[0].Start, end = period[^1].End, draft = OrderStatus.New, cancelled = OrderStatus.Cancelled, most = MostCategories })],
        };
    }

    /// <summary>How far the orders of the period have come. The steps follow one another, so the status of an order says which ones it has behind it.</summary>
    public ProgressResponse Progress(IDbConnection connection, FiguresRequest request, string seen)
    {
        var period = Period(request).Current;
        var found = connection.Query<OrderCount>($"""
            SELECT "Status", count(*)::int AS "Orders" FROM "Orders" o
            WHERE "OrderDate" >= @start AND "OrderDate" < @end AND "Status" <> @cancelled AND {seen} GROUP BY 1
            """, new { start = period[0].Start, end = period[^1].End, cancelled = OrderStatus.Cancelled }).ToDictionary(count => count.Status!, count => count.Orders);
        int From(params string[] statuses) => statuses.Sum(status => found.GetValueOrDefault(status));
        return new()
        {
            Placed = found.Values.Sum(),
            Confirmed = From(OrderStatus.Confirmed, OrderStatus.Packing, OrderStatus.Shipped, OrderStatus.Done),
            Packing = From(OrderStatus.Packing, OrderStatus.Shipped, OrderStatus.Done),
            Shipped = From(OrderStatus.Shipped, OrderStatus.Done),
            Delivered = From(OrderStatus.Done),
        };
    }

    /// <summary>On sale, and out of stock or below the limit: the list of products with Status "active" and StockState "low" and "out".</summary>
    public static RestockResponse Restock(IDbConnection connection)
    {
        // From the sums that the database keeps. As a condition on the row the stock would be added up for every product alone, twice.
        return new()
        {
            Active = connection.Count<ProductRow>(ProductRow.Fields.Status == ProductStatus.Active),
            Products = connection.Query<int>($"""
                SELECT count(*)::int FROM "Products" T0 JOIN ({ProductRow.AllStock}) allStock ON allStock."ProductId" = T0."ProductId"
                WHERE T0."Status" = @active AND {ProductRow.StockStateOf(ProductRow.AvailableIn("allStock"))} IN (@low, @out)
                """, new { active = ProductStatus.Active, low = StockStates.Low, @out = StockStates.Out }).Single(),
        };
    }

    private FigurePeriod Period(FiguresRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (!FigurePeriod.Lengths.Contains(request.Days))
            throw new ValidationError("InvalidPeriod", nameof(request.Days), "Days is 7, 30, 90 or 365.");
        var zone = ReaderZone.Of(request.TimeZone);
        return new(request.Days, DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).DateTime), zone);
    }

    private sealed class Slot
    {
        public int Part { get; set; }
        public int Orders { get; set; }
        public decimal Total { get; set; }
    }
}
