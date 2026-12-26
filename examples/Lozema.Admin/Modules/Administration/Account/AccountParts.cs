namespace Lozema.Admin.Administration;

/// <summary>What the parts of the account pages show. The pages work without scripts.</summary>
/// <param name="Tone"><c>danger</c> or <c>success</c>.</param>
public sealed record AccountMessage(string Tone, string Text);

/// <param name="Id">Also the name that the form sends.</param>
/// <param name="DescribedBy">The id of the words that explain the field: the hint, or a text elsewhere on the page.</param>
public sealed record PasswordField(string Id, LocalText Label, string Autocomplete, LocalText? Hint = null, string? DescribedBy = null, bool Focus = false);
