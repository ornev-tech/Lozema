using System.Globalization;
using System.Text.Json;
using Lozema.AspNetCore.Formulas;
using Xunit;

namespace Lozema.AspNetCore.Tests;

/// <summary>Runs tests/formula/cases.json, which the editor in the browser runs too.</summary>
public sealed class FormulaTests
{
    private static readonly JsonElement Cases = ReadCases();
    private static readonly DateOnly Today = Day(Cases.GetProperty("today").GetString()!);
    private static readonly FormulaField[] Fields = [.. Cases.GetProperty("fields").EnumerateArray().Select(field => new FormulaField(field.GetProperty("id").GetString()!, Enum.Parse<FormulaType>(field.GetProperty("type").GetString()!, ignoreCase: true)))];
    private static readonly Dictionary<string, object?> Values = Fields.ToDictionary(field => field.Id, field => ValueOf(Cases.GetProperty("values").GetProperty(field.Id), field.Type));

    public static TheoryData<int> Results => [.. Enumerable.Range(0, Cases.GetProperty("results").GetArrayLength())];
    public static TheoryData<int> Failures => [.. Enumerable.Range(0, Cases.GetProperty("failures").GetArrayLength())];
    public static TheoryData<int> Problems => [.. Enumerable.Range(0, Cases.GetProperty("problems").GetArrayLength())];

    [Theory]
    [MemberData(nameof(Results))]
    public void The_server_gives_the_result_that_the_editor_shows(int index)
    {
        var (formula, item) = Read("results", index);
        var result = formula.Evaluate(Values, Today);
        Assert.Null(result.Failure);
        var expected = ValueOf(item.GetProperty("result"), formula.Type);
        Assert.Equal(expected, result.Value is decimal number ? Math.Round(number, 10) : result.Value);
    }

    [Theory]
    [MemberData(nameof(Failures))]
    public void Values_without_a_result_give_a_reason_and_no_exception(int index)
    {
        var (formula, item) = Read("failures", index);
        Assert.Equal(new FormulaResult(null, item.GetProperty("code").GetString()), formula.Evaluate(Values, Today));
    }

    [Theory]
    [MemberData(nameof(Problems))]
    public void A_wrong_formula_is_refused_at_the_same_place(int index)
    {
        var item = Cases.GetProperty("problems")[index];
        Assert.False(Formula.TryRead(item.GetProperty("formula").GetString(), Fields, out _, out var problem));
        Assert.Equal(new FormulaProblem(item.GetProperty("code").GetString()!, item.GetProperty("from").GetInt32(), item.GetProperty("to").GetInt32()), problem);
    }

    [Fact]
    public void It_reads_only_the_fields_it_was_given()
    {
        Assert.False(Formula.TryRead("[salary] * 2", Fields, out _, out var problem));
        Assert.Equal("field", problem.Code);
        Assert.True(Formula.TryRead("[price] * [count]", Fields, out var formula, out _));
        Assert.Equal(["count", "price"], formula.Fields.Order());
    }

    [Fact]
    public void A_value_of_another_kind_is_an_error_of_the_program()
    {
        Assert.True(Formula.TryRead("[price] * 2", Fields, out var formula, out _));
        Assert.Throws<ArgumentException>(() => formula.Evaluate(new Dictionary<string, object?> { ["price"] = "12" }, Today));
        Assert.Equal(6m, formula.Evaluate(new Dictionary<string, object?> { ["price"] = 3 }, Today).Value);
        Assert.Null(formula.Evaluate(new Dictionary<string, object?>(), Today).Value);
    }

    [Fact]
    public void The_language_of_the_server_changes_nothing()
    {
        var before = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new("tr-TR");
            Assert.True(Formula.TryRead("if(TRUE, 1.5 & \"i\", \"\")", Fields, out var formula, out _));
            Assert.Equal("1.5i", formula.Evaluate(Values, Today).Value);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    private static (Formula Formula, JsonElement Item) Read(string list, int index)
    {
        var item = Cases.GetProperty(list)[index];
        var text = item.GetProperty("formula").GetString();
        Assert.True(Formula.TryRead(text, Fields, out var formula, out var problem), $"{text}: {problem}");
        return (formula, item);
    }

    private static object? ValueOf(JsonElement value, FormulaType type) => value.ValueKind == JsonValueKind.Null ? null : type switch
    {
        FormulaType.Number => value.GetDecimal(),
        FormulaType.YesNo => value.GetBoolean(),
        FormulaType.Date => Day(value.GetString()!),
        _ => value.GetString(),
    };

    private static DateOnly Day(string text) => DateOnly.ParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static JsonElement ReadCases()
    {
        using var stream = typeof(FormulaTests).Assembly.GetManifestResourceStream("formula-cases.json")!;
        return JsonDocument.Parse(stream).RootElement.Clone();
    }
}
