using System.Text.Json;
using System.Text.Json.Nodes;

namespace Lozema.Modules;

/// <summary>What a module can use while it answers one call.</summary>
public interface IModuleContext
{
    /// <summary>The id of the module.</summary>
    string ModuleId { get; }
    /// <summary>The version that runs.</summary>
    SemanticVersion Version { get; }
    /// <summary>What the addresses of this module begin with, see <see cref="ModuleAddresses"/>.</summary>
    string BaseAddress { get; }
    /// <summary>The company that the call is for. The database and the settings show this company only.</summary>
    int CompanyId { get; }
    /// <summary>Who asks.</summary>
    ModuleCaller Caller { get; }
    /// <summary>The own tables.</summary>
    IModuleDatabase Database { get; }
    /// <summary>Tells other modules that something happened.</summary>
    IModuleEvents Events { get; }
    /// <summary>Small values that the module keeps for a company.</summary>
    IModuleSettings Settings { get; }
    /// <summary>The servers that the manifest names.</summary>
    IModuleNetwork Network { get; }
    /// <summary>The features that the manifest declares, with the values for this company.</summary>
    ModuleFeatures Features { get; }
    /// <summary>A text of the module in the language of the caller.</summary>
    string Text(string key);
    /// <summary>A text with values in the places <c>{0}</c>, <c>{1}</c> and so on.</summary>
    string Text(string key, params object?[] values);
    /// <summary>Writes a line to the log of the application. Never write passwords or what people typed.</summary>
    void Log(ModuleLogLevel level, string message);
}

/// <summary>Addresses for the markup of a module.</summary>
public static class ModuleAddresses
{
    /// <summary>The address of a page of this module, for a link.</summary>
    public static string PageAddress(this IModuleContext context, string page = "")
    {
        ArgumentNullException.ThrowIfNull(context);
        return $"{context.BaseAddress}{(page.Length == 0 ? "" : "/")}{page}";
    }

    /// <summary>The address of a file in <c>web/</c>, for a picture.</summary>
    public static string FileAddress(this IModuleContext context, string path)
    {
        ArgumentNullException.ThrowIfNull(context);
        return $"{context.BaseAddress}/files/{context.Version}/{path}";
    }
}

/// <summary>Who asks. For events, lifecycle steps and other work that nobody asked for, it is the application itself.</summary>
/// <param name="UserId">Null for the application itself.</param>
/// <param name="Language"><c>ar</c> or <c>en</c>.</param>
/// <param name="Rights">The rights of this module that the person has, by their keys in the manifest.</param>
public sealed record ModuleCaller(int? UserId, string Name, string Language, IReadOnlyList<string> Rights)
{
    /// <summary>Whether the person has a right of this module. The application itself has all of them.</summary>
    public bool Has(string right) => UserId is null || Rights.Contains(right);

    /// <summary>The application itself.</summary>
    public static ModuleCaller Application { get; } = new(null, "", "ar", []);
}

/// <summary>How important a line of the log is.</summary>
public enum ModuleLogLevel
{
    /// <summary>Something usual.</summary>
    Information,
    /// <summary>Something that should not happen, and that the module could deal with.</summary>
    Warning,
    /// <summary>Something failed.</summary>
    Error,
}

/// <summary>
/// The tables of the module, in a place of their own in PostgreSQL. Values always go into parameters, never into the text of the command:
/// <c>WHERE id = @id</c> with <c>new { id }</c>. PostgreSQL finds the type of each parameter itself; where it cannot, write <c>@day::date</c>.
/// </summary>
public interface IModuleDatabase
{
    /// <summary>
    /// Runs commands one after the other in one transaction: all of them are kept, or none. Throws <see cref="ModuleDatabaseException"/> when PostgreSQL refuses one.
    /// </summary>
    Task<IReadOnlyList<ModuleResult>> RunAsync(IReadOnlyList<ModuleCommand> commands, CancellationToken cancellationToken = default);
}

/// <summary>One command with the values of its parameters.</summary>
public sealed record ModuleCommand(string Sql, JsonObject Values)
{
    /// <summary>Takes the values from the properties of an object, such as <c>new { id, name }</c>.</summary>
    public static ModuleCommand Of(string sql, object? values = null) =>
        new(sql, values is null ? [] : (JsonObject)JsonSerializer.SerializeToNode(values, values.GetType(), ModuleJson.Options)!);
}

/// <summary>What a command gave back.</summary>
/// <param name="Rows">The rows of a query. Empty for a command that returns none.</param>
/// <param name="Affected">How many rows were changed.</param>
public sealed record ModuleResult(IReadOnlyList<JsonObject> Rows, int Affected);

/// <summary>Shorter ways to use <see cref="IModuleDatabase"/>.</summary>
public static class ModuleDatabaseExtensions
{
    /// <summary>The rows of a query as objects. The column <c>created_date</c> fills <c>CreatedDate</c>.</summary>
    public static async Task<IReadOnlyList<T>> QueryAsync<T>(this IModuleDatabase database, string sql, object? values = null, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(database);
        var results = await database.RunAsync([ModuleCommand.Of(sql, values)], cancellationToken).ConfigureAwait(false);
        return [.. results[0].Rows.Select(row => row.Deserialize<T>(ModuleJson.Rows)!)];
    }

    /// <summary>Runs one command and says how many rows it changed.</summary>
    public static async Task<int> ExecuteAsync(this IModuleDatabase database, string sql, object? values = null, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(database);
        return (await database.RunAsync([ModuleCommand.Of(sql, values)], cancellationToken).ConfigureAwait(false))[0].Affected;
    }
}

/// <summary>Tells other modules that something happened.</summary>
public interface IModuleEvents
{
    /// <summary>
    /// Stores an event. The application delivers it soon after to every module that listens to <c>&lt;id of this module&gt;/&lt;name&gt;</c>, also when it restarts in between.
    /// </summary>
    Task PublishAsync(string name, object data, CancellationToken cancellationToken = default);
}

/// <summary>Small values that the module keeps for a company, each below 100 KB. They are not for secrets.</summary>
public interface IModuleSettings
{
    /// <summary>A stored value, or null.</summary>
    Task<JsonNode?> ReadAsync(string key, CancellationToken cancellationToken = default);
    /// <summary>Stores a value. Null removes it.</summary>
    Task WriteAsync(string key, JsonNode? value, CancellationToken cancellationToken = default);
}
