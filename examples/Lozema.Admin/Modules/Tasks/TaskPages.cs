using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

/// <summary>What every page of the tasks knows from the server, in the language of the reader. The type "TaskPage" in client.ts is the same.</summary>
public sealed class TaskPageModel
{
    /// <summary>Only for the page of one task.</summary>
    public int? TaskId { get; init; }
    public string? Title { get; init; }
    /// <summary>The signed-in person.</summary>
    public required int Me { get; init; }
    public required IReadOnlyDictionary<string, string> Priorities { get; init; }
    public required IReadOnlyDictionary<string, string> Kinds { get; init; }
    public required IReadOnlyDictionary<string, string> Visibilities { get; init; }
    public required IReadOnlyList<Workflow> Workflows { get; init; }
    /// <summary>The names of the rights the person has, such as "Create". The page hides what is missing, and the service refuses it in any case.</summary>
    public required IReadOnlyList<string> Rights { get; init; }
}

[PageAuthorize(TaskPermissions.View)]
public sealed class TaskPages(TaskActors actors, TaskDesk desk, ITextLocalizer texts, ISqlConnections connections) : Controller
{
    public const string Overview = "~/tasks", Mine = "~/tasks/mine";

    private static readonly string[] Known =
    [
        TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditTeam, TaskPermissions.EditProject, TaskPermissions.Assign, TaskPermissions.Archive, TaskPermissions.Restore, TaskPermissions.Delete,
        TaskPermissions.Export, TaskPermissions.Projects, TaskPermissions.Teams, TaskPermissions.Settings, TaskPermissions.All,
    ];

    [HttpGet(Overview)]
    public IActionResult First() => View("~/Modules/Tasks/Overview/OverviewPage.cshtml", Model());

    [HttpGet(Mine)]
    public IActionResult MyTasks() => View("~/Modules/Tasks/Mine/MyTasksPage.cshtml", Model());

    /// <summary>The same answer for a task that does not exist and one that the person may not see.</summary>
    [HttpGet("~/tasks/{id:int}")]
    public IActionResult One(int id)
    {
        using var connection = connections.NewFor<TaskRow>();
        var actor = actors.Current;
        try
        {
            return View("~/Modules/Tasks/Page/TaskPage.cshtml", ModelFor(connection, actor, texts, desk.Seen(connection, actor, id, null)));
        }
        catch (ValidationError)
        {
            return NotFound();
        }
    }

    private TaskPageModel Model()
    {
        using var connection = connections.NewFor<TaskRow>();
        return ModelFor(connection, actors.Current, texts);
    }

    /// <summary>For the pages of the other parts of the module.</summary>
    public static TaskPageModel ModelFor(System.Data.IDbConnection connection, TaskActor actor, ITextLocalizer texts, TaskRow? task = null)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return new()
        {
            TaskId = task?.TaskId,
            Title = task?.Title,
            Me = actor.UserId,
            Priorities = EnumNames.Of(typeof(TaskPriority), texts),
            Kinds = EnumNames.Of(typeof(TaskKind), texts),
            Visibilities = EnumNames.Of(typeof(TaskVisibility), texts),
            Workflows = WorkflowDesk.Read(connection, actor, null),
            Rights = [.. Known.Where(actor.Has).Select(right => right["Tasks:".Length..])],
        };
    }
}
