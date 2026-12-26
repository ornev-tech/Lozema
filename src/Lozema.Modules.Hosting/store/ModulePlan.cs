namespace Lozema.Modules.Hosting;

/// <summary>Finds out whether modules fit together, before anything is changed.</summary>
public static class ModulePlan
{
    /// <summary>Why this module cannot be installed, or take the place of its other version. Empty when it can.</summary>
    /// <param name="installed">The modules that are installed, each with its manifest.</param>
    public static IEnumerable<ModuleRefusalException> Obstacles(ModuleManifest module, SemanticVersion core, IReadOnlyDictionary<string, ModuleManifest> installed)
    {
        ArgumentNullException.ThrowIfNull(module);
        ArgumentNullException.ThrowIfNull(installed);
        if (!module.Core.Contains(core))
            yield return new(ModuleObstacles.Core, module.Core.ToString(), core.ToString());
        foreach (var (id, range) in module.Dependencies)
        {
            if (!installed.TryGetValue(id, out var other))
                yield return new(ModuleObstacles.MissingDependency, id, range.ToString());
            else if (!range.Contains(other.Version))
                yield return new(ModuleObstacles.DependencyVersion, id, range.ToString(), other.Version.ToString());
        }
        foreach (var other in installed.Values.Where(other => other.Id != module.Id))
            if (other.Dependencies.TryGetValue(module.Id, out var range) && !range.Contains(module.Version))
                yield return new(ModuleObstacles.NeededInOtherVersion, other.Id, range.ToString());
        var all = installed.Values.Where(other => other.Id != module.Id).Append(module).ToDictionary(one => one.Id);
        if (CircleFrom(module.Id, all) is { } circle)
            yield return new(ModuleObstacles.Circle, string.Join(" → ", circle));
    }

    /// <summary>The modules in an order in which each one comes after those that it needs.</summary>
    public static IReadOnlyList<ModuleManifest> InOrder(IEnumerable<ModuleManifest> modules)
    {
        var all = modules.ToDictionary(module => module.Id);
        var done = new List<ModuleManifest>();
        var seen = new HashSet<string>();
        foreach (var id in all.Keys.Order(StringComparer.Ordinal))
            Visit(id);
        return done;

        void Visit(string id)
        {
            if (!all.TryGetValue(id, out var module) || !seen.Add(id))
                return;
            foreach (var other in module.Dependencies.Keys.Order(StringComparer.Ordinal))
                Visit(other);
            done.Add(module);
        }
    }

    private static List<string>? CircleFrom(string start, Dictionary<string, ModuleManifest> all)
    {
        var seen = new HashSet<string>();
        return Visit(start, [start]);

        List<string>? Visit(string id, List<string> way)
        {
            if (!all.TryGetValue(id, out var module))
                return null;
            foreach (var next in module.Dependencies.Keys)
            {
                if (next == start)
                    return [.. way, next];
                if (seen.Add(next) && Visit(next, [.. way, next]) is { } circle)
                    return circle;
            }
            return null;
        }
    }
}
