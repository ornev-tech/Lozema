using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>What the value of a feature is.</summary>
public enum ModuleFeatureKind
{
    /// <summary><c>true</c> or <c>false</c>.</summary>
    Switch,
    /// <summary>A number between two others.</summary>
    Number,
    /// <summary>A short text.</summary>
    Text,
    /// <summary>One of a few words.</summary>
    Choice,
}

/// <summary>
/// Something in a module that its publisher can switch, or a value that it can set, without a new version. The module must work with every value that
/// fits. Without a publisher who manages this installation the value is always <paramref name="Default"/>.
/// </summary>
/// <param name="Key">Small letters, digits and hyphens, such as <c>new-board</c>.</param>
/// <param name="Name">For the administrator, who sees every feature with its value.</param>
/// <param name="Default">The value when nobody says anything else.</param>
public sealed partial record ModuleFeature(string Key, ModuleFeatureKind Kind, ModuleText Name, JsonElement Default)
{
    /// <summary>The longest value of a <see cref="ModuleFeatureKind.Text"/>.</summary>
    public const int LongestText = 1000;

    /// <summary>For a number: the smallest one.</summary>
    public decimal? Least { get; init; }
    /// <summary>For a number: the largest one.</summary>
    public decimal? Most { get; init; }
    /// <summary>For a choice: the words.</summary>
    public IReadOnlyList<string>? Choices { get; init; }

    /// <summary>Whether a value can be one of this feature. Everything that comes from outside is asked this before a module sees it.</summary>
    public bool Fits(JsonElement value) => Kind switch
    {
        ModuleFeatureKind.Switch => value.ValueKind is JsonValueKind.True or JsonValueKind.False,
        ModuleFeatureKind.Number => value.ValueKind is JsonValueKind.Number && value.TryGetDecimal(out var number) && !(number < Least) && !(number > Most),
        ModuleFeatureKind.Text => value.ValueKind is JsonValueKind.String && value.GetString() is { Length: <= LongestText } text && !text.Any(one => char.IsControl(one) && one != '\n'),
        ModuleFeatureKind.Choice => value.ValueKind is JsonValueKind.String && (Choices ?? []).Contains(value.GetString()),
        _ => false,
    };

    /// <summary>Whether a text can be a key.</summary>
    public static bool IsKey(string? key) => key is { Length: <= 60 } && KeyForm().IsMatch(key);

    internal static IEnumerable<string> Problems(IReadOnlyList<ModuleFeature> features)
    {
        if (features.Count > 100)
            yield return "features: a module can have at most 100.";
        if (features.Select(one => one.Key).Distinct().Count() != features.Count)
            yield return "features: a key stands there twice.";
        foreach (var one in features)
        {
            if (!IsKey(one.Key))
                yield return $"features: \"{one.Key}\" must have small letters, digits and hyphens.";
            if (string.IsNullOrWhiteSpace(one.Name?.Ar) || string.IsNullOrWhiteSpace(one.Name.En))
                yield return $"features: {one.Key} needs a name in \"ar\" and in \"en\".";
            if (one.Kind != ModuleFeatureKind.Number && (one.Least ?? one.Most) is not null)
                yield return $"features: only a number has \"least\" and \"most\", and {one.Key} is none.";
            if (one.Kind == ModuleFeatureKind.Choice != one.Choices is { Count: > 1 })
                yield return $"features: a choice needs two or more \"choices\", and nothing else has them. Look at {one.Key}.";
            if (!one.Fits(one.Default))
                yield return $"features: the default of {one.Key} does not fit.";
        }
    }

    [GeneratedRegex(@"\A[a-z0-9]+(-[a-z0-9]+)*\z")]
    private static partial Regex KeyForm();
}

/// <summary>The features of a module with the values for one call. They do not change while the call runs.</summary>
/// <param name="manifest">Declares them.</param>
/// <param name="values">Values other than the defaults, by key.</param>
public sealed class ModuleFeatures(ModuleManifest manifest, IReadOnlyDictionary<string, JsonElement>? values)
{
    /// <summary>Whether a <see cref="ModuleFeatureKind.Switch"/> is on for the company of the call.</summary>
    public bool IsOn(string key) => Of(key, ModuleFeatureKind.Switch).GetBoolean();

    /// <summary>The value of a <see cref="ModuleFeatureKind.Number"/>.</summary>
    public decimal Number(string key) => Of(key, ModuleFeatureKind.Number).GetDecimal();

    /// <summary>The value of a <see cref="ModuleFeatureKind.Text"/> or a <see cref="ModuleFeatureKind.Choice"/>. It is text from outside: encode it like any other.</summary>
    public string Text(string key) => Of(key, ModuleFeatureKind.Text, ModuleFeatureKind.Choice).GetString()!;

    /// <summary>All values by key, for a script of the module.</summary>
    public JsonObject ToJson() => new(manifest.Features.Select(one => KeyValuePair.Create(one.Key, JsonSerializer.SerializeToNode(Value(one), ModuleJson.Options))));

    private JsonElement Of(string key, params ModuleFeatureKind[] kinds)
    {
        var feature = manifest.Features.FirstOrDefault(one => one.Key == key) ?? throw new ArgumentException($"The feature \"{key}\" is not in {ModuleManifest.FileName}.", nameof(key));
        return kinds.Contains(feature.Kind) ? Value(feature) : throw new ArgumentException($"The feature \"{key}\" is a {feature.Kind}.", nameof(key));
    }

    private JsonElement Value(ModuleFeature feature) => values is not null && values.TryGetValue(feature.Key, out var value) && feature.Fits(value) ? value : feature.Default;
}
