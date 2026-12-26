using System.Text.Json;

namespace Lozema.Modules;

/// <summary>What the browser sent.</summary>
/// <param name="Query">What stands behind the question mark of a page. For a part, <c>record</c> is the number of the record that is open.</param>
/// <param name="Body">What an action got, as JSON.</param>
public sealed record ModuleRequest(IReadOnlyDictionary<string, string> Query, JsonElement Body)
{
    /// <summary>A request with nothing in it.</summary>
    public static ModuleRequest Empty { get; } = new(new Dictionary<string, string>(), JsonElement.Parse("{}"));

    /// <summary>One value of the query, or null.</summary>
    public string? this[string name] => Query.GetValueOrDefault(name);

    /// <summary>
    /// The body as an object of the module. Every value comes from a browser and can be anything, so check it. Throws <see cref="ModuleProblem"/> when it does not fit.
    /// </summary>
    public T Read<T>()
    {
        try
        {
            return Body.Deserialize<T>(ModuleJson.Options) ?? throw new ModuleProblem("The request is empty.");
        }
        catch (JsonException error)
        {
            throw new ModuleProblem("The request does not have the expected form.", null, error);
        }
    }
}

/// <summary>What a page or a part shows.</summary>
/// <param name="Title">The heading of the window for a page, and the heading above a part.</param>
/// <param name="Body">The content.</param>
public sealed record ModuleView(string Title, Html Body)
{
    /// <summary>Scripts from <c>web/</c>, as modules of JavaScript, such as <c>edit.js</c>.</summary>
    public IReadOnlyList<string> Scripts { get; init; } = [];
    /// <summary>Styles from <c>web/</c>.</summary>
    public IReadOnlyList<string> Styles { get; init; } = [];
}

/// <summary>Something that happened.</summary>
/// <param name="Id">The same for every try to deliver the same event.</param>
/// <param name="Name">The full name, with the core or the module that it comes from in front.</param>
public sealed record ModuleEvent(string Id, string Name, DateTimeOffset Time, JsonElement Data)
{
    /// <summary>What the event says, for example as <see cref="CoreRecordEvent"/>.</summary>
    public T Read<T>() => Data.Deserialize<T>(ModuleJson.Options) ?? throw new JsonException("The event is empty.");
}

/// <summary>
/// Something that the person can put right, such as a missing name. The message is shown, so write it in the language of the person. Any other
/// exception is written to the log, and the person sees only that something went wrong.
/// </summary>
public sealed class ModuleProblem : Exception
{
    /// <summary>Without a message.</summary>
    public ModuleProblem() { }
    /// <summary>With the message for the person.</summary>
    public ModuleProblem(string message) : base(message) { }
    /// <summary>With the message for the person, and what caused it for the log.</summary>
    public ModuleProblem(string message, Exception? cause) : base(message, cause) { }
    /// <summary>With the name of the field that is wrong, so that the message stands below it.</summary>
    public ModuleProblem(string message, string? field, Exception? cause = null) : base(message, cause) => Field = field;

    /// <summary>The name of the field that is wrong.</summary>
    public string? Field { get; }
}
