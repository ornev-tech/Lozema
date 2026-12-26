using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace Lozema.AspNetCore.Formulas;

/// <summary>
/// A formula that people wrote, read and checked. It can read only the fields it was given and do only what the list of functions
/// holds. Read it again on the server whenever it is saved and before it is used: what a page sends is not to be trusted.
/// </summary>
public sealed class Formula
{
    private readonly FormulaNode tree;
    private readonly Dictionary<string, FormulaType> types;

    private Formula(FormulaNode tree, IReadOnlySet<string> fields, Dictionary<string, FormulaType> types) => (this.tree, Fields, this.types) = (tree, fields, types);

    /// <summary>The kind of the result.</summary>
    public FormulaType Type => tree.Type;

    /// <summary>The fields in it. Check here that the person may see all of them, because a result can give away what it was made from.</summary>
    public IReadOnlySet<string> Fields { get; }

    /// <summary>Reads a formula. Gives the first problem when it cannot be used.</summary>
    /// <param name="text">As the editor stores it, with the ids of the fields.</param>
    /// <param name="fields">All that it may read.</param>
    /// <param name="formula">The formula, ready to be worked out as often as needed.</param>
    /// <param name="problem">Why it was refused.</param>
    public static bool TryRead(string? text, IReadOnlyCollection<FormulaField> fields, [NotNullWhen(true)] out Formula? formula, [NotNullWhen(false)] out FormulaProblem? problem)
    {
        ArgumentNullException.ThrowIfNull(fields);
        try
        {
            var reader = new FormulaReader(text ?? "", fields);
            var tree = reader.Read();
            formula = new(tree, reader.Used, fields.ToDictionary(field => field.Id, field => field.Type, StringComparer.Ordinal));
            problem = null;
            return true;
        }
        catch (FormulaStop stop)
        {
            formula = null;
            problem = stop.Problem;
            return false;
        }
    }

    /// <summary>Works it out for one record.</summary>
    /// <param name="values">The values by the id of their field. What is missing counts as empty. Numbers of every type, text, bool, and days as DateOnly or DateTime.</param>
    /// <param name="today">What TODAY() gives. Take it from the time zone of the company, not from that of the server.</param>
    /// <exception cref="ArgumentException">A value is not of the kind of its field.</exception>
    public FormulaResult Evaluate(IReadOnlyDictionary<string, object?> values, DateOnly today)
    {
        ArgumentNullException.ThrowIfNull(values);
        var given = Fields.ToDictionary(id => id, id => Convert(id, types[id], values.GetValueOrDefault(id)), StringComparer.Ordinal);
        try
        {
            return new(tree.Run(new(given, today)), null);
        }
        catch (FormulaFailure failure)
        {
            return new(null, failure.Code);
        }
    }

    private static object? Convert(string id, FormulaType type, object? value) => (type, value) switch
    {
        (_, null) => null,
        (FormulaType.Number, decimal or int or long or short or byte or double or float) => ToNumber(id, value),
        (FormulaType.Text, string text) => text,
        (FormulaType.YesNo, bool yes) => yes,
        (FormulaType.Date, DateOnly day) => day,
        (FormulaType.Date, DateTime time) => DateOnly.FromDateTime(time),
        _ => throw new ArgumentException($"The value of \"{id}\" is {value.GetType().Name}, and the field is {type}.", nameof(value)),
    };

    private static decimal ToNumber(string id, object value)
    {
        try
        {
            return System.Convert.ToDecimal(value, CultureInfo.InvariantCulture);
        }
        catch (OverflowException error)
        {
            throw new ArgumentException($"The value of \"{id}\" is too large.", nameof(value), error);
        }
    }
}
