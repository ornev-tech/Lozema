using System.Data;
using Lozema.Admin.Approvals;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

[NestedPermissionKeys, DisplayText("إدارة المهام")]
public static class TaskApprovalPermissions
{
    [DescriptionText("الموافقة على المهام عند طلبها منه"), ImplicitPermission(TaskPermissions.View)]
    public const string Approve = "Tasks:Approve";
}

public static class TaskApprovalEvents
{
    /// <summary>"To" of the first is the key of the approval. "From" of the second is that key, and "To" one of <see cref="ApprovalState"/>.</summary>
    public const string Asked = "approvalAsked", Decided = "approvalDecided";
}

[NestedLocalTexts(Prefix = "Site.TaskApprovalRules.")]
public static class TaskApprovalTexts
{
    public static readonly LocalText ApprovalNeeded = "هذه الحالة تحتاج إلى موافقة أولًا. اطلبها من قسم الموافقات في المهمة.";
    public static readonly LocalText CannotSee = "من اخترته لا يرى هذه المهمة. اجعلها مرئية له أولًا.";
}

/// <summary>TM-14.1. Tasks as something that can be approved.</summary>
public sealed class TaskApprovalSubject(TaskActors actors, IUserAccessor users, TaskDesk desk, TaskEvents events, TaskNotices notices, ITextLocalizer texts) : IApprovalSubject
{
    public string Key => TaskSubject.Named;
    public string ViewRight => TaskPermissions.View;
    public string Right => TaskApprovalPermissions.Approve;

    public string Name(IDbConnection connection, int userId, string id) => new TaskSubject(actors, users).Name(connection, userId, id);

    public string Address(int id) => TaskNotices.AddressOf(id);

    public IReadOnlyCollection<int> Seeing(IDbConnection connection, int companyId, int id, IReadOnlyCollection<int> userIds) => notices.Seeing(connection, companyId, id, userIds);

    public bool MayAsk(IDbConnection connection, Approver actor, int id)
    {
        var known = ActorOf(actor);
        return TaskAccess.RightsTo(connection, known, [id]).TryGetValue(id, out var rights) && rights.MayEdit && TaskComments.IsOpen(connection, id)
            && TaskState.IsOpen(connection.Query<string>("""SELECT "State" FROM "Tasks" WHERE "TaskId" = @id""", new { id }).Single());
    }

    /// <summary>The people it is assigned to, or its owner when there are none.</summary>
    public IReadOnlyCollection<int> Doers(IDbConnection connection, int id)
    {
        var assigned = connection.Query<int>($"""
            SELECT "AssigneeId" FROM "Tasks" WHERE "TaskId" = @id AND "AssigneeId" IS NOT NULL
            UNION SELECT "UserId" FROM "TaskPeople" WHERE "TaskId" = @id AND "Role" = '{TaskPersonRole.Assignee}'
            """, new { id }).ToList();
        return assigned.Count > 0 ? assigned : [connection.Query<int>("""SELECT "OwnerId" FROM "Tasks" WHERE "TaskId" = @id""", new { id }).Single()];
    }

    /// <summary>They become reviewers of the task, with everything that the task desk asks of the actor for that.</summary>
    public void LetIn(IUnitOfWork uow, Approver actor, int id, IReadOnlyCollection<int> userIds)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(userIds);
        if (userIds.Count == 0)
            return;
        var known = ActorOf(actor);
        if (!known.Has(TaskPermissions.Assign) || !TaskAccess.RightsTo(uow.Connection, known, [id])[id].MayEdit)
            throw new ValidationError("CannotSee", "UserIds", TaskApprovalTexts.CannotSee.ToString(texts));
        var reviewers = desk.Seen(uow.Connection, known, id, null).ReviewerIds!;
        TaskNoticeListener.WithoutReviews(() => desk.Update(uow, known, id, new TaskRow { ReviewerIds = [.. reviewers.Union(userIds)] }, version: null));
    }

    public void Happened(IUnitOfWork uow, Approver actor, int id, int approvalId, string state)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var known = ActorOf(actor);
        var key = approvalId.ToString(CultureInfo.InvariantCulture);
        events.Tell(uow, known, desk.Seen(uow.Connection, known, id, null),
            [state == ApprovalState.Waiting ? (TaskApprovalEvents.Asked, new() { To = key }) : (TaskApprovalEvents.Decided, new TaskEventData { From = key, To = state })]);
    }

    public void Tell(IDbConnection connection, int userId, NoticeWish wish) => notices.Tell(connection, userId, [wish]);

    private static TaskActor ActorOf(Approver actor) => new(actor.UserId, actor.CompanyId, actor.Has);
}

/// <summary>Keeps a status that needs an approval closed until there is one. It holds for every way a task changes, also for rules and many tasks at once.</summary>
public sealed class TaskApprovalListener(ITextLocalizer texts, TimeProvider clock) : ITaskListener
{
    public void Check(IUnitOfWork uow, TaskActor actor, TaskRow? before, TaskRow after)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(after);
        if (before?.StatusId == after.StatusId || !uow.Connection.Query<bool>("""SELECT "NeedsApproval" FROM "TaskStatuses" WHERE "StatusId" = @StatusId""", new { after.StatusId }).Single())
            return;
        if (before is null || ApprovalDesk.StateOf(uow.Connection, TaskSubject.Named, after.TaskId!.Value) != ApprovalState.Approved)
            throw new ValidationError("ApprovalNeeded", nameof(TaskRow.StatusId), TaskApprovalTexts.ApprovalNeeded.ToString(texts));
    }

    public void Happened(IUnitOfWork uow, TaskActor actor, TaskRow task, IReadOnlyList<TaskEvent> events)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(task);
        ArgumentNullException.ThrowIfNull(events);
        // Work that begins again needs a new yes.
        if (events.Any(one => one.Data.IsReopening))
            ApprovalDesk.Spend(uow.Connection, TaskSubject.Named, task.TaskId!.Value, clock.GetUtcNow());
        if (events.Any(one => one.Kind == TaskEventKinds.Archived || (one.Kind == TaskEventKinds.Status && !TaskState.IsOpen(one.Data.ToState))))
            ApprovalDesk.Close(uow.Connection, TaskSubject.Named, task.TaskId!.Value, clock.GetUtcNow());
    }
}
