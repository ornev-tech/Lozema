using System.Data;
using System.Text.Json;

namespace Lozema.Admin.Tasks;

/// <summary>
/// A task that is to be made, from another one or from a template. Days are counted from the beginning, which is day 0, and other parts of
/// the plan are named by keys of the plan alone, never by the numbers of what it was taken from.
/// </summary>
public sealed class TaskPlan
{
    public int Key { get; set; }
    /// <summary>The task above it, which stands before it in the list.</summary>
    public int? ParentKey { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? Kind { get; set; }
    public string? Priority { get; set; }
    public string? Visibility { get; set; }
    public int? SectionKey { get; set; }
    public int? MilestoneKey { get; set; }
    public int? CategoryId { get; set; }
    public int? TeamId { get; set; }
    public int? AssigneeId { get; set; }
    public List<int> AssigneeIds { get; set; } = [];
    public List<int> ReviewerIds { get; set; } = [];
    public int? StartDay { get; set; }
    public string? StartTime { get; set; }
    public int? DueDay { get; set; }
    public string? DueTime { get; set; }
    public string? TimeZone { get; set; }
    public int? EstimatedMinutes { get; set; }
    public List<string> Tags { get; set; } = [];
    /// <summary>What other parts of the module keep for the task, by the key of the part, see <see cref="ITaskPlanPart"/>.</summary>
    public Dictionary<string, JsonElement> Parts { get; set; } = [];
}

public sealed class PlannedPart
{
    public int Key { get; set; }
    public string? Name { get; set; }
    /// <summary>Of a milestone.</summary>
    public int? DueDay { get; set; }
}

/// <summary>A project that is to be made, with its tasks.</summary>
public sealed class ProjectPlan
{
    public string? Description { get; set; }
    public string? Priority { get; set; }
    public string? Visibility { get; set; }
    public int? FolderId { get; set; }
    public int? WorkflowId { get; set; }
    public int? EstimatedMinutes { get; set; }
    public string? ProgressBy { get; set; }
    public short? Color { get; set; }
    public string? Icon { get; set; }
    /// <summary>The day of the target date.</summary>
    public int? TargetDay { get; set; }
    public List<string> Tags { get; set; } = [];
    public List<PlannedPart> Sections { get; set; } = [];
    public List<PlannedPart> Milestones { get; set; } = [];
    public int? ManagerId { get; set; }
    public List<ProjectMember> Members { get; set; } = [];
    public List<ProjectTeam> Teams { get; set; } = [];
    public List<TaskPlan> Tasks { get; set; } = [];
    public Dictionary<string, JsonElement> Parts { get; set; } = [];
}

/// <summary>
/// Another part of the module whose content is copied with a task, such as a checklist or own fields. Register it with
/// <c>AddSingleton&lt;ITaskPlanPart, …&gt;</c>. It runs in the transaction of the copy.
/// </summary>
public interface ITaskPlanPart
{
    /// <summary>Stored in templates, so it never changes.</summary>
    string Key { get; }

    /// <summary>What to take of these tasks, all of which the actor sees. The answer names a task by its key in the plan.</summary>
    /// <param name="keys">The key in the plan for each number of a task.</param>
    /// <param name="projectId">The project when its whole plan is taken, and null for the plan of one task.</param>
    /// <param name="withPeople">Whether people are taken along as well.</param>
    IReadOnlyDictionary<int, JsonElement> Read(IDbConnection connection, TaskActor actor, IReadOnlyDictionary<int, int> keys, int? projectId, bool withPeople);

    /// <summary>Writes it for the new tasks. The content of a template may have been written by hand or be old: check it as a request.</summary>
    /// <param name="taskIds">The number of the new task for each key.</param>
    /// <param name="projectId">The new project, or null when only tasks were made.</param>
    void Write(IUnitOfWork uow, TaskActor actor, IReadOnlyDictionary<int, int> taskIds, IReadOnlyDictionary<int, JsonElement> values, int? projectId);

    /// <summary>What belongs to the project itself.</summary>
    JsonElement? ReadProject(IDbConnection connection, TaskActor actor, int projectId) => null;

    /// <summary>Runs before the tasks are made.</summary>
    void WriteProject(IUnitOfWork uow, TaskActor actor, int projectId, JsonElement value) { }
}
