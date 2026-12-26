using System.Data;
using System.Text.Json;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Tasks;

/// <summary>
/// The values of own fields. In JSON a value is what it is: a text, a number, a day as 2027-01-31, true or false, and the number of a choice
/// or of a person. A task has a field of a project only as long as it is in that project; the value waits when the task leaves it.
/// </summary>
public sealed class TaskFieldValues(TaskDesk tasks, TaskActors actors, ITextLocalizer texts)
{
    private const int LongestText = 1000;
    private const decimal Largest = 99_999_999_999_999m;

    private sealed class Stored
    {
        public int TaskId { get; set; }
        public int FieldId { get; set; }
        public string? Text { get; set; }
        public decimal? Number { get; set; }
        public DateOnly? Day { get; set; }
        public int? ChoiceId { get; set; }
        public int? PersonId { get; set; }
        public bool? Flag { get; set; }

        public object Value => Text ?? (object?)(Number / 1.0000m) ?? (object?)Day?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? (object?)ChoiceId ?? (object?)PersonId ?? Flag!.Value;
    }

    /// <summary>For tasks that the reader sees: the values of the fields that this person sees, by task and field.</summary>
    internal static Dictionary<int, IReadOnlyDictionary<int, object>> Of(IDbConnection connection, IReadOnlyList<TaskField> fields, IReadOnlyCollection<int> taskIds) => fields.Count == 0 ? []
        : connection.Query<Stored>("""
            SELECT v."TaskId", v."FieldId", v."Text", v."Number", v."Day", v."ChoiceId", v."PersonId", v."Flag"
            FROM "TaskFieldValues" v JOIN "TaskFields" f USING ("FieldId") JOIN "Tasks" t USING ("TaskId")
            WHERE v."TaskId" = ANY(@tasks) AND v."FieldId" = ANY(@fields) AND (f."ProjectId" IS NULL OR f."ProjectId" = t."ProjectId")
            """, new { tasks = taskIds.ToArray(), fields = fields.Select(one => one.FieldId).ToArray() })
            .GroupBy(one => one.TaskId).ToDictionary(group => group.Key, group => (IReadOnlyDictionary<int, object>)group.ToDictionary(one => one.FieldId, one => one.Value));

    /// <summary>As words, for a file and the audit log.</summary>
    internal static object? Shown(TaskField field, object? value, IReadOnlyDictionary<string, string> people, ITextLocalizer texts) => (field.Kind, value) switch
    {
        (_, null) => null,
        (TaskFieldKind.Choice, int choice) => field.NameOf(choice),
        (TaskFieldKind.Person, int person) => people.GetValueOrDefault(person.ToString(CultureInfo.InvariantCulture)),
        (TaskFieldKind.YesNo, bool yes) => (yes ? TaskFieldTexts.Yes : TaskFieldTexts.No).ToString(texts),
        _ => value,
    };

    /// <summary>Writes the named fields of one task, with the rights, the version and the history of every change of a task. Null empties a field.</summary>
    public void Write(IUnitOfWork uow, TaskActor actor, int taskId, IReadOnlyDictionary<int, JsonElement> wish, int? version)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(wish);
        var connection = uow.Connection;
        var projectId = tasks.Seen(connection, actor, taskId, null).ProjectId;
        var fields = TaskFieldDesk.Read(connection, actor).Where(field => field.ProjectId is null || field.ProjectId == projectId).ToDictionary(field => field.FieldId);
        var values = new Dictionary<TaskField, object?>();
        foreach (var (id, value) in wish)
        {
            var field = fields.GetValueOrDefault(id) ?? throw new ValidationError("NoSuchField", $"Own:{id}", TaskFieldTexts.NoSuchField.ToString(texts));
            values.Add(field, value.ValueKind == JsonValueKind.Null || (field.Kind == TaskFieldKind.Text && value.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(value.GetString())) ? null
                : Read(connection, field, value) ?? throw new ValidationError("WrongKind", $"Own:{id}", string.Format(CultureInfo.CurrentCulture, TaskFieldTexts.WrongKind.ToString(texts), field.Name)));
        }
        var before = Of(connection, [.. values.Keys], [taskId]).GetValueOrDefault(taskId);
        var changed = values.Where(one => !Equals(before?.GetValueOrDefault(one.Key.FieldId), one.Value)).ToList();
        if (changed.Count == 0)
            return;
        // First the task, which asks the rights, holds the task and compares the version. Nothing is written before that.
        var people = TaskDesk.NamesOf(connection, changed.Where(one => one.Key.Kind == TaskFieldKind.Person).SelectMany(one => new[] { before?.GetValueOrDefault(one.Key.FieldId), one.Value }).OfType<int>());
        tasks.Note(uow, actor, taskId, version, changed.ConvertAll(one => new FieldChange
        {
            Field = $"Own:{one.Key.FieldId}", Old = before?.GetValueOrDefault(one.Key.FieldId), New = one.Value,
            OldText = Named(one.Key, before?.GetValueOrDefault(one.Key.FieldId)), NewText = Named(one.Key, one.Value),
        }));
        foreach (var (field, value) in changed)
            Put(connection, taskId, field, value);

