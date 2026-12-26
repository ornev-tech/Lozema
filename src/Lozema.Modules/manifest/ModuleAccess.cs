using System.Text.RegularExpressions;

namespace Lozema.Modules;

/// <summary>A server on the internet that a module talks to.</summary>
/// <param name="Host">Its exact name, such as <c>api.example.com</c>. Only <c>https</c> on the usual port is possible.</param>
/// <param name="Reason">What the module sends or fetches there, for whoever decides about installing it.</param>
public sealed record ModuleWebAccess(string Host, ModuleText Reason);

/// <summary>
/// What a module needs beside its own tables, pages and settings, which it always has. Whoever installs it sees this list and agrees to it. A newer
/// version that needs more is not installed before somebody agreed again.
/// </summary>
public sealed partial record ModuleAccess
{
    /// <summary>Nothing.</summary>
    public static ModuleAccess None { get; } = new();

    /// <summary>The servers it talks to, through <see cref="IModuleContext.Network"/>.</summary>
    public IReadOnlyList<ModuleWebAccess> Network { get; init; } = [];
    /// <summary>The events of the core and of other modules that it hears, such as <c>core/sales.order/*</c>. Its own events need no line.</summary>
    public IReadOnlyList<string> Events { get; init; } = [];

    /// <summary>Whether this covers an event that a module wants to listen to.</summary>
    public bool Covers(string moduleId, string eventName)
    {
        ArgumentNullException.ThrowIfNull(eventName);
        return eventName.StartsWith(moduleId + "/", StringComparison.Ordinal) || Events.Any(one => ModuleRegistration.Fits(one, eventName));
    }

    /// <summary>What is wrong with it, in English for the developer.</summary>
    internal IEnumerable<string> Problems()
    {
        foreach (var one in Network)
        {
            if (!IsHost(one.Host))
                yield return $"access: \"{one.Host}\" must be the full name of one server in small letters, without https:// and without a port.";
            if (string.IsNullOrWhiteSpace(one.Reason?.Ar) || string.IsNullOrWhiteSpace(one.Reason.En))
                yield return $"access: {one.Host} needs a reason in \"ar\" and in \"en\".";
        }
        if (Network.Select(one => one.Host).Distinct().Count() != Network.Count)
            yield return "access: a server stands there twice.";
        foreach (var name in Events.Where(name => !EventForm().IsMatch(name)))
            yield return $"access: \"{name}\" is not the name of an event. It needs the core or a module in front, such as core/sales.order/*.";
    }

    /// <summary>Whether a text is the full name of one server. Addresses in numbers are none.</summary>
    public static bool IsHost(string? name) => name is { Length: <= 253 } && HostForm().IsMatch(name);

    [GeneratedRegex(@"\A([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])\z")]
    private static partial Regex HostForm();
    [GeneratedRegex(@"\A(core|[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+)/([a-z0-9][a-z0-9./-]{0,98})?\*?\z")]
    private static partial Regex EventForm();
}
