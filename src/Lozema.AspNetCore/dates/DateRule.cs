using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text.Json;

namespace Lozema.AspNetCore.Dates;

/// <summary>The dates of a rule, both included. Null is an open end.</summary>
public readonly record struct DateSpan(DateOnly? From, DateOnly? To);

/// <summary>
/// A period that is kept as a rule, such as the last 30 days, and gives new dates each day. It reads what the DynamicDateRange of
/// the React package writes. Use it where the server asks for the records itself, such as in a report that is sent every morning.
/// </summary>
public sealed class DateRule
{
    /// <summary>The most units that a rule can count.</summary>
    public const int Most = 999;

    private enum Unit { Day, Week, Month, Quarter, Year }

    private readonly Func<DateOnly, DayOfWeek, DateSpan> resolve;

    private DateRule(Func<DateOnly, DayOfWeek, DateSpan> resolve) => this.resolve = resolve;

    /// <summary>The dates on one day.</summary>
    /// <param name="today">Take it from the time zone of the company, not from that of the server.</param>
    /// <param name="weekStart">The first day of a week. The same as in the settings of the page.</param>
    public DateSpan Resolve(DateOnly today, DayOfWeek weekStart = DayOfWeek.Sunday) => resolve(today, weekStart);

    /// <summary>Reads a rule as it was saved. False when it is none: what a page sends is not to be trusted.</summary>
    public static bool TryRead([StringSyntax(StringSyntaxAttribute.Json)] string? json, [NotNullWhen(true)] out DateRule? rule)
    {
        rule = null;
        if (string.IsNullOrWhiteSpace(json))
            return false;
        try
        {
            using var document = JsonDocument.Parse(json);
            return TryRead(document.RootElement, out rule);
        }
        catch (JsonException)
        {
            return false;
        }
    }

    /// <summary>Reads a rule that is part of something larger, such as a saved view.</summary>
    public static bool TryRead(JsonElement value, [NotNullWhen(true)] out DateRule? rule)
    {
        rule = value.ValueKind == JsonValueKind.Object && Read(value) is { } resolve ? new(resolve) : null;
        return rule is not null;
    }

    private static Func<DateOnly, DayOfWeek, DateSpan>? Read(JsonElement rule)
    {
        var unit = UnitOf(Text(rule, "unit"));
        switch (Text(rule, "kind"))
        {
            // Days end or begin today and count it. Longer units are whole ones before or after the current one.
            case "last" when unit is { } u && Count(rule, "count", 1) is { } count:
                return u == Unit.Day ? Units(u, 1 - count, 0) : Units(u, -count, -1);
            case "next" when unit is { } u && Count(rule, "count", 1) is { } count:
                return u == Unit.Day ? Units(u, 0, count - 1) : Units(u, 1, count);
            case "this" when unit is { } u:
                return Units(u, 0, 0);
            case "previous" when unit is { } u:
                return Units(u, -1, -1);
            case "following" when unit is { } u:
                return Units(u, 1, 1);
            case "toDate" when unit is { } u && u != Unit.Day:
                return (today, first) => new(StartOf(today, u, first), today);
            case "around" when Count(rule, "before", 0) is { } before && Count(rule, "after", 0) is { } after:
                return (today, _) => new(today.AddDays(-before), today.AddDays(after));
            case "since" when Day(rule, "date") is { } date:
                return (_, _) => new(date, null);
            case "until" when Day(rule, "date") is { } date:
                return (_, _) => new(null, date);
            case "between" when Day(rule, "from") is { } from && Day(rule, "to") is { } to && from <= to:
                return (_, _) => new(from, to);
            default:
                return null;
        }
    }

    /// <summary>Whole units, counted from the current one, which is 0.</summary>
    private static Func<DateOnly, DayOfWeek, DateSpan> Units(Unit unit, int from, int to) => (today, first) =>
    {
        var start = StartOf(today, unit, first);
        return new(Move(start, unit, from), Move(start, unit, to + 1).AddDays(-1));
    };

    private static DateOnly StartOf(DateOnly day, Unit unit, DayOfWeek first) => unit switch
    {
        Unit.Week => day.AddDays(-(((int)day.DayOfWeek - (int)first + 7) % 7)),
        Unit.Month => new(day.Year, day.Month, 1),
        Unit.Quarter => new(day.Year, day.Month - ((day.Month - 1) % 3), 1),
        Unit.Year => new(day.Year, 1, 1),
        _ => day,
    };

    private static DateOnly Move(DateOnly start, Unit unit, int count) => unit switch
    {
        Unit.Week => start.AddDays(7 * count),
        Unit.Month => start.AddMonths(count),
        Unit.Quarter => start.AddMonths(3 * count),
        Unit.Year => start.AddYears(count),
        _ => start.AddDays(count),
    };

    private static Unit? UnitOf(string? name) => name switch
    {
        "day" => Unit.Day,
        "week" => Unit.Week,
        "month" => Unit.Month,
        "quarter" => Unit.Quarter,
        "year" => Unit.Year,
        _ => null,
    };

    private static string? Text(JsonElement rule, string name) => rule.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static int? Count(JsonElement rule, string name, int least) =>
        rule.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number) && number == decimal.Truncate(number) && number >= least && number <= Most ? (int)number : null;

    private static DateOnly? Day(JsonElement rule, string name) =>
        DateOnly.TryParseExact(Text(rule, name), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day) ? day : null;
}
