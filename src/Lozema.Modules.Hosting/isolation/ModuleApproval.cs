using System.Text.Json;

namespace Lozema.Modules.Hosting;

/// <summary>What a module may use beside its own tables, pages and settings. Somebody sees this list and agrees to it before the module is installed.</summary>
/// <param name="IsInside">It runs inside the application and can do everything that the application can. Nothing else on this list limits it then.</param>
/// <param name="Network">The servers it talks to.</param>
/// <param name="Events">The events of the core and of other modules that it hears.</param>
public sealed record ModuleApproval(bool IsInside, IReadOnlyList<string> Network, IReadOnlyList<string> Events)
{
    public static ModuleApproval Of(ModuleManifest module, bool isIsolated)
    {
        ArgumentNullException.ThrowIfNull(module);
        return new(!isIsolated, [.. module.Access.Network.Select(one => one.Host).Order(StringComparer.Ordinal)], [.. module.Access.Events.Distinct().Order(StringComparer.Ordinal)]);
    }

    /// <summary>What the other one has and this one has not, in words for the log. Empty when nobody has to agree again.</summary>
    public IReadOnlyList<string> Missing(ModuleApproval other)
    {
        ArgumentNullException.ThrowIfNull(other);
        return [.. other.IsInside && !IsInside ? ["the application"] : Array.Empty<string>(), .. other.Network.Except(Network), .. other.Events.Where(wanted => !Events.Any(one => ModuleRegistration.Fits(one, wanted)))];
    }

    /// <summary>The same list gives the same text, so a page can say what exactly the person agreed to.</summary>
    public string ToText() => JsonSerializer.Serialize(this, ModuleJson.Options);

    public static ModuleApproval FromText(string text) => JsonSerializer.Deserialize<ModuleApproval>(text, ModuleJson.Options)!;
}
