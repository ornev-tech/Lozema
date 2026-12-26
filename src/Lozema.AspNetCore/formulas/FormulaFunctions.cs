namespace Lozema.AspNetCore.Formulas;

/// <summary>What a function takes at one place: a kind, any kind, or the same kind in all such places.</summary>
internal sealed record FormulaFunction(string Name, string[] Takes, int Least, string Gives, Func<object?[], DateOnly, object?> Run, bool Many = false);

/// <summary>All that a formula can do. The same list as src/Lozema.React/formula/language.ts, and both run tests/formula/cases.json.</summary>
internal static class FormulaFunctions
{
    /// <summary>As large as a decimal can be, and the limit of the editor too.</summary>
    public const decimal Largest = 79_000_000_000_000_000_000_000_000_000m;

    private const string Number = nameof(FormulaType.Number), Text = nameof(FormulaType.Text), YesNo = nameof(FormulaType.YesNo), Date = nameof(FormulaType.Date), Same = "Same", Any = "Any";

    private static readonly FormulaFunction[] List =
    [
        /* The reader works out only the branch that counts. */
        new("IF", [YesNo, Same, Same], 2, Same, (_, _) => throw new InvalidOperationException()),
        new("AND", [YesNo], 1, YesNo, (values, _) => values.All(value => value is true), Many: true),
        new("OR", [YesNo], 1, YesNo, (values, _) => values.Any(value => value is true), Many: true),
        new("NOT", [YesNo], 1, YesNo, (values, _) => values[0] is not true),
        new("ISEMPTY", [Any], 1, YesNo, (values, _) => values[0] is null or ""),
        new("IFEMPTY", [Same, Same], 2, Same, (values, _) => values[0] is null or "" ? values[1] : values[0]),
        new("SUM", [Number], 1, Number, (values, _) => Checked(() => values.OfType<decimal>().Sum()), Many: true),
        new("MIN", [Number], 1, Number, (values, _) => values.OfType<decimal>().Cast<decimal?>().Min(), Many: true),
        new("MAX", [Number], 1, Number, (values, _) => values.OfType<decimal>().Cast<decimal?>().Max(), Many: true),
        new("ROUND", [Number, Number], 1, Number, Needs(values => Math.Round((decimal)values[0]!, values.Length > 1 ? Whole(values[1], 0, 10) : 0, MidpointRounding.AwayFromZero))),
        new("FLOOR", [Number], 1, Number, Needs(values => Math.Floor((decimal)values[0]!))),
        new("CEILING", [Number], 1, Number, Needs(values => Math.Ceiling((decimal)values[0]!))),
        new("ABS", [Number], 1, Number, Needs(values => Math.Abs((decimal)values[0]!))),
        new("LENGTH", [Text], 1, Number, (values, _) => (decimal)((values[0] as string)?.Length ?? 0)),
        new("LEFT", [Text, Number], 2, Text, Needs(values => ((string)values[0]!)[..Letters(values)])),
        new("RIGHT", [Text, Number], 2, Text, Needs(values => ((string)values[0]!)[^Letters(values)..])),
        new("TRIM", [Text], 1, Text, Needs(values => ((string)values[0]!).Trim())),
        new("UPPER", [Text], 1, Text, Needs(values => ((string)values[0]!).ToUpperInvariant())),
        new("LOWER", [Text], 1, Text, Needs(values => ((string)values[0]!).ToLowerInvariant())),
        new("CONTAINS", [Text, Text], 2, YesNo, Needs(values => ((string)values[0]!).Contains((string)values[1]!, StringComparison.Ordinal))),
        new("TODAY", [], 0, Date, (_, today) => today),
        new("DATE", [Number, Number, Number], 3, Date, Needs(values => DateOf(() => new DateOnly(Whole(values[0], 0, 10_000), Whole(values[1], 0, 99), Whole(values[2], 0, 99))))),
        new("YEAR", [Date], 1, Number, Needs(values => (decimal)((DateOnly)values[0]!).Year)),
        new("MONTH", [Date], 1, Number, Needs(values => (decimal)((DateOnly)values[0]!).Month)),
        new("DAY", [Date], 1, Number, Needs(values => (decimal)((DateOnly)values[0]!).Day)),
        new("DAYS", [Date, Date], 2, Number, Needs(values => (decimal)(((DateOnly)values[1]!).DayNumber - ((DateOnly)values[0]!).DayNumber))),
        new("ADDDAYS", [Date, Number], 2, Date, Needs(values => DateOf(() => ((DateOnly)values[0]!).AddDays(Whole(values[1], -9_999_999, 9_999_999))))),
    ];

    public static readonly IReadOnlyDictionary<string, FormulaFunction> ByName = List.ToDictionary(one => one.Name, StringComparer.OrdinalIgnoreCase);

    /// <summary>A result that does not fit is a failure of these values, not of the server.</summary>
    public static decimal Checked(Func<decimal> run)
    {
        try
        {
            var value = run();
            return Math.Abs(value) <= Largest ? value : throw new FormulaFailure("large");
        }
        catch (OverflowException)
        {
            throw new FormulaFailure("large");
        }
    }

    /// <summary>Nothing comes out when something needed is empty.</summary>
    private static Func<object?[], DateOnly, object?> Needs(Func<object?[], object?> run) => (values, _) => values.Contains(null) ? null : run(values);

    private static int Whole(object? value, int least, int most) => (int)Math.Clamp(decimal.Truncate((decimal)value!), least, most);

    private static int Letters(object?[] values) => Whole(values[1], 0, ((string)values[0]!).Length);

    private static DateOnly DateOf(Func<DateOnly> run)
    {
        try
        {
            return run();
        }
        catch (ArgumentOutOfRangeException)
        {
            throw new FormulaFailure("date");
        }
    }
}
