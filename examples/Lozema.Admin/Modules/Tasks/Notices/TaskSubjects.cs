using System.Data;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

/// <summary>The title of a task in a notice, only for whoever sees the task at that moment.</summary>
public sealed class TaskSubject(TaskActors actors, IUserAccessor users) : INoticeSubject
{
    public const string Named = "task";
    public string Key => Named;

    public string Name(IDbConnection connection, int userId, string id) =>
        $"""(SELECT xt."Title" FROM "Tasks" xt WHERE xt."TaskId" = {id} AND {TaskAccess.SeesTask(ActorOf(actors, users, connection, userId), "xt")})""";

    /// <summary>The rights of the signed-in person are known already.</summary>
    internal static TaskActor ActorOf(TaskActors actors, IUserAccessor users, IDbConnection connection, int userId) =>
        users.User?.GetIdentifier() == userId.ToString(CultureInfo.InvariantCulture) ? actors.Current : actors.Of(connection, userId);
}

public sealed class ProjectSubject(TaskActors actors, IUserAccessor users) : INoticeSubject
{
    public const string Named = "project";
    public string Key => Named;

    public string Name(IDbConnection connection, int userId, string id) =>
        $"""(SELECT xp."Name" FROM "Projects" xp WHERE xp."ProjectId" = {id} AND {TaskAccess.SeesProject(TaskSubject.ActorOf(actors, users, connection, userId), "xp")})""";
}
