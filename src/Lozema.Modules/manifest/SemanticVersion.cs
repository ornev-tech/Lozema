using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>A version as semver.org 2.0 describes it, such as <c>1.4.0</c> or <c>2.0.0-beta.1</c>. Build data after a plus is not kept.</summary>
[JsonConverter(typeof(Converter))]
public sealed partial record SemanticVersion(int Major, int Minor, int Patch, string Prerelease = "") : IComparable<SemanticVersion>
{
    /// <summary>Whether it was given out before the version was finished.</summary>
    public bool IsPrerelease => Prerelease.Length > 0;

    /// <summary>Reads a version. Throws <see cref="FormatException"/> for anything else.</summary>
    public static SemanticVersion Parse(string text) =>
        TryParse(text, out var version) ? version : throw new FormatException($"\"{text}\" is not a version such as 1.4.0 or 2.0.0-beta.1.");

    /// <summary>Reads a version, or returns false.</summary>
    public static bool TryParse(string? text, [NotNullWhen(true)] out SemanticVersion? version)
    {
        version = null;
        var parts = Form().Match(text ?? "");
        if (!parts.Success || !Number(1, out var major) || !Number(2, out var minor) || !Number(3, out var patch))
            return false;
        version = new(major, minor, patch, parts.Groups[4].Value);
        return true;

        bool Number(int group, out int value) => int.TryParse(parts.Groups[group].ValueSpan, NumberStyles.None, CultureInfo.InvariantCulture, out value);
    }

    /// <summary>A version before its release is older than the release: 2.0.0-beta.1 comes before 2.0.0.</summary>
    public int CompareTo(SemanticVersion? other)
    {
        if (other is null)
            return 1;
        foreach (var difference in new[] { Major.CompareTo(other.Major), Minor.CompareTo(other.Minor), Patch.CompareTo(other.Patch) })
            if (difference != 0)
                return difference;
        if (!IsPrerelease || !other.IsPrerelease)
            return other.IsPrerelease.CompareTo(IsPrerelease);
        var (own, others) = (Prerelease.Split('.'), other.Prerelease.Split('.'));
        for (var i = 0; i < Math.Min(own.Length, others.Length); i++)
            if (ComparePart(own[i], others[i]) is not 0 and var difference)
                return difference;
        return own.Length.CompareTo(others.Length);
    }

    /// <summary>Numbers compare as numbers and come before words.</summary>
    private static int ComparePart(string one, string two)
    {
        var (isNumber, isOtherNumber) = (one.All(char.IsAsciiDigit), two.All(char.IsAsciiDigit));
        return (isNumber, isOtherNumber) switch
        {
            (true, true) => one.Length != two.Length ? one.Length.CompareTo(two.Length) : string.CompareOrdinal(one, two),
            (true, false) => -1,
            (false, true) => 1,
            _ => string.CompareOrdinal(one, two),
        };
    }

    /// <summary>Whether the left version is older.</summary>
    public static bool operator <(SemanticVersion left, SemanticVersion right) => Compare(left, right) < 0;
    /// <summary>Whether the left version is newer.</summary>
    public static bool operator >(SemanticVersion left, SemanticVersion right) => Compare(left, right) > 0;
    /// <summary>Whether the left version is older or the same.</summary>
    public static bool operator <=(SemanticVersion left, SemanticVersion right) => Compare(left, right) <= 0;
    /// <summary>Whether the left version is newer or the same.</summary>
    public static bool operator >=(SemanticVersion left, SemanticVersion right) => Compare(left, right) >= 0;

    private static int Compare(SemanticVersion left, SemanticVersion right)
    {
        ArgumentNullException.ThrowIfNull(left);
        return left.CompareTo(right);
    }

    /// <inheritdoc/>
    public override string ToString() => string.Create(CultureInfo.InvariantCulture, $"{Major}.{Minor}.{Patch}{(IsPrerelease ? "-" + Prerelease : "")}");

    [GeneratedRegex(@"\A(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-((?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+[0-9A-Za-z.-]+)?\z")]
    private static partial Regex Form();

    private sealed class Converter : JsonConverter<SemanticVersion>
    {
        public override SemanticVersion Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
            TryParse(reader.TokenType == JsonTokenType.String ? reader.GetString() : null, out var version) ? version : throw new JsonException($"\"{(reader.TokenType == JsonTokenType.String ? reader.GetString() : "")}\" is not a version such as 1.4.0.");

        public override void Write(Utf8JsonWriter writer, SemanticVersion value, JsonSerializerOptions options) => writer.WriteStringValue(value.ToString());
    }
}
