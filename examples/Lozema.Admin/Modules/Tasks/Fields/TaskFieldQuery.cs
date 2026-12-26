using System.Data;
using System.Text.Json;

namespace Lozema.Admin.Tasks;

/// <summary>A condition on an own field.</summary>
public sealed class TaskFieldFilter
{
    public int FieldId { get; set; }
    /// <summary>One of <see cref="TaskFieldQuery.Operators"/> for the kind of the field.</summary>
    public string? Operator { get; set; }
    /// <summary>For "is" also a list, of which any is enough. Nothing for "empty" and "filled".</summary>
    public JsonElement? Value { get; set; }
}

/// <summary>
/// Own fields in the query of a list. A field that the reader does not see is unknown here as well, so neither a filter nor an order tells
/// anything about it. For a task outside of the project of a field, the field is empty. Values are always parameters.
/// </summary>
internal sealed class TaskFieldQuery(IDbConnection connection, TaskActor actor)
{
    public const string Prefix = "Own:";
    private const int MostConditions = 10, MostValues = 50;

    private const string Is = "is", Contains = "contains", From = "from", To = "to", Empty = "empty", Filled = "filled";

    public static IReadOnlyDictionary<string, string[]> Operators { get; } = new Dictionary<string, string[]>
    {
        [TaskFieldKind.Text] = [Contains, Is, Empty, Filled], [TaskFieldKind.Number] = [Is, From, To, Empty, Filled], [TaskFieldKind.Date] = [Is, From, To, Empty, Filled],
        [TaskFieldKind.Choice] = [Is, Empty, Filled], [TaskFieldKind.Person] = [Is, Empty, Filled], [TaskFieldKind.YesNo] = [Is, Empty, Filled],
    };

    private IReadOnlyList<TaskField>? all;

    private TaskField Known(int id, string where) => (all ??= TaskFieldDesk.Read(connection, actor)).FirstOrDefault(field => field.FieldId == id) ?? throw Wrong(where);

    private static ValidationError Wrong(string where) => new("InvalidFilter", where, $"{where} has an unknown value.");

    /// <summary>The conditions on T0.</summary>
    /// <param name="add">Makes a parameter of a value and gives its name.</param>
    public IEnumerable<string> Conditions(IReadOnlyList<TaskFieldFilter> filters, Func<object, string> add)
    {
        if (filters.Count > MostConditions)
            throw Wrong(nameof(TaskFilter.Fields));
        foreach (var filter in filters)
        {
            var field = Known(filter.FieldId, nameof(TaskFilter.Fields));
            if (filter.Operator is null || !Operators[field.Kind!].Contains(filter.Operator))
                throw Wrong(nameof(TaskFilter.Fields));
            var column = $"""v."{TaskFieldValues.ColumnOf(field.Kind!)}" """;
            yield return filter.Operator switch
            {
                Empty => $"NOT {Exists(field, "true")}",
                Filled => Exists(field, "true"),
                // As the search: without the marks and forms that Arabic writes in several ways.
                Contains => Exists(field, $"""{AspNetCore.Search.ArabicSearch.TextFunction}({column}) LIKE '%' || replace(replace(replace({AspNetCore.Search.ArabicSearch.TextFunction}({add(Text(field, filter))}), '\', '\\'), '%', '\%'), '_', '\_') || '%'"""),
                From => Exists(field, $"{column} >= {One(field, filter.Value, add)}"),
                To => Exists(field, $"{column} <= {One(field, filter.Value, add)}"),
                _ => Exists(field, $"{column} IN ({string.Join(", ", Several(filter.Value).Select(value => One(field, value, add)))})"),
            };
        }
    }

    private static string Text(TaskField field, TaskFieldFilter filter) => filter.Value is { } value && TaskFieldValues.Parse(field, value) is string text ? text : throw Wrong(nameof(TaskFilter.Fields));

    private static IReadOnlyList<JsonElement?> Several(JsonElement? value)
    {
        if (value is not { ValueKind: JsonValueKind.Array } list)
            return [value];
        return list.GetArrayLength() is 0 or > MostValues ? throw Wrong(nameof(TaskFilter.Fields)) : [.. list.EnumerateArray().Select(one => (JsonElement?)one)];
    }

    private static string One(TaskField field, JsonElement? value, Func<object, string> add) =>
        value is { } given && TaskFieldValues.Parse(field, given) is { } parsed ? add(parsed) + (field.Kind == TaskFieldKind.Date ? "::date" : "") : throw Wrong(nameof(TaskFilter.Fields));

    private static string Exists(TaskField field, string condition) => $"""({InProject(field)}EXISTS (SELECT 1 FROM "TaskFieldValues" v WHERE v."TaskId" = T0."TaskId" AND v."FieldId" = {field.FieldId} AND {condition}))""";

    private static string InProject(TaskField field) => field.ProjectId is int project ? $"""T0."ProjectId" IS NOT DISTINCT FROM {project} AND """ : "";

    /// <summary>What a list is ordered by for "Own:12", or null for another field.</summary>
    public string? Order(string? name)
    {
        if (name is null || !name.StartsWith(Prefix, StringComparison.Ordinal))
            return null;
        var field = Known(int.TryParse(name.AsSpan(Prefix.Length), NumberStyles.None, CultureInfo.InvariantCulture, out var id) ? id : 0, nameof(ListRequest.Sort));
        // A choice by its place in the list and a person by name, as the reader sees them.
        var value = field.Kind switch
        {
            TaskFieldKind.Choice => """(SELECT c."Position" FROM "TaskFieldChoices" c WHERE c."ChoiceId" = v."ChoiceId")""",
            TaskFieldKind.Person => """(SELECT u."DisplayName" FROM "Users" u WHERE u."UserId" = v."PersonId")""",
            _ => $"""v."{TaskFieldValues.ColumnOf(field.Kind!)}" """,
        };
        return $"""(SELECT {value} FROM "TaskFieldValues" v WHERE {InProject(field)}v."TaskId" = T0."TaskId" AND v."FieldId" = {field.FieldId})""";
    }
}
