using System.Data;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Approvals;

/// <summary>The signed-in person, with the rights of this moment.</summary>
public sealed record Approver(int UserId, int CompanyId, Func<string, bool> Has);

/// <summary>
/// What can be approved. Approvals know nothing about it but this contract: a module whose records need approvals writes one class and
/// registers it with <c>AddSingleton&lt;IApprovalSubject, …&gt;</c>. The key and the name are those of its notices.
/// </summary>
public interface IApprovalSubject : INoticeSubject
{
    /// <summary>The right to see such things at all. Whoever has it for no kind of thing has no business with approvals.</summary>
    string ViewRight { get; }

    /// <summary>The right that somebody needs to decide.</summary>
    string Right { get; }

    /// <summary>Where a notice leads.</summary>
    string Address(int id);

    /// <summary>Those of these people who may read the thing. Whoever may not cannot be asked, and cannot decide for somebody else either.</summary>
    IReadOnlyCollection<int> Seeing(IDbConnection connection, int companyId, int id, IReadOnlyCollection<int> userIds);

    /// <summary>Whether this person may ask for an approval of it now, and take the question back.</summary>
    bool MayAsk(IDbConnection connection, Approver actor, int id);

    /// <summary>Who did the work. With separated duties they do not approve it.</summary>
    IReadOnlyCollection<int> Doers(IDbConnection connection, int id);

    /// <summary>Somebody who does not see the thing yet was asked. The subject lets them in with the rights of the actor, or refuses.</summary>
    void LetIn(IUnitOfWork uow, Approver actor, int id, IReadOnlyCollection<int> userIds);

    /// <summary>For the history of the thing.</summary>
    /// <param name="state">One of <see cref="ApprovalState"/>. Waiting means that somebody has just asked.</param>
    void Happened(IUnitOfWork uow, Approver actor, int id, int approvalId, string state);

    /// <summary>Tells a person in the way that they chose for notices about such things.</summary>
    void Tell(IDbConnection connection, int userId, NoticeWish wish);
}
