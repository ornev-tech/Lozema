using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>
/// The versions that something works with, in the form that npm uses: <c>^1.2.0</c> (the same first number), <c>~1.2.0</c> (the same
/// first two), <c>&gt;=1.2.0 &lt;2.0.0</c>, <c>1.2.0</c> (only this one), <c>*</c>, and several of them with <c>||</c> between.
/// </summary>
[JsonConverter(typeof(Converter))]
public sealed partial class VersionRange
{
    private readonly string text;
    private readonly List<List<Limit>> choices;

    private VersionRange(string text, List<List<Limit>> choices) => (this.text, this.choices) = (text, choices);

    /// <summary>Every version that is not a prerelease.</summary>
    public static VersionRange Any { get; } = Parse("*");

    /// <summary>Reads a range. Throws <see cref="FormatException"/> for anything else.</summary>
    public static VersionRange Parse(string text) => TryParse(text, out var range) ? range : throw new FormatException($"\"{text}\" is not a range of versions such as ^1.2.0.");

    /// <summary>Reads a range, or returns false.</summary>
    public static bool TryParse(string? text, [NotNullWhen(true)] out VersionRange? range)
    {
        range = null;
        if (string.IsNullOrWhiteSpace(text))
            return false;
        var choices = new List<List<Limit>>();
        foreach (var choice in text.Split("||"))
        {
            var limits = new List<Limit>();
            foreach (var part in choice.Split(' ', StringSplitOptions.RemoveEmptyEntries))
            {
                if (part == "*")
                {
                    limits.Add(new(">=", new(0, 0, 0)));
                    continue;
                }
                var match = Part().Match(part);
                if (!match.Success || !SemanticVersion.TryParse(match.Groups[2].Value, out var version))
                    return false;
                limits.AddRange(Limits(match.Groups[1].Value, version));
            }
            if (limits.Count == 0)
                return false;
            choices.Add(limits);
        }
        range = new(text.Trim(), choices);
        return true;
    }

    /// <summary>Whether the version is in the range. A prerelease is only when the range names a prerelease of the same version.</summary>
    public bool Contains(SemanticVersion version)
    {
        ArgumentNullException.ThrowIfNull(version);
        return choices.Exists(limits => limits.TrueForAll(limit => limit.Holds(version))
            && (!version.IsPrerelease || limits.Exists(limit => limit.Version.IsPrerelease && (limit.Version with { Prerelease = "" }) == (version with { Prerelease = "" }))));
    }

    /// <inheritdoc/>
    public override string ToString() => text;

    private static IEnumerable<Limit> Limits(string sign, SemanticVersion version) => sign switch
    {
        "^" => [new(">=", version), new("<", version switch
        {
            { Major: > 0 } => new(version.Major + 1, 0, 0),
            { Minor: > 0 } => new(0, version.Minor + 1, 0),
            _ => new(0, 0, version.Patch + 1),
        })],
        "~" => [new(">=", version), new("<", new(version.Major, version.Minor + 1, 0))],
        _ => [new(sign.Length == 0 ? "=" : sign, version)],
    };

    private sealed record Limit(string Sign, SemanticVersion Version)
    {
        public bool Holds(SemanticVersion version)
        {
            var difference = version.CompareTo(Version);
            return Sign switch { ">=" => difference >= 0, ">" => difference > 0, "<=" => difference <= 0, "<" => difference < 0, _ => difference == 0 };
        }
    }

    [GeneratedRegex(@"\A(\^|~|>=|<=|>|<|=|)([0-9].*)\z")]
    private static partial Regex Part();

    private sealed class Converter : JsonConverter<VersionRange>
    {
        public override VersionRange Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
            TryParse(reader.TokenType == JsonTokenType.String ? reader.GetString() : null, out var range) ? range : throw new JsonException($"\"{(reader.TokenType == JsonTokenType.String ? reader.GetString() : "")}\" is not a range of versions such as ^1.2.0.");

        public override void Write(Utf8JsonWriter writer, VersionRange value, JsonSerializerOptions options) => writer.WriteStringValue(value.ToString());
    }
}
