using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class CommentAddRequest : ServiceRequest
{
    /// <summary>The same for every try to add this one comment.</summary>
    public Guid? RequestId { get; set; }
    public int TaskId { get; set; }
    public CommentWish? Comment { get; set; }
}

public sealed class CommentEditRequest : ServiceRequest
{
    public int CommentId { get; set; }
    /// <summary>Of the comment as the person saw it.</summary>
    public int Version { get; set; }
    public string? Html { get; set; }
    public List<int>? Mentions { get; set; }
}

public sealed class CommentRequest : ServiceRequest
{
    public int CommentId { get; set; }
}

public sealed class CommentPinRequest : ServiceRequest
{
    public int CommentId { get; set; }
    public bool Pin { get; set; }
}

public sealed class CommentReactRequest : ServiceRequest
{
    public int CommentId { get; set; }
    /// <summary>One of <see cref="CommentReaction"/>.</summary>
    public string? Reaction { get; set; }
    public bool On { get; set; }
}

public sealed class CommentListRequest : ServiceRequest
{
    public int TaskId { get; set; }
    /// <summary>The oldest comment that the page has.</summary>
    public int? Before { get; set; }
}

public sealed class CommentAudienceRequest : ServiceRequest
{
    public int TaskId { get; set; }
    public bool IsInternal { get; set; }
}

public sealed class CommentListResponse : ServiceResponse
{
    /// <summary>The oldest first. An answer has the key of its comment as ParentId.</summary>
    public required IReadOnlyList<TaskComment> Comments { get; init; }
    /// <summary>Only in the first answer. They are also at their own place among the others.</summary>
    public required IReadOnlyList<TaskComment> Pinned { get; init; }
    public required bool HasOlder { get; init; }
    /// <summary>The tasks that the texts name, such as T-1042, as far as the reader sees them.</summary>
    public required IReadOnlyList<NamedTask> Tasks { get; init; }
    public required CommentCounts Counts { get; init; }
    public required bool MayWrite { get; init; }
    /// <summary>Whether this person may read and write internal notes.</summary>
    public required bool MayWriteInternal { get; init; }
    public required bool MayPin { get; init; }
}

public sealed class CommentResponse : ServiceResponse
{
    public required TaskComment Comment { get; init; }
    public required IReadOnlyList<NamedTask> Tasks { get; init; }
}

public sealed class CommentVersionsResponse : ServiceResponse
{
    public required IReadOnlyList<CommentVersion> Versions { get; init; }
}

/// <summary>TM-09. The contract in words: docs/tasks/api.md.</summary>
[Route("Services/Tasks/Comment/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class CommentEndpoint(TaskActors actors, TaskComments comments) : ServiceEndpoint
{
    [HttpPost]
    public CommentListResponse List(IDbConnection connection, CommentListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        var found = comments.Read(connection, actor, request.TaskId, request.Before, pinned: false);
        var pinned = request.Before is null ? comments.Read(connection, actor, request.TaskId, null, pinned: true) : [];
        var first = found.FirstOrDefault(one => one.ParentId is null)?.CommentId;
        var isOpen = TaskComments.IsOpen(connection, request.TaskId);
        return new()
        {
            Comments = found, Pinned = pinned,
            HasOlder = found.Count(one => one.ParentId is null) == TaskComments.OnePage && comments.Read(connection, actor, request.TaskId, first, pinned: false).Count > 0,
            Tasks = TaskComments.TasksIn(connection, actor, found.Concat(pinned).Select(one => one.Html)), Counts = comments.Count(connection, actor, request.TaskId),
            MayWrite = isOpen && actor.Has(TaskCommentPermissions.Write), MayWriteInternal = isOpen && actor.Has(TaskCommentPermissions.Internal),
            MayPin = isOpen && actor.Has(TaskCommentPermissions.Write) && TaskAccess.RightsTo(connection, actor, [request.TaskId])[request.TaskId].MayEdit,
        };
    }

    [HttpPost]
    public CommentResponse Add(IUnitOfWork uow, CommentAddRequest request, [FromServices] HandledRequests handled)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(handled);
        if (!handled.IsNew(uow.Connection, request.RequestId, "TaskComment.Add", request))
            return Shown(uow.Connection, HandledRequests.RecordOf(uow.Connection, request.RequestId!.Value));
        var id = comments.Add(uow, actors.Current, request.TaskId, request.Comment ?? new());
        HandledRequests.Remember(uow.Connection, request.RequestId!.Value, id);
        return Shown(uow.Connection, id);
    }

    [HttpPost]
    public CommentResponse Edit(IUnitOfWork uow, CommentEditRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        comments.Edit(uow, actors.Current, request.CommentId, request.Version, request.Html, request.Mentions);
        return Shown(uow.Connection, request.CommentId);
    }

    [HttpPost]
    public ServiceResponse Remove(IUnitOfWork uow, CommentRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        comments.Remove(uow, actors.Current, request.CommentId);
        return new();
    }

    [HttpPost]
    public ServiceResponse Pin(IUnitOfWork uow, CommentPinRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        comments.Pin(uow, actors.Current, request.CommentId, request.Pin);
        return new();
    }

    [HttpPost]
    public CommentResponse React(IUnitOfWork uow, CommentReactRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        comments.React(uow, actors.Current, request.CommentId, request.Reaction, request.On);
        return Shown(uow.Connection, request.CommentId);
    }

    /// <summary>What a comment said before it was changed.</summary>
    [HttpPost]
    public CommentVersionsResponse Versions(IDbConnection connection, CommentRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { Versions = comments.Versions(connection, actors.Current, request.CommentId) };
    }

    /// <summary>The person has seen everything up to this comment. Nobody else is told.</summary>
    [HttpPost]
    public ServiceResponse MarkRead(IUnitOfWork uow, CommentRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        comments.MarkRead(uow.Connection, actors.Current, request.CommentId);
        return new();
    }

    /// <summary>Who can be named here: only people who may read what is written.</summary>
    [HttpPost]
    public PeopleResponse People(IDbConnection connection, CommentAudienceRequest request, [FromServices] TaskDesk desk)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(desk);
        var actor = actors.Current;
        desk.Seen(connection, actor, request.TaskId, null);
        var ids = actor.Has(request.IsInternal ? TaskCommentPermissions.Internal : TaskCommentPermissions.Write) ? comments.Audience(connection, actor, request.TaskId, request.IsInternal) : [];
        return new() { People = [.. connection.Query<PersonChoice>("""SELECT "UserId", "DisplayName" AS "Name" FROM "Users" WHERE "UserId" = ANY(@ids) ORDER BY "DisplayName", "UserId" """, new { ids = ids.ToArray() })] };
    }

    private CommentResponse Shown(IDbConnection connection, int commentId)
    {
        var actor = actors.Current;
        var comment = comments.One(connection, actor, commentId);
        return new() { Comment = comment, Tasks = TaskComments.TasksIn(connection, actor, [comment.Html]) };
    }
}
