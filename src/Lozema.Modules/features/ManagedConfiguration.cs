using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Lozema.Modules;

/// <summary>One value for the companies that all conditions fit. A condition that is missing fits everybody.</summary>
/// <param name="Value">Must fit the kind of the feature, or the rule counts as absent.</param>
public sealed record FeatureRule(JsonElement Value)
{
    /// <summary>For these companies of the installation. Together with <see cref="Groups"/> it is enough to be in one of both.</summary>
    public IReadOnlyList<int>? Companies { get; init; }
    /// <summary>For the companies in these groups, such as <c>beta</c>.</summary>
    public IReadOnlyList<string>? Groups { get; init; }
    /// <summary>For so many of a hundred companies. A company that has it keeps it when the number grows.</summary>
    public int? Percent { get; init; }
    /// <summary>From this moment on.</summary>
    public DateTimeOffset? From { get; init; }
    /// <summary>Before this moment.</summary>
    public DateTimeOffset? Until { get; init; }
}

/// <summary>What the publisher says about one feature of one of its modules.</summary>
public sealed record ManagedFeature(string Module, string Feature)
{
    /// <summary>The value for everybody whom no rule fits. The default of the manifest without it.</summary>
    public JsonElement? Value { get; init; }
    /// <summary>The first one that fits counts.</summary>
    public IReadOnlyList<FeatureRule> Rules { get; init; } = [];
    /// <summary>Off at once, whatever else stands here: a switch is off, and anything else has the default of the manifest. It stays so after <see cref="ManagedConfiguration.Expires"/>.</summary>
    public bool IsDisabled { get; init; }
}

/// <summary>Where the value of a feature comes from.</summary>
public enum FeatureSource
{
    /// <summary>From the manifest.</summary>
    Default,
    /// <summary>The publisher set it for everybody in this installation.</summary>
    Everybody,
    /// <summary>A rule of the publisher fits this company.</summary>
    Rule,
    /// <summary>The publisher switched it off in an emergency.</summary>
    Disabled,
}

/// <summary>
/// The values that a publisher gives the features of its own modules in one installation, as a signed file. It holds values only, never code, and an
/// application takes it only when its settings name the publisher, the key and the installation. It can name nothing but features that a manifest
/// declares, so it reaches neither the application itself nor the modules of others.
/// </summary>
/// <param name="Kind">Always <see cref="FileKind"/>, so that a signature for something else never counts for this.</param>
/// <param name="Installation">The one that it is for.</param>
/// <param name="Version">Grows with every change. An application never goes to a smaller one.</param>
public sealed record ManagedConfiguration(string Kind, string Installation, long Version, DateTimeOffset Created)
{
    /// <summary>What <see cref="Kind"/> says.</summary>
    public const string FileKind = "lozema-configuration-1";
    /// <summary>The largest file that is read, in bytes.</summary>
    public const int LargestFile = 1_000_000;
    private const int MostFeatures = 2000;

    /// <summary>
    /// After this moment only the features that were switched off in an emergency keep their value, and all others have their default. Without it the
    /// configuration stays as long as no newer one comes, also without any connection.
    /// </summary>
    public DateTimeOffset? Expires { get; init; }
    /// <summary>What changed, for the administrators of the installation.</summary>
    public ModuleText? Notes { get; init; }
    /// <summary>The older version whose values it brings back.</summary>
    public long? Restores { get; init; }
    /// <summary>Companies of the installation by the names that rules use.</summary>
    public IReadOnlyDictionary<string, IReadOnlyList<int>> Groups { get; init; } = new Dictionary<string, IReadOnlyList<int>>();
    /// <summary>The features. One that is missing has its default.</summary>
    public IReadOnlyList<ManagedFeature> Features { get; init; } = [];

    /// <summary>A new one for an installation.</summary>
    public static ManagedConfiguration For(string installation, long version, DateTimeOffset created) => new(FileKind, installation, version, created);

    /// <summary>Signs it.</summary>
    public byte[] ToArray(string privatePem)
    {
        var problems = Problems().ToList();
        return problems.Count == 0 ? SignedFile.Write(this, privatePem) : throw new ModulePackageException(problems);
    }

