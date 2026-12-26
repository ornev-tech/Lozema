namespace Lozema.Modules;

/// <summary>A package or manifest that cannot be used, with every reason.</summary>
public sealed class ModulePackageException : Exception
{
    /// <summary>Without a reason.</summary>
    public ModulePackageException() : this([]) { }
    /// <summary>With one reason.</summary>
    public ModulePackageException(string message) : this([message]) { }
    /// <summary>With one reason and what caused it.</summary>
    public ModulePackageException(string message, Exception? cause) : this([message], cause) { }
    /// <summary>With all reasons.</summary>
    public ModulePackageException(IReadOnlyList<string> problems, Exception? cause = null) : base(string.Join(Environment.NewLine, problems), cause) => Problems = problems;

    /// <summary>The reasons, in English for the developer.</summary>
    public IReadOnlyList<string> Problems { get; }
}
