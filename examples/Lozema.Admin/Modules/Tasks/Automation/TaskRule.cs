using System.Data;
using System.Text.Json;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Tasks;

public sealed class TaskRuleCondition
{
    /// <summary>One of <see cref="TaskRuleTest.Fields"/>.</summary>
    public string Field { get; set; } = "";
    /// <summary>One of them is enough. Empty means that the task has none.</summary>
    public IReadOnlyList<string> Values { get; set; } = [];
    public bool Not { get; set; }
}

/// <summary>One thing to do. Which values it needs follows from its kind.</summary>
public sealed class TaskRuleStep
{
    /// <summary>One of <see cref="TaskRuleAction"/>.</summary>
    public string Kind { get; set; } = "";
    public IReadOnlyList<int> UserIds { get; set; } = [];
    /// <summary>Those of <see cref="TaskRulePerson"/>, besides the named people.</summary>
    public IReadOnlyList<string> Roles { get; set; } = [];
    /// <summary>One of <see cref="TaskState"/>: the first status with this meaning in the workflow of the task.</summary>
    public string? State { get; set; }
    public string? Priority { get; set; }
    /// <summary>Days from the day of the run, where the owner of the rule is.</summary>
    public int? Days { get; set; }
    /// <summary>A title, a comment, a notice or a note. {title} and {number} are those of the task.</summary>
    public string? Text { get; set; }
    /// <summary>For an approval: one after the other.</summary>
    public bool InOrder { get; set; }
}

public class TaskRuleWish
{
    public string? Name { get; set; }
    /// <summary>One of <see cref="TaskRuleTrigger"/>.</summary>
    public string? Trigger { get; set; }
    public int? Days { get; set; }
    public IReadOnlyList<TaskRuleCondition> Conditions { get; set; } = [];
    public IReadOnlyList<TaskRuleStep> Actions { get; set; } = [];
    public bool IsOn { get; set; }
}

public sealed class TaskRule : TaskRuleWish
{
    public int RuleId { get; set; }
    public int OwnerId { get; set; }
    public string OwnerName { get; set; } = "";
    public string? StopReason { get; set; }
    public int Version { get; set; }
    public DateTime? LastRunDate { get; set; }
    public string? LastRunState { get; set; }
    /// <summary>In the last seven days.</summary>
    public int Runs { get; set; }
    /// <summary>Only its owner changes it, because it acts with their rights.</summary>
    public bool MayEdit { get; set; }
    /// <summary>Whoever looks after all tasks may also turn it off or remove it.</summary>
    public bool MayStop { get; set; }
}

public sealed class TaskRuleRun
{
    public long RunId { get; set; }
    public int TaskId { get; set; }
    /// <summary>Null when the reader does not see the task.</summary>
    public string? Title { get; set; }
    public string State { get; set; } = "";
    public string? ErrorCode { get; set; }
    public string? Message { get; set; }
    public DateTime InsertDate { get; set; }
    public DateTime? EndedDate { get; set; }
}

/// <summary>What one action did in a trial.</summary>
public sealed record TaskRuleTry(string Kind, bool IsFine, string? ErrorCode, string? Message);

/// <summary>Asks the database whether the conditions of a rule hold for a task.</summary>
internal static class TaskRuleTest
{
    public const string Project = "project", State = "state", Priority = "priority", Kind = "kind", Category = "category", Owner = "owner", Assignee = "assignee", Team = "team", Tag = "tag";

    public static readonly JsonSerializerOptions Form = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    /// <summary>For each field the expression, whether it holds a number, and whether a task can be without it.</summary>
    private static readonly Dictionary<string, (string Sql, bool IsNumber, bool CanBeEmpty)> Columns = new()
    {
        [Project] = ("t.\"ProjectId\"", true, true), [State] = ("t.\"State\"", false, false), [Priority] = ("t.\"Priority\"", false, false), [Kind] = ("t.\"Kind\"", false, false),
        [Category] = ("t.\"CategoryId\"", true, true), [Owner] = ("t.\"OwnerId\"", true, false), [Team] = ("t.\"TeamId\"", true, true),
    };

    private const string Assignees = $"""
        SELECT t."AssigneeId" AS id WHERE t."AssigneeId" IS NOT NULL UNION SELECT m."UserId" FROM "TaskPeople" m WHERE m."TaskId" = t."TaskId" AND m."Role" = '{TaskPersonRole.Assignee}'
        """;

    public static bool IsRight(TaskRuleCondition one) => one.Field switch
    {
        Tag => one.Values.All(value => value.Length is > 0 and <= TaskDesk.LongestTag),
        Assignee => one.Values.All(IsNumber),
        _ => Columns.TryGetValue(one.Field, out var column) && (one.Values.Count > 0 || column.CanBeEmpty) && one.Values.All(value => column.IsNumber ? IsNumber(value) : value.Length is > 0 and <= 10),
    } && one.Values.Count <= 50;

    private static bool IsNumber(string value) => int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out _);

    /// <summary>SQL that holds for a task <c>t</c>, with its values put into <paramref name="values"/>.</summary>
    public static string Of(IEnumerable<TaskRuleCondition> conditions, Dictionary<string, object?> values)
    {
        var all = new List<string> { "true" };
        foreach (var one in conditions)
        {
            var name = $"c{values.Count}";
            object given = one.Field == Tag || (Columns.TryGetValue(one.Field, out var column) && !column.IsNumber) ? one.Values.ToArray() : one.Values.Select(value => int.Parse(value, CultureInfo.InvariantCulture)).ToArray();
            if (one.Values.Count > 0)
                values.Add(name, given);
            var sql = (one.Field, one.Values.Count) switch
            {
                (Assignee, 0) => $"NOT EXISTS ({Assignees})",
                (Assignee, _) => $"EXISTS (SELECT 1 FROM ({Assignees}) a WHERE a.id = ANY(@{name}))",
                (Tag, 0) => """NOT EXISTS (SELECT 1 FROM "TaskTagLinks" l WHERE l."TaskId" = t."TaskId")""",
                (Tag, _) => $"""EXISTS (SELECT 1 FROM "TaskTagLinks" l JOIN "TaskTags" g USING ("TagId") WHERE l."TaskId" = t."TaskId" AND {ArabicSearch.TextFunction}(g."Name") IN (SELECT {ArabicSearch.TextFunction}(v) FROM unnest(@{name}) v))""",
                (_, 0) => $"{Columns[one.Field].Sql} IS NULL",
                _ => $"COALESCE({Columns[one.Field].Sql} = ANY(@{name}), false)",
            };
            all.Add(one.Not ? $"NOT ({sql})" : sql);
        }
        return string.Join(" AND ", all);
    }

    public static bool Holds(IDbConnection connection, IEnumerable<TaskRuleCondition> conditions, int taskId)
    {
        var values = new Dictionary<string, object?> { ["task"] = taskId };
        var sql = Of(conditions, values);
        return connection.Query<int>($"""SELECT 1 FROM "Tasks" t WHERE t."TaskId" = @task AND t."ArchivedDate" IS NULL AND {sql}""", values).Any();
    }

    public static IReadOnlyList<TaskRuleCondition> Conditions(string json) => JsonSerializer.Deserialize<List<TaskRuleCondition>>(json, Form)!;
    public static IReadOnlyList<TaskRuleStep> Actions(string json) => JsonSerializer.Deserialize<List<TaskRuleStep>>(json, Form)!;
}
