using System.Data;
using System.Globalization;
using Lozema.Admin.Dashboard;

namespace Lozema.Admin.Audit;

/// <summary>The request of the list, with its search and filters. TimeZone is where the reader is and decides when a day begins.</summary>
public sealed class AuditDaysRequest : ListRequest
{
    /// <summary>The days that the reader chose. Without them it is the last 30 days until today.</summary>
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public bool WithArchive { get; set; }
}

public sealed class AuditDay
{
    public required DateOnly Day { get; init; }
    public required int Entries { get; init; }
}

public sealed class AuditDaysResponse : ServiceResponse
{
    /// <summary>Every day in its order, also those without an entry.</summary>
    public required IReadOnlyList<AuditDay> Days { get; init; }
}

/// <summary>How many entries of the list fall on each day. The handler of the list builds the query, so both always hold the same entries.</summary>
public sealed class AuditDays(TimeProvider clock)
{
    public const int Usual = 30;
    /// <summary>Of a longer time the last days are counted.</summary>
    public const int Most = 92;

    public async Task<AuditDaysResponse> CountAsync(IDbConnection connection, AuditDaysRequest request, AuditEntryListHandler list, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(list);
        if (request.TimeZone is not { Length: > 0 and < 100 } name || !TimeZoneInfo.TryFindSystemTimeZoneById(name, out var zone))
            throw new ValidationError("InvalidTimeZone", nameof(request.TimeZone), "TimeZone is a name such as Asia/Riyadh.");
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).DateTime);
        var last = request.To is { } to && to < today ? to : today;
        var earliest = last.AddDays(1 - Most);
        var first = request.From is not { } from ? last.AddDays(1 - Usual) : from < earliest ? earliest : from;
        if (first > last)
            return new() { Days = [] };

        var query = await list.CaptureQueryAsync(connection, new ListRequest
        {
            ContainsText = request.ContainsText,
            EqualityFilter = request.EqualityFilter,
            Criteria = request.Criteria,
            ColumnSelection = ColumnSelection.KeyOnly,
            IncludeColumns = [nameof(AuditEntryRow.Time)],
        }, cancellationToken);
        var days = Enumerable.Range(0, last.DayNumber - first.DayNumber + 1).Select(first.AddDays).ToList();
        var limits = days.Append(last.AddDays(1)).Select(day => FigurePeriod.StartOf(day, zone).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture)).ToList();
        var values = new Dictionary<string, object?>(query.Params ?? new Dictionary<string, object?>()) { ["@limits"] = string.Join(',', limits), ["@first"] = limits[0], ["@end"] = limits[^1] };
        var found = connection.Query<Slot>($"""
            SELECT width_bucket(q."Time", string_to_array(@limits, ',')::timestamptz[]) AS "Part", count(*)::int AS "Entries"
            FROM ({query}) q WHERE q."Time" >= @first::timestamptz AND q."Time" < @end::timestamptz GROUP BY 1
            """, values).ToDictionary(slot => slot.Part, slot => slot.Entries);
        return new() { Days = [.. days.Select((day, i) => new AuditDay { Day = day, Entries = found.GetValueOrDefault(i + 1) })] };
    }

    private sealed class Slot
    {
        public int Part { get; set; }
        public int Entries { get; set; }
    }
}
