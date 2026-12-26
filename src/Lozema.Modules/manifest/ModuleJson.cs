using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Lozema.Modules;

/// <summary>How everything of a module is written as JSON: the manifest, what a page and the server send each other, and rows of the database.</summary>
public static class ModuleJson
{
    /// <summary>Names in camelCase, empty values left out, enums as words.</summary>
    public static JsonSerializerOptions Options { get; } = Make(JsonNamingPolicy.CamelCase, JsonUnmappedMemberHandling.Skip);

    /// <summary>For the manifest: a name that nobody knows is a typing mistake and is refused.</summary>
    public static JsonSerializerOptions Strict { get; } = Make(JsonNamingPolicy.CamelCase, JsonUnmappedMemberHandling.Disallow);

    /// <summary>For rows: the column <c>created_date</c> is the property <c>CreatedDate</c>.</summary>
    public static JsonSerializerOptions Rows { get; } = Make(JsonNamingPolicy.SnakeCaseLower, JsonUnmappedMemberHandling.Skip);

    private static JsonSerializerOptions Make(JsonNamingPolicy names, JsonUnmappedMemberHandling unknown)
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            PropertyNamingPolicy = names,
            UnmappedMemberHandling = unknown,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            // Arabic stays readable. Whoever writes this into a page encodes it for the page.
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
            WriteIndented = false,
            Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
        };
        options.MakeReadOnly(populateMissingResolver: true);
        return options;
    }
}
