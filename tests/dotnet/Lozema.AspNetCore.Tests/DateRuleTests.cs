using System.Globalization;
using System.Text.Json;
using Lozema.AspNetCore.Dates;
using Xunit;

namespace Lozema.AspNetCore.Tests;

/// <summary>Runs tests/dates/cases.json, which the picker in the browser runs too.</summary>
public sealed class DateRuleTests
{
    private static readonly JsonElement Cases = ReadCases();

    public static TheoryData<int> Rules => [.. Enumerable.Range(0, Cases.GetProperty("cases").GetArrayLength())];
    public static TheoryData<int> Refused => [.. Enumerable.Range(0, Cases.GetProperty("refused").GetArrayLength())];

    [Theory]
    [MemberData(nameof(Rules))]
    public void The_server_gives_the_dates_that_the_picker_shows(int index)
    {
        var item = Cases.GetProperty("cases")[index];
        Assert.True(DateRule.TryRead(item.GetProperty("rule"), out var rule));
        Assert.Equal(new DateSpan(Day(item, "from"), Day(item, "to")), rule.Resolve(Day(item, "today")!.Value, (DayOfWeek)item.GetProperty("weekStart").GetInt32()));
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public void What_is_no_rule_is_refused(int index) => Assert.False(DateRule.TryRead(Cases.GetProperty("refused")[index], out _));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("{")]
    [InlineData("""{"kind":"last","unit":"day","count":1e400}""")]
    public void Text_that_is_no_json_is_refused(string? text) => Assert.False(DateRule.TryRead(text, out _));

    [Fact]
    public void The_same_rule_moves_on_with_the_day()
    {
        Assert.True(DateRule.TryRead("""{"kind":"last","unit":"day","count":30.0}""", out var rule));
        Assert.Equal(new DateSpan(new(2026, 11, 27), new(2026, 12, 26)), rule.Resolve(new(2026, 12, 26)));
        Assert.Equal(new DateSpan(new(2026, 11, 28), new(2026, 12, 27)), rule.Resolve(new(2026, 12, 27)));
    }

    private static DateOnly? Day(JsonElement item, string name) => item.GetProperty(name).GetString() is { } text ? DateOnly.ParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture) : null;

    private static JsonElement ReadCases()
    {
        using var stream = typeof(DateRuleTests).Assembly.GetManifestResourceStream("date-cases.json")!;
        return JsonDocument.Parse(stream).RootElement;
    }
}
