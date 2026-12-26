using System.Globalization;
using System.Text.RegularExpressions;

namespace Lozema.AspNetCore.Formulas;

/// <summary>
/// Reads a formula into a tree and checks the kinds of all values before anything is worked out. It takes the same steps as
/// src/Lozema.React/formula/language.ts. The tree holds only what stands in this file and in FormulaFunctions: no code is made or
/// compiled, no member is looked up by name, and there are no loops, so a formula can neither reach anything nor run for long.
/// </summary>
internal sealed partial class FormulaReader
{
    private const int MostLetters = 2000, Deepest = 50, LongestText = 10_000;

    private readonly record struct Token(string Kind, string Text, int From, int To);

    private readonly Dictionary<string, FormulaType> types;
    private readonly List<Token> tokens = [];
    private readonly int end;
    private int at, depth;

    public HashSet<string> Used { get; } = new(StringComparer.Ordinal);

    public FormulaReader(string formula, IEnumerable<FormulaField> fields)
    {
        types = fields.ToDictionary(field => field.Id, field => field.Type, StringComparer.Ordinal);
        end = formula.Length;
        if (formula.Length > MostLetters) throw new FormulaStop("long", MostLetters, formula.Length);
        foreach (Match match in Tokens().Matches(formula))
        {
            var kind = match.Groups.Values.Skip(1).First(group => group.Success).Name;
            if (kind == "space") continue;
            var token = new Token(kind, match.Value, match.Index, match.Index + match.Length);
            tokens.Add(token);
        }
        if (tokens.Count == 0) throw new FormulaStop("empty", end, end);
        foreach (var token in tokens)
        {
            if (token.Kind == "wrong") throw Stop("character", token);
            /* Quotes come in pairs, also those that stand for one inside. */
            if (token.Kind == "text" && token.Text.Count(letter => letter == '"') % 2 != 0) throw Stop("quote", token);
            if (token.Kind == "field" && !token.Text.EndsWith(']')) throw Stop("bracket", token);
        }
    }

    [GeneratedRegex("""(?<space>\s+)|(?<number>[0-9]+(?:\.[0-9]+)?)|(?<text>"(?:[^"]|"")*(?:"|\z))|(?<field>\[[^\[\]]*\]?)|(?<name>[A-Za-z][A-Za-z0-9]*)|(?<sign><=|>=|<>|[-+*/&=<>(),;])|(?<wrong>[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S])""", RegexOptions.CultureInvariant | RegexOptions.NonBacktracking)]
    private static partial Regex Tokens();

    public FormulaNode Read()
    {
        var tree = Comparison();
        return at < tokens.Count ? throw Stop("extra", tokens[at]) : tree;
    }

    private static FormulaStop Stop(string code, Token token) => new(code, token.From, token.To);

    private static void Want(FormulaNode node, FormulaType type)
    {
        if (node.Type != type) throw new FormulaStop("type", node.From, node.To);
    }

    private bool IsSign(params ReadOnlySpan<string> signs) => at < tokens.Count && tokens[at].Kind == "sign" && signs.Contains(tokens[at].Text);

    private void Deeper()
    {
        if (++depth > Deepest) throw at < tokens.Count ? Stop("deep", tokens[at]) : new FormulaStop("deep", end, end);
    }

    private FormulaNode Comparison()
    {
        Deeper();
        var a = Joined();
        var result = a;
        if (IsSign("=", "<>", "<", "<=", ">", ">="))
        {
            var sign = tokens[at++].Text;
            var b = Joined();
            Want(b, a.Type);
            if (sign is not ("=" or "<>") && a.Type is not (FormulaType.Number or FormulaType.Date)) throw new FormulaStop("type", a.From, a.To);
            result = new(FormulaType.YesNo, a.From, b.To, values => Compare(sign, a.Run(values), b.Run(values)));
        }
        depth--;
        return result;
    }

    private static bool? Compare(string sign, object? a, object? b)
    {
        if (sign is "=" or "<>") return Equals(a, b) == (sign == "=");
        if (a is null || b is null) return null;
        var order = ((IComparable)a).CompareTo(b);
        return sign switch { "<" => order < 0, "<=" => order <= 0, ">" => order > 0, _ => order >= 0 };
    }

    private FormulaNode Joined()
    {
        List<FormulaNode> parts = [Sums()];
        while (IsSign("&"))
        {
            at++;
            parts.Add(Sums());
        }
        return parts.Count == 1 ? parts[0] : new(FormulaType.Text, parts[0].From, parts[^1].To, values =>
        {
            var text = string.Concat(parts.Select(part => TextOf(part.Run(values))));
            return text.Length <= LongestText ? text : throw new FormulaFailure("large");
        });
    }