    /// <summary>Reads one that the holder of this key signed for this installation. Throws <see cref="ModulePackageException"/> for any other.</summary>
    public static ManagedConfiguration Read(ReadOnlySpan<byte> file, string publicPem, string installation)
    {
        var read = SignedFile.Read<ManagedConfiguration>(file, publicPem, "configuration", LargestFile);
        var problems = read.Problems().ToList();
        if (problems.Count > 0)
            throw new ModulePackageException(problems);
        return read.Installation == installation ? read : throw new ModulePackageException("The configuration is for another installation.");
    }

    /// <summary>The value of a feature for a company, and where it comes from. The same question always has the same answer, on every server.</summary>
    public (JsonElement Value, FeatureSource Source) ValueOf(string moduleId, ModuleFeature feature, int companyId, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(feature);
        if (Features.FirstOrDefault(one => one.Module == moduleId && one.Feature == feature.Key) is not { } managed)
            return (feature.Default, FeatureSource.Default);
        if (managed.IsDisabled)
            return (feature.Kind == ModuleFeatureKind.Switch ? Off : feature.Default, FeatureSource.Disabled);
        if (now >= Expires)
            return (feature.Default, FeatureSource.Default);
        if (managed.Rules.FirstOrDefault(rule => feature.Fits(rule.Value) && IsFor(rule, managed, companyId, now)) is { } found)
            return (found.Value, FeatureSource.Rule);
        return managed.Value is { } value && feature.Fits(value) ? (value, FeatureSource.Everybody) : (feature.Default, FeatureSource.Default);
    }

    private bool IsFor(FeatureRule rule, ManagedFeature managed, int companyId, DateTimeOffset now) =>
        !(now < rule.From) && !(now >= rule.Until)
        && ((rule.Companies is null && rule.Groups is null) || rule.Companies?.Contains(companyId) == true || rule.Groups?.Any(name => Groups.TryGetValue(name, out var group) && group.Contains(companyId)) == true)
        && (rule.Percent is not { } percent || PlaceOf(managed, companyId) < percent);

    /// <summary>0 to 99, another one for each feature, so that not always the same companies come first.</summary>
    private int PlaceOf(ManagedFeature managed, int companyId) =>
        (int)(BinaryPrimitives.ReadUInt32BigEndian(SHA256.HashData(Encoding.UTF8.GetBytes($"{managed.Module}/{managed.Feature}/{Installation}/{companyId}"))) % 100);

    private static JsonElement Off { get; } = JsonSerializer.SerializeToElement(false);

    private IEnumerable<string> Problems()
    {
        if (Kind != FileKind)
            yield return "This is not a configuration that this version can read.";
        if (!IsInstallation(Installation))
            yield return "The installation needs a name of 8 to 100 letters, digits and hyphens.";
        if (Version < 1)
            yield return "The version must be 1 or more.";
        if (Features is null || Groups is null || Features.Count > MostFeatures || Features.Any(one => one?.Rules is null || one.Rules.Any(rule => rule is null)) || Groups.Values.Any(group => group is null))
        {
            yield return $"The configuration needs groups and at most {MostFeatures} features.";
            yield break;
        }
        if (Features.Select(one => (one.Module, one.Feature)).Distinct().Count() != Features.Count)
            yield return "A feature stands there twice.";
        foreach (var one in Features)
        {
            // An id always has the name of a publisher in front, so nothing here can mean the application itself.
            if (!ModuleManifest.IsId(one.Module) || !ModuleFeature.IsKey(one.Feature))
                yield return $"\"{one.Module}/{one.Feature}\" is not the feature of a module.";
            foreach (var rule in one.Rules)
            {
                if (rule.Percent is < 0 or > 100)
                    yield return $"{one.Module}/{one.Feature}: {rule.Percent} is not between 0 and 100.";
                if (rule.From >= rule.Until)
                    yield return $"{one.Module}/{one.Feature}: a rule ends before it begins.";
                foreach (var name in (rule.Groups ?? []).Where(name => !Groups.ContainsKey(name)))
                    yield return $"{one.Module}/{one.Feature}: there is no group \"{name}\".";
            }
        }
    }

    /// <summary>Whether a text can name an installation.</summary>
    public static bool IsInstallation(string? name) => name is { Length: >= 8 and <= 100 } && name.All(one => char.IsAsciiLetterOrDigit(one) || one == '-');
}
