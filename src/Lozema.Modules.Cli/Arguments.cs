namespace Lozema.Modules.Cli;

/// <summary>Something that whoever typed the command can put right.</summary>
internal sealed class CommandException(string message) : Exception(message);

/// <summary>A command with one name behind it and options with a value each.</summary>
internal sealed record Arguments(string Command, string? Target, IReadOnlyDictionary<string, string> Options)
{
    private static readonly Dictionary<string, string[]> Known = new()
    {
        ["new"] = ["name-ar", "name-en", "publisher", "packages"],
        ["pack"] = ["out", "key"],
        ["check"] = ["key"],
        ["keys"] = ["out"],
        ["sign"] = ["key"],
        ["release"] = ["key", "list", "channel", "version", "commit", "changes"],
        ["withdraw"] = ["key", "list", "ar", "en"],
    };

    public string Named => Target ?? throw new CommandException($"\"{Command}\" needs a name behind it. \"lozema-module help\" shows how.");
    public string? this[string option] => Options.GetValueOrDefault(option);
    /// <summary>The folder for what the command makes.</summary>
    public string Out => Directory.CreateDirectory(this["out"] ?? ".").FullName;

    public static Arguments Read(string[] args)
    {
        var command = args.FirstOrDefault() ?? "";
        string? target = null;
        var options = new Dictionary<string, string>();
        for (var i = 1; i < args.Length; i++)
            if (!args[i].StartsWith("--", StringComparison.Ordinal))
                target = target is null ? args[i] : throw new CommandException($"\"{args[i]}\" is one name too many.");
            else if (!Known.GetValueOrDefault(command, []).Contains(args[i][2..]))
                throw new CommandException($"\"{command}\" has no option {args[i]}.");
            else
                options[args[i][2..]] = i + 1 < args.Length ? args[++i] : throw new CommandException($"{args[i]} needs a value.");
        return new(command, target, options);
    }
}
