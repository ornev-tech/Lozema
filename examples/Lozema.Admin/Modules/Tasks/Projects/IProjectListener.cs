namespace Lozema.Admin.Tasks;

/// <summary>How another part of the module hears about projects. Register it with <c>AddSingleton&lt;IProjectListener, …&gt;</c>. It runs in the transaction of the change.</summary>
public interface IProjectListener
{
    /// <summary>People who were named as owner, manager, member or viewer and were none of these before. Members of a team that joined are not among them.</summary>
    void Joined(IUnitOfWork uow, TaskActor actor, int projectId, IReadOnlyList<int> userIds);
}
