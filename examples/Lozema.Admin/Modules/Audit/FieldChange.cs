namespace Lozema.Admin.Audit;

/// <summary>
/// One field before and after a change. Texts, numbers and yes or no keep their JSON type, and dates are ISO texts, so a screen
/// formats them for its reader. A value that is left out was empty; for an entry with the action Insert there was no value before.
/// </summary>
public sealed class FieldChange
{
    public const string Text = "text";
    public const string Number = "number";
    public const string Date = "date";
    public const string YesNo = "yesNo";
    /// <summary>The field changed, and its values are secret.</summary>
    public const string Secret = "secret";

    public required string Field { get; init; }
    public string Type { get; init; } = Text;
    public object? Old { get; init; }
    public object? New { get; init; }
    /// <summary>What the value was called at that moment, when the value itself is a key.</summary>
    public string? OldText { get; init; }
    public string? NewText { get; init; }

    /// <summary>What was added to a list and what was taken from it, one change for each.</summary>
    public static IEnumerable<FieldChange> OfList(string field, IReadOnlyDictionary<string, string?> before, IReadOnlyDictionary<string, string?> after)
    {
        foreach (var (key, name) in before.Where(item => !after.ContainsKey(item.Key)))
            yield return new() { Field = field, Old = key, OldText = name };
        foreach (var (key, name) in after.Where(item => !before.ContainsKey(item.Key)))
            yield return new() { Field = field, New = key, NewText = name };
    }

    public static IEnumerable<FieldChange> OfList(string field, IEnumerable<string> before, IEnumerable<string> after) =>
        OfList(field, before.ToDictionary(key => key, _ => (string?)null), after.ToDictionary(key => key, _ => (string?)null));
}
