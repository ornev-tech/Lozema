using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TemplatesResponse : ServiceResponse
{
    public required IReadOnlyList<TemplateInfo> Templates { get; init; }
    /// <summary>Whether the reader may share one with everybody.</summary>
    public required bool MayShare { get; init; }
}

public sealed class TemplateRequest : ServiceRequest
{
    public int TemplateId { get; set; }
}

public sealed class TemplateResponse : ServiceResponse
{
    public required TemplateInfo Entity { get; init; }
    public required TemplateContent Content { get; init; }
    /// <summary>The name of each number of a person in it.</summary>
    public required IReadOnlyDictionary<string, string> People { get; init; }
}

public sealed class TemplateSaveRequest : ServiceRequest
{
    /// <summary>The same for every try to add this one template. Only for a new one.</summary>
    public Guid? RequestId { get; set; }
    public int? TemplateId { get; set; }
    public int? Version { get; set; }
    /// <summary>For a change only what is different.</summary>
    public TemplateWish? Entity { get; set; }
}

public sealed class TemplateFromRequest : ServiceRequest
{
    public Guid? RequestId { get; set; }
    /// <summary>One of both.</summary>
    public int? TaskId { get; set; }
    public int? ProjectId { get; set; }
    public string? Name { get; set; }
    public string? Note { get; set; }
    public bool IsShared { get; set; }
    /// <summary>For a project.</summary>
    public bool WithTasks { get; set; }
    public bool WithPeople { get; set; }
}

public sealed class TemplateSaveResponse : ServiceResponse
{
    public required int TemplateId { get; init; }
    /// <summary>Tasks that the person may not show to others and that are therefore missing in the shared template. Zero when the request arrives again.</summary>
    public int TasksLeftOut { get; init; }
}

public sealed class TemplateUseRequest : ServiceRequest
{
    public Guid? RequestId { get; set; }
    public int TemplateId { get; set; }
    /// <summary>The day 0 of the template. Without one the new tasks have no days.</summary>
    public DateOnly? StartDate { get; set; }
    /// <summary>What the person chose for the first task, such as a title or a project. It wins over the template.</summary>
    public TaskRow? Task { get; set; }
    /// <summary>For a template of a project. It needs a Code and a Name.</summary>
    public ProjectRow? Project { get; set; }
}

public sealed class TemplateUseResponse : ServiceResponse
{
    /// <summary>One of <see cref="TemplateKind"/>, and the number of the new task or project.</summary>
    public required string Kind { get; init; }
    public required int Id { get; init; }
    public required int PeopleLeftOut { get; init; }
}

[Route("Services/Tasks/Template/[action]")]
[ConnectionKey(typeof(TaskTemplateRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class TemplateEndpoint(TaskActors actors, TemplateDesk desk) : ServiceEndpoint
{
    [HttpPost]
    public TemplatesResponse List(IDbConnection connection, ServiceRequest request)
    {
        var actor = actors.Current;
        return new() { Templates = TemplateDesk.List(connection, actor), MayShare = actor.Has(TemplatePermissions.Share) };
    }

    [HttpPost]
    public TemplateResponse Retrieve(IDbConnection connection, TemplateRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var (info, content) = desk.Read(connection, actors.Current, request.TemplateId);
        var tasks = content.Tasks ?? content.Project!.Tasks;
        var people = tasks.SelectMany(task => task.AssigneeIds.Concat(task.ReviewerIds).Append(task.AssigneeId ?? 0))
            .Concat((content.Project?.Members ?? []).Select(one => one.UserId)).Append(content.Project?.ManagerId ?? 0);
        return new() { Entity = info, Content = content, People = TaskDesk.NamesOf(connection, people) };
    }

    [HttpPost]
    public TemplateSaveResponse Create(IUnitOfWork uow, TemplateSaveRequest request, [FromServices] HandledRequests handled)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Once(uow, request.RequestId, "Template.Create", request, handled, () => (desk.Save(uow, actors.Current, null, request.Entity ?? new(), null), 0));
    }

    [HttpPost]
    public TemplateSaveResponse Update(IUnitOfWork uow, TemplateSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { TemplateId = desk.Save(uow, actors.Current, request.TemplateId ?? 0, request.Entity ?? new(), request.Version) };
    }

    /// <summary>A template from a task with its subtasks, or from a project, as far as this person sees them.</summary>
    [HttpPost]
    public TemplateSaveResponse Take(IUnitOfWork uow, TemplateFromRequest request, [FromServices] HandledRequests handled, [FromServices] TaskPlans plans)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(plans);
        return Once(uow, request.RequestId, "Template.Take", request, handled, () =>
        {
            var actor = actors.Current;
            var wish = new TemplateWish { Kind = request.ProjectId is null ? TemplateKind.Task : TemplateKind.Project, Name = request.Name, Note = request.Note, IsShared = request.IsShared, Content = new() };
            int closed;
            if (request.ProjectId is int projectId)
                (wish.Content.Project, closed) = plans.ProjectAsTemplate(uow.Connection, actor, projectId, request.WithTasks, request.WithPeople, onlyOpen: request.IsShared);
            else
                (wish.Content.Tasks, closed) = plans.TaskAsTemplate(uow.Connection, actor, request.TaskId ?? 0, request.WithPeople, onlyOpen: request.IsShared);
            return (desk.Save(uow, actor, null, wish, null, mayShare: request.IsShared || closed == 0), request.IsShared ? closed : 0);
        });
    }

    [HttpPost]
    public ServiceResponse Delete(IUnitOfWork uow, TemplateRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Delete(uow, actors.Current, request.TemplateId);
        return new();
    }

    [HttpPost]
    public TemplateUseResponse Use(IUnitOfWork uow, TemplateUseRequest request, [FromServices] HandledRequests handled)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handled);
        var actor = actors.Current;
        var isNew = handled.IsNew(uow.Connection, request.RequestId, "Template.Use", request);
        if (!isNew)
        {
            // The template may have been deleted since. What was asked for tells the kind as well.
            var kind = request.Project is null ? TemplateKind.Task : TemplateKind.Project;
            return new() { Kind = kind, Id = HandledRequests.RecordOf(uow.Connection, request.RequestId!.Value), PeopleLeftOut = 0 };
        }
        var made = desk.Use(uow, actor, request.TemplateId, request.Task, request.Project, request.StartDate);
        HandledRequests.Remember(uow.Connection, request.RequestId!.Value, made.Id);
        return new() { Kind = request.Project is null ? TemplateKind.Task : TemplateKind.Project, Id = made.Id, PeopleLeftOut = made.PeopleLeftOut };
    }

    private static TemplateSaveResponse Once(IUnitOfWork uow, Guid? requestId, string action, ServiceRequest request, HandledRequests handled, Func<(int Id, int LeftOut)> make)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(handled);
        if (!handled.IsNew(uow.Connection, requestId, action, request))
            return new() { TemplateId = HandledRequests.RecordOf(uow.Connection, requestId!.Value) };
        var (id, leftOut) = make();
        HandledRequests.Remember(uow.Connection, requestId!.Value, id);
        return new() { TemplateId = id, TasksLeftOut = leftOut };
    }
}
