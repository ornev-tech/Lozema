using System.Text;
using System.Text.Json;

namespace Lozema.Modules;

/// <summary>
/// The way to the servers that <c>access.network</c> in the manifest names, and to no other one. The application opens the connection itself. It follows no
/// redirects and refuses addresses inside the own network.
/// </summary>
public interface IModuleNetwork
{
    /// <summary>
    /// Sends a request and reads the whole answer, which may have any status. Throws <see cref="ModuleNetworkException"/> when the server may not be asked or does not answer.
    /// </summary>
    Task<ModuleWebReply> SendAsync(ModuleWebRequest request, CancellationToken cancellationToken = default);
}

/// <summary>A request to another server.</summary>
/// <param name="Method">Such as <c>GET</c> or <c>POST</c>.</param>
/// <param name="Address">Begins with <c>https://</c>.</param>
public sealed record ModuleWebRequest(string Method, Uri Address)
{
    /// <summary>The headers, such as <c>Authorization</c> and <c>Content-Type</c>.</summary>
    public IReadOnlyDictionary<string, string> Headers { get; init; } = new Dictionary<string, string>();
    /// <summary>What is sent, at most 1 MB.</summary>
    public byte[]? Body { get; init; }

    /// <summary>A request that sends an object as JSON.</summary>
    public static ModuleWebRequest Json(string method, Uri address, object body)
    {
        ArgumentNullException.ThrowIfNull(body);
        return new(method, address) { Headers = new Dictionary<string, string> { ["Content-Type"] = "application/json; charset=utf-8" }, Body = JsonSerializer.SerializeToUtf8Bytes(body, body.GetType(), ModuleJson.Options) };
    }
}

/// <summary>The answer of another server.</summary>
/// <param name="Status">Such as 200.</param>
/// <param name="Body">At most 5 MB.</param>
public sealed record ModuleWebReply(int Status, IReadOnlyDictionary<string, string> Headers, byte[] Body)
{
    /// <summary>The body as text in UTF-8.</summary>
    public string Text() => Encoding.UTF8.GetString(Body);

    /// <summary>The body as an object from JSON.</summary>
    public T Read<T>() => JsonSerializer.Deserialize<T>(Body, ModuleJson.Options) ?? throw new JsonException("The answer is empty.");
}

/// <summary>Another server may not be asked, or did not answer.</summary>
public sealed class ModuleNetworkException : Exception
{
    /// <summary>Without a message.</summary>
    public ModuleNetworkException() { }
    /// <summary>With the reason.</summary>
    public ModuleNetworkException(string message) : base(message) { }
    /// <summary>With the reason and its cause.</summary>
    public ModuleNetworkException(string message, Exception? cause) : base(message, cause) { }
}

/// <summary>PostgreSQL refused a command of the module. Everything of this <see cref="IModuleDatabase.RunAsync"/> was taken back.</summary>
public sealed class ModuleDatabaseException : Exception
{
    /// <summary>Without a message.</summary>
    public ModuleDatabaseException() { }
    /// <summary>With the message of PostgreSQL.</summary>
    public ModuleDatabaseException(string message) : base(message) { }
    /// <summary>With the message of PostgreSQL and its cause.</summary>
    public ModuleDatabaseException(string message, Exception? cause) : base(message, cause) { }
    /// <summary>With the message of PostgreSQL, its code, and the constraint that refused the row.</summary>
    public ModuleDatabaseException(string message, string code, string? constraint, Exception? cause = null) : base(message, cause) => (Code, Constraint) = (code, constraint);

    /// <summary>The code of PostgreSQL with five signs, such as <c>23505</c> for a value that must stand there only once.</summary>
    public string Code { get; } = "";
    /// <summary>The name of the constraint that refused the row.</summary>
    public string? Constraint { get; }
}
