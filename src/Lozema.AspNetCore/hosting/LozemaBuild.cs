using System.Reflection;

namespace Lozema.AspNetCore.Hosting;

/// <summary>The version and commit an application was built from, so a page or a report can name them.</summary>
public sealed record LozemaBuild(string Version, string? Commit)
{
    public static LozemaBuild Of(Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(assembly);
        var full = assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0";
        var parts = full.Split('+', 2);
        return new LozemaBuild(parts[0], parts.Length == 2 ? parts[1][..Math.Min(12, parts[1].Length)] : null);
    }

    public override string ToString() => Commit is null ? Version : $"{Version} ({Commit})";
}
