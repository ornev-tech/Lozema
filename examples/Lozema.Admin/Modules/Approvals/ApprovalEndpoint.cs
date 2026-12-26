using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Notices;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Approvals;

public sealed class ApprovalListRequest : ServiceRequest
{
    public string? Subject { get; set; }
    public int SubjectId { get; set; }
}

public sealed class ApprovalListResponse : ServiceResponse
{
    /// <summary>The newest first.</summary>
    public required IReadOnlyList<Approval> Approvals { get; init; }
    public required bool MayAsk { get; init; }
}

public sealed class ApprovalPerson
{
    public required int UserId { get; init; }
    public required string Name { get; init; }
}

public sealed class ApprovalPeopleResponse : ServiceResponse
{
    public required IReadOnlyList<ApprovalPerson> People { get; init; }
}

public sealed class ApprovalAskRequest : ServiceRequest
{
    /// <summary>The same in every try, so that one wish asks once.</summary>
    public Guid? RequestId { get; set; }
    public string? Subject { get; set; }
    public int SubjectId { get; set; }
    public List<int>? UserIds { get; set; }
    /// <summary>One after the other in the order of the list, or all at once.</summary>
    public bool InOrder { get; set; }
    public string? Note { get; set; }
}

public sealed class ApprovalDecideRequest : ServiceRequest
{
    public int ApprovalId { get; set; }
    public int Position { get; set; }
    public string? Decision { get; set; }
    public string? Comment { get; set; }
}

public sealed class ApprovalPassRequest : ServiceRequest
{
    public int ApprovalId { get; set; }
    public int Position { get; set; }
    public int UserId { get; set; }
}

public sealed class ApprovalRequest : ServiceRequest
{
    public int ApprovalId { get; set; }
}

public sealed class WaitingResponse : ServiceResponse
{
    public required IReadOnlyList<WaitingDecision> Decisions { get; init; }
}

public sealed class StandInRequest : ServiceRequest
{
    public int StandInUserId { get; set; }
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    public string? TimeZone { get; set; }
}

public sealed class RemoveStandInRequest : ServiceRequest
{
    public int StandInId { get; set; }
}

public sealed class StandInsResponse : ServiceResponse
{
    public required IReadOnlyList<StandIn> StandIns { get; init; }
}

public sealed class ApprovalPolicy : ServiceResponse
{
    public bool SeparateDuties { get; set; }
}

public sealed class ApprovalPolicyRequest : ServiceRequest
{
    public bool SeparateDuties { get; set; }
}

/// <summary>
/// TM-14. For everybody who may see one kind of thing that is approved; <see cref="ApprovalDesk"/> asks that first, and then decides with the subject for each thing. The contract in words:
/// docs/tasks/approvals.md.
/// </summary>
[Route("Services/Approvals/Approval/[action]")]
[ConnectionKey("Default"), ServiceAuthorize]
public sealed class ApprovalEndpoint(ApprovalDesk desk, HandledRequests handled, NoticeStore people, IEnumerable<IApprovalSubject> subjects) : ServiceEndpoint
{
    /// <summary>Before every service, also one that is added later: see <see cref="ApprovalDesk.Current"/>.</summary>
    public override void OnActionExecuting(Microsoft.AspNetCore.Mvc.Filters.ActionExecutingContext context)
    {
        _ = desk.Current;
        base.OnActionExecuting(context);
    }

    [HttpPost]
    public ApprovalListResponse List(IDbConnection connection, ApprovalListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Now(connection, desk.Current, request.Subject, request.SubjectId);
    }

    [HttpPost]
    public ApprovalPeopleResponse People(IDbConnection connection, ApprovalListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { People = [.. desk.Candidates(connection, desk.Current, people, request.Subject ?? "", request.SubjectId).Select(one => new ApprovalPerson { UserId = one.Key, Name = one.Value })] };
    }

    [HttpPost]
    public ApprovalListResponse Ask(IUnitOfWork uow, ApprovalAskRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var actor = desk.Current;
        if (handled.IsNew(uow.Connection, request.RequestId, "Approvals.Ask", request))
            desk.Ask(uow, actor, request.Subject ?? "", request.SubjectId, request.UserIds, request.InOrder, request.Note);
        return Now(uow.Connection, actor, request.Subject, request.SubjectId);
    }

    [HttpPost]
    public ServiceResponse Decide(IUnitOfWork uow, ApprovalDecideRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Decide(uow, desk.Current, request.ApprovalId, request.Position, request.Decision, request.Comment);
        return new();
    }

    [HttpPost]
    public ServiceResponse Pass(IUnitOfWork uow, ApprovalPassRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Pass(uow, desk.Current, request.ApprovalId, request.Position, request.UserId);
        return new();
    }

    [HttpPost]
    public ServiceResponse Withdraw(IUnitOfWork uow, ApprovalRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        desk.Withdraw(uow, desk.Current, request.ApprovalId);
        return new();
    }

    [HttpPost]
    public WaitingResponse Waiting(IDbConnection connection) => new() { Decisions = desk.Waiting(connection, desk.Current) };

    [HttpPost]
    public StandInsResponse StandIns(IDbConnection connection) => new() { StandIns = desk.StandInsOf(connection, desk.Current.UserId) };

    [HttpPost]
    public StandInsResponse AddStandIn(IUnitOfWork uow, StandInRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.AddStandIn(uow, desk.Current, request.StandInUserId, request.FromDate, request.ToDate, request.TimeZone);
        return StandIns(uow.Connection);
    }

    [HttpPost]
    public StandInsResponse RemoveStandIn(IUnitOfWork uow, RemoveStandInRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.RemoveStandIn(uow, desk.Current, request.StandInId);
        return StandIns(uow.Connection);
    }

    [HttpPost, ServiceAuthorize(SettingsPermissions.System)]
    public ApprovalPolicy Policy(IDbConnection connection) => new() { SeparateDuties = ApprovalDesk.IsSeparate(connection, desk.Current.CompanyId) };

    [HttpPost, ServiceAuthorize(SettingsPermissions.System)]
    public ApprovalPolicy SetPolicy(IUnitOfWork uow, ApprovalPolicyRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.SetSeparate(uow.Connection, desk.Current, request.SeparateDuties);
        return Policy(uow.Connection);
    }

    private ApprovalListResponse Now(IDbConnection connection, Approver actor, string? subject, int subjectId) => new()
    {
        Approvals = desk.List(connection, actor, subject ?? "", subjectId),
        MayAsk = subjects.First(one => one.Key == subject).MayAsk(connection, actor, subjectId) && ApprovalDesk.StateOf(connection, subject!, subjectId) is not ApprovalState.Waiting,
    };
}
