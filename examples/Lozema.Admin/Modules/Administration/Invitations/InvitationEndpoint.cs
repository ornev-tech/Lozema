using System.Data;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

public sealed class InvitationListRequest : ListRequest
{
    /// <summary>Only the invitations in this state, one of <see cref="InvitationRow"/>.</summary>
    public string? State { get; set; }
}

public sealed class OneInvitationRequest : ServiceRequest
{
    public int? InvitationId { get; set; }
}

/// <summary>Invitations are never deleted: a withdrawn one stays in the list.</summary>
[Route("Services/Administration/Invitation/[action]")]
[ConnectionKey(typeof(InvitationRow)), ServiceAuthorize(typeof(InvitationRow))]
public sealed class InvitationEndpoint(InvitationService invitations) : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(InvitationRow)), RequiresRecentPassword]
    public InvitationLinkResponse Create(IUnitOfWork uow, InvitationRequest request) => invitations.Create(uow, request, Site);

    [HttpPost, AuthorizeUpdate(typeof(InvitationRow)), RequiresRecentPassword]
    public InvitationLinkResponse Resend(IUnitOfWork uow, OneInvitationRequest request) => invitations.Resend(uow, IdIn(request), Site);

    [HttpPost, AuthorizeUpdate(typeof(InvitationRow)), RequiresRecentPassword]
    public ServiceResponse Withdraw(IUnitOfWork uow, OneInvitationRequest request)
    {
        invitations.Withdraw(uow, IdIn(request));
        return new();
    }

    [HttpPost, AuthorizeList(typeof(InvitationRow))]
    public Task<ListResponse<InvitationRow>> List(IDbConnection connection, InvitationListRequest request, [FromServices] IInvitationListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    /// <summary>The start of every address of this application, as the person who invites sees it.</summary>
    private string Site => $"{Request.Scheme}://{Request.Host}{Request.PathBase}";

    private static int IdIn(OneInvitationRequest request) => Required.Of(request?.InvitationId, nameof(OneInvitationRequest.InvitationId));
}

public interface IInvitationListHandler : IListHandlerAsync<InvitationRow>;

public sealed class InvitationListHandler(IRequestContext context) : SearchListHandler<InvitationRow>(context), IInvitationListHandler
{
    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        if ((Request as InvitationListRequest)?.State is { Length: > 0 } state)
            query.Where(InvitationRow.Fields.State == state);
    }
}
