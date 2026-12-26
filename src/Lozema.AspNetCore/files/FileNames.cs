using System.Buffers;
using System.Diagnostics.CodeAnalysis;
using System.Text;

namespace Lozema.AspNetCore.Files;

/// <summary>Which names a folder or file may have.</summary>
public static class FileNames
{
    public const int MaxLength = 200;

    /* The signs that systems keep for paths, and those that turn the direction of a name around, so that "gpj.exe" would read as a picture. */
    private static readonly SearchValues<char> Refused = SearchValues.Create("/\\:*?\"<>|\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069");

    /// <summary>The name as it is kept: without spaces around it, and with each letter written in one way.</summary>
    public static bool TryRead(string? text, [NotNullWhen(true)] out string? name)
    {
        name = null;
        if (string.IsNullOrWhiteSpace(text) || text.Length > MaxLength * 2 || !IsWellFormed(text))
            return false;
        var read = text.Trim().Normalize(NormalizationForm.FormC);
        if (read.Length > MaxLength || read.EndsWith('.') || read.AsSpan().ContainsAny(Refused) || read.Any(char.IsControl))
            return false;
        name = read;
        return true;
    }

    /// <summary>The first name of "Plan.pdf", "Plan (2).pdf", "Plan (3).pdf" for a number that counts from 1.</summary>
    public static string Numbered(string name, int number)
    {
        ArgumentNullException.ThrowIfNull(name);
        if (number == 1)
            return name;
        var ending = Path.GetExtension(name);
        var stem = name[..^ending.Length];
        var mark = $" ({number})";
        return $"{stem[..Math.Min(stem.Length, Math.Max(0, MaxLength - ending.Length - mark.Length))]}{mark}{ending}";
    }

    /// <summary>A new name keeps the ending: the content stays what it is, and whoever opens the file goes by its name.</summary>
    internal static string WithEndingOf(string name, StoredFile file)
    {
        var ending = file.IsFolder ? "" : Path.GetExtension(file.Name);
        return name.EndsWith(ending, StringComparison.OrdinalIgnoreCase) && name.Length > ending.Length ? name : name + ending;
    }

    /* Half of a pair of signs cannot be normalized. */
    private static bool IsWellFormed(string text)
    {
        for (var at = 0; at < text.Length; at++)
        {
            if (!char.IsSurrogate(text[at]))
                continue;
            if (at + 1 == text.Length || !char.IsSurrogatePair(text[at], text[at + 1]))
                return false;
            at++;
        }
        return true;
    }
}
