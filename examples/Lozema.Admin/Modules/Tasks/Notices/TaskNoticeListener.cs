using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

/// <summary>
/// Turns changes, comments and projects into notices. One change tells each person at most once, with what concerns them most, and never
/// the one who made it.
/// </summary>
public sealed class TaskNoticeListener(TaskNotices notices) : ITaskListener, ITaskCommentListener, IProjectListener
{
    private static readonly AsyncLocal<bool> withoutReviews = new();

    /// <summary>While somebody becomes a reviewer because their approval is asked for. They hear of the approval, and that is enough.</summary>
    internal static void WithoutReviews(Action act)
    {
        withoutReviews.Value = true;
        try
        {
            act();
        }
        finally
        {
            withoutReviews.Value = false;
        }
    }

    public void Happened(IUnitOfWork uow, TaskActor actor, TaskRow task, IReadOnlyList<TaskEvent> events)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(task);
        ArgumentNullException.ThrowIfNull(events);
        var told = new Dictionary<int, string>();
        // What is said to somebody directly comes first and is said for a muted task as well.
        foreach (var one in events.Where(one => one.Kind == TaskEventKinds.Assigned && one.Data.To is not null))
            told.TryAdd(int.Parse(one.Data.To!, CultureInfo.InvariantCulture), TaskNoticeKinds.Assigned);
        foreach (var (role, kind) in new[] { (TaskPersonRole.Assignee, TaskNoticeKinds.Assigned), (TaskPersonRole.Reviewer, TaskNoticeKinds.Review) })
            foreach (var id in events.Where(one => one.Kind == TaskEventKinds.People && one.Data.Role == role).SelectMany(one => one.Data.Added ?? []))
                told.TryAdd(id, kind);

        if (events.Select(KindOf).OfType<(int Rank, string Kind)>().OrderBy(one => one.Rank).Select(one => one.Kind).FirstOrDefault() is { } general)
        {
            var others = TaskNotices.Concerned(task).Except(told.Keys).Where(id => id != actor.UserId).ToArray();
            foreach (var id in others.Except(uow.Connection.Query<int>("""SELECT "UserId" FROM "TaskMutes" WHERE "TaskId" = @TaskId AND "UserId" = ANY(@others)""", new { task.TaskId, others })))
                told[id] = general;
        }
        told.Remove(actor.UserId);
        if (withoutReviews.Value)
            foreach (var id in told.Where(one => one.Value == TaskNoticeKinds.Review).Select(one => one.Key).ToList())
                told.Remove(id);
        Tell(uow, actor, task, told, isInternal: false);
    }

    private static (int Rank, string Kind)? KindOf(TaskEvent one) => one.Kind switch
    {
        TaskEventKinds.Status when one.Data.IsReopening => (1, TaskNoticeKinds.Reopened),
        TaskEventKinds.Status when one.Data.IsCompletion => (2, TaskNoticeKinds.Completed),
        TaskEventKinds.Status => (3, TaskNoticeKinds.Status),
        // The part for dependencies tells it on the task that became free.
        "unblocked" => (4, TaskNoticeKinds.Unblocked),
        TaskEventKinds.Priority => (5, TaskNoticeKinds.Priority),
        TaskEventKinds.Due => (6, TaskNoticeKinds.Due),
        _ => null,
    };

    public void Said(IUnitOfWork uow, TaskActor actor, TaskRow task, TaskComment comment, IReadOnlyList<int> mentioned, bool isNew)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(task);
        ArgumentNullException.ThrowIfNull(comment);
        ArgumentNullException.ThrowIfNull(mentioned);
        var told = mentioned.Distinct().ToDictionary(id => id, _ => TaskNoticeKinds.Mentioned);
        if (isNew)
        {
            // Whoever wrote in the same thread waits for the answer, also without another part in the task.
            var others = TaskNotices.Concerned(task).Concat(uow.Connection.Query<int>("""
                SELECT "UserId" FROM "TaskComments" WHERE ("CommentId" = @ParentId OR "ParentId" = @ParentId) AND "RemovedDate" IS NULL
                """, new { comment.ParentId })).Distinct().Except(told.Keys).ToArray();
            foreach (var id in others.Except(uow.Connection.Query<int>("""SELECT "UserId" FROM "TaskMutes" WHERE "TaskId" = @TaskId AND "UserId" = ANY(@others)""", new { task.TaskId, others })))
                told[id] = TaskNoticeKinds.Commented;
        }
        told.Remove(actor.UserId);
        Tell(uow, actor, task, told, comment.IsInternal);
    }

    public void Joined(IUnitOfWork uow, TaskActor actor, int projectId, IReadOnlyList<int> userIds)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(userIds);
        var name = TaskNotices.NameOf(uow.Connection, actor.UserId);
        foreach (var id in userIds.Where(id => id != actor.UserId))
            notices.Tell(uow.Connection, id, [new(TaskNoticeKinds.Project, TaskNotices.AddressOfProject(projectId), [name], ProjectSubject.Named, projectId)]);
    }

    private void Tell(IUnitOfWork uow, TaskActor actor, TaskRow task, Dictionary<int, string> told, bool isInternal)
    {
        if (told.Count == 0)
            return;
        var name = TaskNotices.NameOf(uow.Connection, actor.UserId);
        foreach (var id in notices.Seeing(uow.Connection, actor.CompanyId, task.TaskId!.Value, told.Keys, isInternal))
            notices.Tell(uow.Connection, id, [TaskNotices.About(task.TaskId.Value, told[id], name)]);
    }
}
