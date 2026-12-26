using System.Data;
using System.Text.Json;

namespace Lozema.Admin.Tasks;

/// <summary>
/// Own fields in copies and templates. The fields of a project are made again in the copy, and there the values name them and their choices
/// by their place. Fields of the company are named by their number, and one that is gone by then is left out.
/// </summary>
public sealed class TaskFieldPlans(TaskFieldDesk desk, IServiceProvider services) : ITaskPlanPart
{
    /// <summary>One field of a project.</summary>
    private sealed record PlannedField(string? Kind, string? ArabicName, string? EnglishName, List<PlannedChoice>? Choices);
    private sealed record PlannedChoice(string? ArabicName, string? EnglishName);

    public string Key => "fields";

    // The values are written through TaskDesk, and that one is made with everything that listens to it.
    private TaskFieldValues Values => services.GetRequiredService<TaskFieldValues>();

    public IReadOnlyDictionary<int, JsonElement> Read(IDbConnection connection, TaskActor actor, IReadOnlyDictionary<int, int> keys, int? projectId, bool withPeople)
    {
        ArgumentNullException.ThrowIfNull(keys);
        var fields = TaskFieldDesk.Read(connection, actor).Where(field => (field.ProjectId is null || field.ProjectId == projectId) && (withPeople || field.Kind != TaskFieldKind.Person)).ToList();
        // The places are those of ReadProject, which takes every field of the project.
        var own = (projectId is int project ? Own(connection, actor, project) : []).Select((field, at) => (field.FieldId, at)).ToDictionary(one => one.FieldId, one => one.at);
        return TaskFieldValues.Of(connection, fields, [.. keys.Keys]).ToDictionary(one => keys[one.Key], one => JsonSerializer.SerializeToElement(one.Value.ToDictionary(
            value => own.TryGetValue(value.Key, out var at) ? $"p{at}" : $"{value.Key}",
            value => own.ContainsKey(value.Key) && fields.Single(field => field.FieldId == value.Key) is { Kind: TaskFieldKind.Choice } field ? field.Choices.ToList().FindIndex(choice => choice.ChoiceId == (int)value.Value) : value.Value)));
    }

    public void Write(IUnitOfWork uow, TaskActor actor, IReadOnlyDictionary<int, int> taskIds, IReadOnlyDictionary<int, JsonElement> values, int? projectId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(taskIds);
        ArgumentNullException.ThrowIfNull(values);
        var connection = uow.Connection;
        var fields = TaskFieldDesk.Read(connection, actor);
        var own = projectId is int project ? Own(connection, actor, project) : [];
        foreach (var (key, value) in values.Where(one => one.Value.ValueKind == JsonValueKind.Object))
            foreach (var part in value.EnumerateObject())
            {
                var (field, given) = part.Name.StartsWith('p')
                    ? (int.TryParse(part.Name.AsSpan(1), NumberStyles.None, CultureInfo.InvariantCulture, out var at) && at < own.Count ? own[at] : null, part.Value)
                    : (fields.FirstOrDefault(one => one.ProjectId is null && one.FieldId.ToString(CultureInfo.InvariantCulture) == part.Name), part.Value);
                if (field is { Kind: TaskFieldKind.Choice, ProjectId: not null })
                    given = given.ValueKind == JsonValueKind.Number && given.TryGetInt32(out var place) && place >= 0 && place < field.Choices.Count ? JsonSerializer.SerializeToElement(field.Choices[place].ChoiceId) : default;
                if (field is not null && given.ValueKind != JsonValueKind.Undefined && Values.Read(connection, field, given) is { } known)
                    TaskFieldValues.Put(connection, taskIds[key], field, known);
            }
    }

    public JsonElement? ReadProject(IDbConnection connection, TaskActor actor, int projectId) =>
        Own(connection, actor, projectId) is { Count: > 0 } own ? JsonSerializer.SerializeToElement(own.Select(field => new PlannedField(field.Kind, field.ArabicName, field.EnglishName, [.. field.Choices.Select(one => new PlannedChoice(one.ArabicName, one.EnglishName))]))) : null;

    public void WriteProject(IUnitOfWork uow, TaskActor actor, int projectId, JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Array)
            return;
        foreach (var field in value.Deserialize<List<PlannedField>>() ?? [])
            desk.Save(uow, actor, null, new() { ProjectId = projectId, Kind = field.Kind, ArabicName = field.ArabicName, EnglishName = field.EnglishName, Choices = [.. (field.Choices ?? []).Select(one => new TaskFieldChoice { ArabicName = one.ArabicName, EnglishName = one.EnglishName })] }, null);
    }

    private static List<TaskField> Own(IDbConnection connection, TaskActor actor, int projectId) => [.. TaskFieldDesk.Read(connection, actor).Where(field => field.ProjectId == projectId)];
}
