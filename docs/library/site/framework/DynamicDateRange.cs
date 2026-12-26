using System.Text.Json;
using Lozema.AspNetCore.Dates;
using Serenity.Data;
using Serenity.Services;

namespace Shop;

/// <summary>For what the server asks by itself, such as a report that is sent every morning. A list gets its dates from the page.</summary>
public static class OrderPeriod
{
    /// <param name="saved">The rule as DynamicDateRange gave it.</param>
    /// <param name="today">Today where the company is.</param>
    public static BaseCriteria? Of(JsonElement saved, DateOnly today, DayOfWeek weekStart)
    {
        if (!DateRule.TryRead(saved, out var rule))
            throw new ValidationError("Period", "This is no period.");
        var (from, to) = rule.Resolve(today, weekStart);
        var date = new Criteria("OrderDate");
        // The column may hold a time as well, so the last day ends where the next one begins.
        BaseCriteria? after = from is { } first ? date >= first.ToDateTime(default) : null;
        BaseCriteria? before = to is { } last ? date < last.AddDays(1).ToDateTime(default) : null;
        return after is null ? before : before is null ? after : after & before;
    }
}