    /// <summary>At most ten digits after the point, and always the same in every language.</summary>
    private static string TextOf(object? value) => value switch
    {
        null => "",
        decimal number => Math.Round(number, 10, MidpointRounding.AwayFromZero).ToString("0.##########", CultureInfo.InvariantCulture),
        bool yes => yes ? "TRUE" : "FALSE",
        DateOnly day => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        _ => (string)value,
    };

    private FormulaNode Sums() => Chain(Products, "+", "-");

    private FormulaNode Products() => Chain(Signed, "*", "/");

    private FormulaNode Chain(Func<FormulaNode> next, string one, string other)
    {
        var left = next();
        while (IsSign(one, other))
        {
            var sign = tokens[at++].Text;
            var (a, b) = (left, next());
            Want(a, FormulaType.Number);
            Want(b, FormulaType.Number);
            left = new(FormulaType.Number, a.From, b.To, values => a.Run(values) is decimal first && b.Run(values) is decimal second ? Calculate(sign, first, second) : null);
        }
        return left;
    }

    private static decimal Calculate(string sign, decimal a, decimal b)
    {
        if (sign == "/" && b == 0) throw new FormulaFailure("zero");
        return FormulaFunctions.Checked(() => sign switch { "+" => a + b, "-" => a - b, "*" => a * b, _ => a / b });
    }

    private FormulaNode Signed()
    {
        if (!IsSign("-", "+")) return Single();
        var sign = tokens[at];
        if (++depth > Deepest) throw Stop("deep", sign);
        at++;
        var node = Signed();
        depth--;
        Want(node, FormulaType.Number);
        return new(FormulaType.Number, sign.From, node.To, values => node.Run(values) is decimal value ? (sign.Text == "-" ? -value : value) : null);
    }

    private FormulaNode Single()
    {
        if (at >= tokens.Count) throw new FormulaStop("missing", end, end);
        var token = tokens[at++];
        switch (token.Kind)
        {
            case "number":
                if (!decimal.TryParse(token.Text, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var number) || number > FormulaFunctions.Largest) throw Stop("long", token);
                return new(FormulaType.Number, token.From, token.To, _ => number);
            case "text":
                var text = token.Text[1..^1].Replace("\"\"", "\"", StringComparison.Ordinal);
                return new(FormulaType.Text, token.From, token.To, _ => text);
            case "field":
                var id = token.Text[1..^1];
                if (!types.TryGetValue(id, out var type)) throw Stop("field", token);
                Used.Add(id);
                return new(type, token.From, token.To, values => values.Fields.GetValueOrDefault(id));
            case "name":
                var isYes = token.Text.Equals("TRUE", StringComparison.OrdinalIgnoreCase);
                if ((isYes || token.Text.Equals("FALSE", StringComparison.OrdinalIgnoreCase)) && !IsSign("(")) return new(FormulaType.YesNo, token.From, token.To, _ => isYes);
                return Call(token);
        }
        if (token.Text != "(") throw Stop("missing", token);
        var inside = Comparison();
        return inside with { From = token.From, To = Close(token).To };
    }

    private Token Close(Token opened)
    {
        if (!IsSign(")")) throw at < tokens.Count ? Stop("extra", tokens[at]) : Stop("close", opened);
        return tokens[at++];
    }

    private FormulaNode Call(Token name)
    {
        if (!FormulaFunctions.ByName.TryGetValue(name.Text, out var function)) throw Stop("function", name);
        if (!IsSign("(")) throw Stop("missing", name);
        at++;
        List<FormulaNode> given = [];
        if (!IsSign(")"))
        {
            given.Add(Comparison());
            while (IsSign(",", ";"))
            {
                at++;
                given.Add(Comparison());
            }
        }
        var to = Close(name).To;
        if (given.Count < function.Least || (!function.Many && given.Count > function.Takes.Length)) throw new FormulaStop("arguments", name.From, to);
        FormulaType? same = null;
        for (var index = 0; index < given.Count; index++)
        {
            var kind = function.Takes[Math.Min(index, function.Takes.Length - 1)];
            if (kind == "Same") Want(given[index], same ??= given[index].Type);
            else if (kind != "Any") Want(given[index], Enum.Parse<FormulaType>(kind));
        }
        var type = function.Gives == "Same" ? same!.Value : Enum.Parse<FormulaType>(function.Gives);
        /* Only the branch that counts is worked out, so IF can keep a formula from dividing by zero. */
        if (function.Name == "IF") return new(type, name.From, to, values => given[0].Run(values) is true ? given[1].Run(values) : given.Count > 2 ? given[2].Run(values) : null);
        return new(type, name.From, to, values => function.Run([.. given.Select(node => node.Run(values))], values.Today));
    }
}
