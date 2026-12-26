using System.Text.Json;

namespace Lozema.Modules;

/// <summary>What the application wants from a module.</summary>
public enum ModuleCallKind
{
    /// <summary>Draw a page.</summary>
    Page,
    /// <summary>Run an action.</summary>
    Action,
    /// <summary>Draw a part. The name is <c>&lt;place&gt;/&lt;name&gt;</c>.</summary>
    Part,
    /// <summary>Hear an event. The body is a <see cref="ModuleEvent"/>.</summary>
    Event,
    /// <summary>A step in the life of the module. The name is one of <see cref="ModuleSteps"/>.</summary>
    Step,
}

/// <summary>The steps in the life of a module.</summary>
public static class ModuleSteps
{
    /// <summary><see cref="LozemaModule.InstalledAsync"/>.</summary>
    public const string Installed = "installed";
    /// <summary><see cref="LozemaModule.UpdatedAsync"/>. <c>previous</c> in the query is the version before.</summary>
    public const string Updated = "updated";
    /// <summary><see cref="LozemaModule.ActivatedAsync"/>.</summary>
    public const string Activated = "activated";
    /// <summary><see cref="LozemaModule.CheckAsync"/>.</summary>
    public const string Check = "check";
    /// <summary><see cref="LozemaModule.DeactivatedAsync"/>.</summary>
    public const string Deactivated = "deactivated";
    /// <summary><see cref="LozemaModule.RemovingAsync"/>.</summary>
    public const string Removing = "removing";
}

/// <summary>One call to a module. It holds data only, so it can also be sent to a module in another process.</summary>
public sealed record ModuleCall(ModuleCallKind Kind, string Name, ModuleCaller Caller, int CompanyId, ModuleRequest Request)
{
    /// <summary>The values of features that are not the default, by key. The application puts them in, just before the call.</summary>
    public IReadOnlyDictionary<string, JsonElement>? Features { get; init; }
}

/// <summary>The answer to a call. A page and a part have a title and markup, an action has data.</summary>
public sealed record ModuleReply
{
    /// <summary>The title of a page or a part.</summary>
    public string? Title { get; init; }
    /// <summary>The markup of a page or a part.</summary>
    public string? Html { get; init; }
    /// <summary>The scripts of a page or a part.</summary>
    public IReadOnlyList<string> Scripts { get; init; } = [];
    /// <summary>The styles of a page or a part.</summary>
    public IReadOnlyList<string> Styles { get; init; } = [];
    /// <summary>The answer of an action.</summary>
    public JsonElement? Data { get; init; }
}

/// <summary>A page, action or part with the right it needs.</summary>
public sealed record ModuleEntry(string Name, string? Right);

/// <summary>Everything that a module offers and listens to.</summary>
public sealed record ModuleRegistration(IReadOnlyList<ModuleEntry> Pages, IReadOnlyList<ModuleEntry> Actions, IReadOnlyList<ModuleEntry> Parts, IReadOnlyList<string> Events)
{
    /// <summary>What does not fit the manifest, in English for the developer. The application asks this also about a module that it does not trust.</summary>
    public IEnumerable<string> Problems(ModuleManifest manifest)
    {
        ArgumentNullException.ThrowIfNull(manifest);
        foreach (var (kind, entries, isName) in new (string, IReadOnlyList<ModuleEntry>, Func<string, bool>)[]
        {
            ("page", Pages, ModuleManifest.IsPage),
            ("action", Actions, ModuleManifest.IsName),
            ("part", Parts, name => name.Split('/') is [var place, var own] && ModulePlaces.All.Contains(place) && ModuleManifest.IsName(own)),
        })
            foreach (var entry in entries)
            {
                if (entry.Name is null || !isName(entry.Name))
                    yield return $"{kind} \"{entry.Name}\": use small letters, digits and hyphens, and a place that exists.";
                if (entry.Right is not null && !manifest.Rights.Any(one => one.Key == entry.Right))
                    yield return $"{kind} \"{entry.Name}\": the right {entry.Right} is not in {ModuleManifest.FileName}.";
            }
        foreach (var line in manifest.Menu.Where(line => Find(ModuleCallKind.Page, line.Page) is null))
            yield return $"menu: there is no page \"{line.Page}\".";
        foreach (var name in Events)
            if (string.IsNullOrEmpty(name) || !name.Contains('/', StringComparison.Ordinal))
                yield return $"event \"{name}\": the name needs the core or a module in front, such as core/sales.order/*.";
            else if (!manifest.Access.Covers(manifest.Id, name))
                yield return $"event \"{name}\" is not in access.events of {ModuleManifest.FileName}.";
    }

    /// <summary>What a call of this kind may name, or null when there is no such page, action or part.</summary>
    public ModuleEntry? Find(ModuleCallKind kind, string name) => (kind switch
    {
        ModuleCallKind.Page => Pages,
        ModuleCallKind.Action => Actions,
        ModuleCallKind.Part => Parts,
        _ => [],
    }).FirstOrDefault(entry => entry.Name == name);

    /// <summary>Whether the module listens to an event.</summary>
    public bool Hears(string eventName) => Events.Any(pattern => Fits(pattern, eventName));

    /// <summary>Whether an event has the name that somebody listens to, which may end with <c>*</c>.</summary>
    public static bool Fits(string pattern, string eventName)
    {
        ArgumentNullException.ThrowIfNull(pattern);
        ArgumentNullException.ThrowIfNull(eventName);
        return pattern.EndsWith('*') ? eventName.StartsWith(pattern[..^1], StringComparison.Ordinal) : pattern == eventName;
    }
}
