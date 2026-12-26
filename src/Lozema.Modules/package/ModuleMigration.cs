using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>One numbered change of the module's tables, with the way back.</summary>
/// <param name="Checksum">Of the way forward. A migration that ran somewhere must never change again.</param>
public sealed partial record ModuleMigration(int Number, string Name, string Up, string Down, string Checksum)
{
    /// <summary>
    /// Finds the pairs <c>migrations/0001_create.up.sql</c> and <c>migrations/0001_create.down.sql</c>. They are numbered from 1 without a gap.
    /// </summary>
    public static IReadOnlyList<ModuleMigration> From(IReadOnlyDictionary<string, byte[]> files, ICollection<string> problems)
    {
        ArgumentNullException.ThrowIfNull(files);
        ArgumentNullException.ThrowIfNull(problems);
        var found = new List<ModuleMigration>();
        foreach (var path in files.Keys.Where(path => path.StartsWith("migrations/", StringComparison.Ordinal)).Order(StringComparer.Ordinal))
        {
            var match = FileForm().Match(path);
            if (!match.Success)
            {
                problems.Add($"{path}: the name must look like migrations/0001_create.up.sql.");
                continue;
            }
            var other = $"migrations/{match.Groups[1].Value}_{match.Groups[2].Value}.{(match.Groups[3].Value == "up" ? "down" : "up")}.sql";
            if (!files.TryGetValue(other, out var down))
                problems.Add($"{path}: {other} is missing.");
            else if (match.Groups[3].Value == "up")
                found.Add(new(int.Parse(match.Groups[1].ValueSpan, CultureInfo.InvariantCulture), match.Groups[2].Value, Encoding.UTF8.GetString(files[path]),
                    Encoding.UTF8.GetString(down), Convert.ToHexStringLower(SHA256.HashData(files[path]))));
        }
        for (var i = 0; i < found.Count; i++)
            if (found[i].Number != i + 1)
            {
                problems.Add($"migrations: number {i + 1} is missing or stands there twice.");
                break;
            }
        return found;
    }

    [GeneratedRegex(@"\Amigrations/([0-9]{4})_([a-z0-9_]{1,60})\.(up|down)\.sql\z")]
    private static partial Regex FileForm();
}
