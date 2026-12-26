namespace Lozema.Admin.Dashboard;

/// <summary>A part of a period: the first and last day for the reader, and the two moments that hold those days in their time zone.</summary>
public sealed record PeriodPart(DateOnly FirstDay, DateOnly LastDay, DateTime Start, DateTime End);

/// <summary>
/// The periods that the dashboard offers, ending with today where the reader is. 7 and 30 days are shown by day, 90 days by week, and
/// a year by month: this month and the eleven before it. The period before has the same number of parts, so each is compared
/// with its own counterpart, and an unfinished month with the same days of a year ago.
/// </summary>
public sealed class FigurePeriod
{
    public static readonly int[] Lengths = [7, 30, 90, 365];

    public IReadOnlyList<PeriodPart> Current { get; }
    public IReadOnlyList<PeriodPart> Previous { get; }

    public FigurePeriod(int days, DateOnly today, TimeZoneInfo zone)
    {
        ArgumentNullException.ThrowIfNull(zone);
        if (!Lengths.Contains(days))
            throw new ArgumentOutOfRangeException(nameof(days));
        if (days == 365)
        {
            Current = Months(today, zone);
            Previous = Months(today.AddYears(-1), zone);
        }
        else
        {
            var step = days == 90 ? 7 : 1;
            Current = Days(today, days, step, zone);
            Previous = Days(today.AddDays(-days), days, step, zone);
        }
    }

    private static List<PeriodPart> Days(DateOnly last, int days, int step, TimeZoneInfo zone) =>
        [.. Enumerable.Range(0, (days + step - 1) / step).Select(i =>
        {
            var first = last.AddDays(1 - days + i * step);
            var end = first.AddDays(step - 1);
            return Part(first, end < last ? end : last, zone);
        })];

    private static List<PeriodPart> Months(DateOnly last, TimeZoneInfo zone)
    {
        var month = new DateOnly(last.Year, last.Month, 1);
        return [.. Enumerable.Range(-11, 12).Select(i => Part(month.AddMonths(i), i == 0 ? last : month.AddMonths(i + 1).AddDays(-1), zone))];
    }

    private static PeriodPart Part(DateOnly first, DateOnly last, TimeZoneInfo zone) => new(first, last, StartOf(first, zone), StartOf(last.AddDays(1), zone));

    /// <summary>
    /// The first moment of a day, in UTC. In Cairo the clock goes from 23:59 to 01:00 on one night of the year, so that day has no
    /// midnight; and where the clock goes back at midnight there are two, of which the first counts.
    /// </summary>
    public static DateTime StartOf(DateOnly day, TimeZoneInfo zone)
    {
        ArgumentNullException.ThrowIfNull(zone);
        var midnight = day.ToDateTime(TimeOnly.MinValue);
        var offset = zone.IsAmbiguousTime(midnight) ? zone.GetAmbiguousTimeOffsets(midnight).Max()
            : zone.IsInvalidTime(midnight) ? zone.GetUtcOffset(midnight.AddHours(-3))
            : zone.GetUtcOffset(midnight);
        return DateTime.SpecifyKind(midnight - offset, DateTimeKind.Utc);
    }
}
