using System.Runtime.InteropServices;

namespace Lozema.Modules.Worker;

/// <summary>
/// Leaves this process only the files that .NET itself needs, to read (Landlock). It cannot write any file, open a connection, or reach another process.
/// It holds for the thread that calls it and for everything that this one starts, so <see cref="Launcher"/> starts the worker after it.
/// </summary>
internal static unsafe class FileFence
{
    private const int CreateRuleset = 444, AddRule = 445, Restrict = 446;
    private const ulong Execute = 1, ReadFile = 4, ReadFolder = 8;
    // Truncating files came with the third version, limits for connections with the fourth, for signals and hidden sockets with the sixth.
    private static readonly (int Version, ulong Files)[] KnownRights = [(1, (1UL << 13) - 1), (2, (1UL << 14) - 1), (3, (1UL << 15) - 1), (5, (1UL << 16) - 1)];

    [StructLayout(LayoutKind.Sequential)]
    private struct Ruleset { public ulong Files, Network, Scopes; }

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct PathRule { public ulong Allowed; public int Folder; }

    /// <summary>What this kernel can do. 0 when it cannot.</summary>
    public static int Version => (int)Math.Max(0, Kernel.Call(CreateRuleset, 0, 0, 1));

    public static void Close(IEnumerable<string> readable)
    {
        var version = Version;
        // Before the third version a file could still be emptied, although not written.
        if (version < 3)
            throw new NotSupportedException("This server cannot isolate a module: it needs Linux 6.2 or newer with Landlock.");
        var rules = new Ruleset { Files = KnownRights.Last(one => one.Version <= version).Files, Network = version >= 4 ? 3UL : 0, Scopes = version >= 6 ? 3UL : 0 };
        var size = version >= 6 ? 24 : version >= 4 ? 16 : 8;
        var ruleset = (int)Kernel.Must(Kernel.Call(CreateRuleset, (nint)(&rules), size), "Landlock");
        foreach (var path in readable)
        {
            var file = Kernel.Open(path, Kernel.ReadOnlyPath);
            if (file < 0)
                // Not every server has every one. What is missing here stays closed.
                continue;
            var rule = new PathRule { Allowed = Directory.Exists(path) ? Execute | ReadFile | ReadFolder : Execute | ReadFile, Folder = file };
            Kernel.Must(Kernel.Call(AddRule, ruleset, 1, (nint)(&rule)), $"Landlock for {path}");
            _ = Kernel.Close(file);
        }
        Kernel.Must(Kernel.Control(38, 1), "PR_SET_NO_NEW_PRIVS");
        Kernel.Must(Kernel.Call(Restrict, ruleset), "Landlock");
        _ = Kernel.Close(ruleset);
    }
}
