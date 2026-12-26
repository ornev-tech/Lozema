using System.Text.RegularExpressions;

namespace Lozema.Admin.Administration;

public static partial class UserNames
{
    /// <summary>Latin letters only, so that two names never look the same in different scripts.</summary>
    public static bool IsValid(string? name) => name is not null && name.Length <= 100 && Pattern().IsMatch(name);

    [GeneratedRegex(@"\A[A-Za-z][A-Za-z0-9._@-]*\z")]
    private static partial Regex Pattern();
}
