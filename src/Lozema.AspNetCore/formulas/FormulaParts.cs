namespace Lozema.AspNetCore.Formulas;

/// <summary>The kinds of values that a formula knows.</summary>
public enum FormulaType
{
    /// <summary>A decimal number.</summary>
    Number,
    /// <summary>Text.</summary>
    Text,
    /// <summary>True or false.</summary>
    YesNo,
    /// <summary>A day without a time.</summary>
    Date,
}

/// <summary>A value that a formula may read. What is not in the list cannot be read, whatever the formula says.</summary>
/// <param name="Id">As it stands in the formula, between square brackets.</param>
/// <param name="Type">Its kind.</param>
public sealed record FormulaField(string Id, FormulaType Type);

/// <summary>Why a formula was refused. The codes are those of the editor, which has the words for them.</summary>
/// <param name="Code">empty, long, deep, character, quote, bracket, field, function, missing, close, extra, arguments or type.</param>
/// <param name="From">The first letter of the place, from 0.</param>
/// <param name="To">The letter after it.</param>
public sealed record FormulaProblem(string Code, int From, int To);

/// <summary>What came out for one set of values.</summary>
/// <param name="Value">A decimal, a string, a bool, a DateOnly, or null when something needed was empty.</param>
/// <param name="Failure">zero, large or date when these values have no result, otherwise null.</param>
public sealed record FormulaResult(object? Value, string? Failure)
{
    /// <summary>False when these values have no result, such as after dividing by zero.</summary>
    public bool Succeeded => Failure is null;
}

internal sealed class FormulaStop(string code, int from, int to) : Exception(code)
{
    public FormulaProblem Problem { get; } = new(code, from, to);
}

internal sealed class FormulaFailure(string code) : Exception(code)
{
    public string Code { get; } = code;
}

internal sealed record FormulaNode(FormulaType Type, int From, int To, Func<FormulaValues, object?> Run);

internal sealed record FormulaValues(IReadOnlyDictionary<string, object?> Fields, DateOnly Today);
