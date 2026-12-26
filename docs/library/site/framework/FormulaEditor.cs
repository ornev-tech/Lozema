using Lozema.AspNetCore.Formulas;
using Serenity.ComponentModel;
using Serenity.Services;

namespace Shop;

/// <summary>The formula is stored as text. The page of the form can put the React editor in its place.</summary>
[FormScript("Shop.FormulaEditorExample")]
public class FormulaEditorForm
{
    [DisplayText("معادلة الإجمالي" /* Formula of the total */), TextAreaEditor(Rows = 3), MaxLength(2000), CssClass("lz-ltr")]
    public string? Formula { get; set; }

    /// <summary>All that a formula may read. Give the editor the same list.</summary>
    private static readonly FormulaField[] Fields = [new("price", FormulaType.Number), new("count", FormulaType.Number)];

    /// <summary>Before saving: the page has checked it, and the server does not rely on that.</summary>
    public static void Check(string? text)
    {
        if (!Lozema.AspNetCore.Formulas.Formula.TryRead(text, Fields, out var formula, out var problem))
            throw new ValidationError("Formula", $"{problem.Code} {problem.From}");
        if (formula.Type != FormulaType.Number)
            throw new ValidationError("Formula", "The result has to be a number.");
    }

    /// <summary>The total of one order, or nothing where the formula has no result for it.</summary>
    public static decimal? Total(string text, decimal price, int count, DateOnly today) =>
        Lozema.AspNetCore.Formulas.Formula.TryRead(text, Fields, out var formula, out _)
            ? formula.Evaluate(new Dictionary<string, object?> { ["price"] = price, ["count"] = count }, today).Value as decimal?
            : null;
}
