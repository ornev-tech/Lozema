using System.Text.RegularExpressions;

namespace Lozema.Admin.Tasks;

/// <summary>One condition. Any of its values is enough, and every condition has to hold.</summary>
/// <param name="Values">The key of a word that the field knows, or what was typed.</param>
public sealed record TaskTerm(TaskSearchField Field, IReadOnlyList<TaskTermValue> Values);

/// <param name="Word">The key of the word, or null for a value that is free.</param>
public sealed record TaskTermValue(string Typed, string? Word);

public enum TaskQueryProblemKind { Field, Value, Missing }

/// <param name="Part">What was typed and is not understood.</param>
public sealed record TaskQueryProblem(TaskQueryProblemKind Kind, string Part, TaskSearchField? Field);

/// <summary>
/// Reads what a person typed: <c>status:open priority:high,urgent project:"الموقع الجديد" عقد</c>. All other words are searched for as usual.
/// It takes the same steps as query.ts of the component library, which offers suggestions while somebody types; the server decides.
/// </summary>
public sealed partial record TaskQuery(string Text, IReadOnlyList<TaskTerm> Terms, IReadOnlyList<TaskQueryProblem> Problems)
{
    public const int Longest = 500, MostValues = 20;

    public static TaskQuery Read(string? typed, IReadOnlyList<TaskSearchField> fields)
    {
        ArgumentNullException.ThrowIfNull(fields);
        var (words, terms, problems) = (new List<string>(), new List<TaskTerm>(), new List<TaskQueryProblem>());
        var rest = (typed ?? "").Trim();
        while (rest.Length > 0)
        {
            var start = Condition().Match(rest);
            var field = start.Success ? Named(start.Groups["name"].Value, fields) : null;
            int length;
            if (field is not null)
            {
                var from = start.Length;
                if (start.Groups["sign"].Value is not (":" or "="))
                {
                    problems.Add(new(TaskQueryProblemKind.Value, start.Groups["sign"].Value, field));
                    length = from;
                }
                else
                {
                    var (values, problem, read) = Values(field, rest[from..]);
                    length = from + read;
                    if (problem is not null)
                        problems.Add(problem);
                    else
                        terms.Add(new(field, values));
                }
            }
            else
            {
                var quoted = Quoted().Match(rest);
                var word = quoted.Success ? quoted.Value : Word().Match(rest).Value;
                length = word.Length;
                // 10:30 is a time, and every other name in front of a sign was meant as a condition.
                if (!quoted.Success && Name().Match(word) is { Success: true } name)
                    problems.Add(new(TaskQueryProblemKind.Field, name.Groups[1].Value, null));
                else if ((quoted.Success ? quoted.Groups[1].Value : word) is { Length: > 0 } text)
                    words.Add(text);
            }
            rest = rest[length..].TrimStart();
        }
        return new(string.Join(' ', words).Trim(), terms, problems);
    }

    private static TaskSearchField? Named(string name, IReadOnlyList<TaskSearchField> fields)
    {
        var plain = PlainWords.Of(name);
        return plain.Length == 0 ? null : fields.FirstOrDefault(field => field.Name.Is(plain));
    }

    private static (List<TaskTermValue> Values, TaskQueryProblem? Problem, int Length) Values(TaskSearchField field, string rest)
    {
        var values = new List<TaskTermValue>();
        for (var at = 0; ;)
        {
            var left = rest[at..];
            var quoted = Quoted().Match(left);
            var (typed, length, word) = quoted.Success ? (quoted.Groups[1].Value.Trim(), quoted.Length, WordOf(field, quoted.Groups[1].Value))
                : KnownAtStart(field, left) is { } known ? (left[..known.Length], known.Length, known.Word)
                : (UpToComma().Match(left).Value, UpToComma().Match(left).Length, null);
            if (typed.Length == 0 || (word is null && !field.IsFree) || values.Count == MostValues)
                return (values, new(typed.Length == 0 ? TaskQueryProblemKind.Missing : TaskQueryProblemKind.Value, typed, field), at + length);
            if (!values.Exists(one => word is null ? one.Typed == typed : one.Word == word.Id))
                values.Add(new(typed, word?.Id));
            at += length;
            var comma = Comma().Match(rest[at..]);
            if (!comma.Success)
                return (values, null, at);
            at += comma.Length;
        }
    }

    private static TaskWord? WordOf(TaskSearchField field, string typed)
    {
        var plain = PlainWords.Of(typed);
        return field.Takes.FirstOrDefault(word => word.Is(plain));
    }

    /// <summary>The longest known value at the start, because one such as "in progress" has several words.</summary>
    private static (TaskWord Word, int Length)? KnownAtStart(TaskSearchField field, string rest)
    {
        foreach (var end in Word().Matches(BeforeComma().Match(rest).Value).Select(word => word.Index + word.Length).Reverse())
            if (WordOf(field, rest[..end]) is { } known)
                return (known, end);
        return null;
    }

    [GeneratedRegex("""^(?<name>[^:=<>"“”«»]+?)\s*(?<sign>>=|<=|[:=<>])\s*""")]
    private static partial Regex Condition();
    [GeneratedRegex("""^["“”«»]([^"“”«»]*)(?:["“”«»]|$)""")]
    private static partial Regex Quoted();
    [GeneratedRegex(@"\S+")]
    private static partial Regex Word();
    [GeneratedRegex(@"^([^:=<>\d]+)(?:>=|<=|[:=<>])")]
    private static partial Regex Name();
    [GeneratedRegex(@"^[^\s,،]*")]
    private static partial Regex UpToComma();
    [GeneratedRegex("""^[^,،"“”«»]*""")]
    private static partial Regex BeforeComma();
    [GeneratedRegex(@"^\s*[,،]\s*")]
    private static partial Regex Comma();
}