        string? Named(TaskField field, object? value) => value is null ? null : $"{field.ArabicName}: {Convert.ToString(Shown(field, value, people, texts), CultureInfo.InvariantCulture)}";
    }

    internal static void Put(IDbConnection connection, int taskId, TaskField field, object? value)
    {
        if (value is null)
        {
            connection.Execute("""DELETE FROM "TaskFieldValues" WHERE "TaskId" = @taskId AND "FieldId" = @FieldId""", new { taskId, field.FieldId });
            return;
        }
        var column = ColumnOf(field.Kind!);
        connection.Execute($"""
            INSERT INTO "TaskFieldValues" ("TaskId", "FieldId", "Kind", "{column}") VALUES (@taskId, @FieldId, @Kind, @value{(field.Kind == TaskFieldKind.Date ? "::date" : "")})
            ON CONFLICT ("TaskId", "FieldId") DO UPDATE SET "{column}" = EXCLUDED."{column}"
            """, new { taskId, field.FieldId, field.Kind, value });
    }

    internal static string ColumnOf(string kind) => kind switch
    {
        TaskFieldKind.Text => "Text", TaskFieldKind.Number => "Number", TaskFieldKind.Date => "Day", TaskFieldKind.Choice => "ChoiceId", TaskFieldKind.Person => "PersonId", TaskFieldKind.YesNo => "Flag",
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, null),
    };

    /// <summary>Null for a value of another kind, for a choice of another field, and for a person who cannot open the tasks.</summary>
    internal object? Read(IDbConnection connection, TaskField field, JsonElement value) => Parse(field, value) is int person && field.Kind == TaskFieldKind.Person
        ? connection.Query<int>("""SELECT 1 FROM "Users" WHERE "UserId" = @person AND "IsActive" = 1""", new { person }).Any() && actors.Of(connection, person).Has(TaskPermissions.View) ? person : null
        : Parse(field, value);

    internal static object? Parse(TaskField field, JsonElement value) => (field.Kind, value.ValueKind) switch
    {
        (TaskFieldKind.Text, JsonValueKind.String) when value.GetString()!.Trim() is { Length: > 0 and <= LongestText } text && !text.Contains('\0', StringComparison.Ordinal) => text,
        (TaskFieldKind.Number, JsonValueKind.Number) when value.TryGetDecimal(out var number) && Math.Abs(number) <= Largest => Math.Round(number, 4, MidpointRounding.AwayFromZero) / 1.0000m,
        (TaskFieldKind.Date, JsonValueKind.String) when DateOnly.TryParseExact(value.GetString(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _) => value.GetString(),
        (TaskFieldKind.Choice, JsonValueKind.Number) when value.TryGetInt32(out var id) && field.Choices.Any(one => one.ChoiceId == id) => id,
        (TaskFieldKind.Person, JsonValueKind.Number) when value.TryGetInt32(out var id) => id,
        (TaskFieldKind.YesNo, JsonValueKind.True or JsonValueKind.False) => value.GetBoolean(),
        _ => null,
    };
}
