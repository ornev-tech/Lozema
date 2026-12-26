using System.Data;
using System.Globalization;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

/// <summary>Reads, adds and changes people. There is no way to delete them.</summary>
[Route("Services/Administration/User/[action]")]
[ConnectionKey(typeof(UserRow)), ServiceAuthorize(typeof(UserRow))]
public sealed class UserEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(UserRow)), RequiresRecentPassword]
    public Task<SaveResponse> Create(IUnitOfWork uow, SaveRequest<UserRow> request, [FromServices] IUserSaveHandler handler,
        CancellationToken cancellationToken) => handler.CreateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeUpdate(typeof(UserRow)), RequiresRecentPassword]
    public Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<UserRow> request, [FromServices] IUserSaveHandler handler,
        CancellationToken cancellationToken) => handler.UpdateAsync(uow, request, cancellationToken);

    /// <summary>
    /// For a person who lost both the phone and the recovery codes. The password alone opens the account until they turn it on again,
    /// so it follows the same rules as a new password, and ends all their sessions.
    /// </summary>
    [HttpPost, AuthorizeUpdate(typeof(UserRow)), RequiresRecentPassword]
    public ServiceResponse TurnOffSecondStep(IUnitOfWork uow, PersonRequest request, [FromServices] AccessRules rules,
        [FromServices] SecondFactorService factors, [FromServices] IAccountSessionManager sessions)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(rules);
        ArgumentNullException.ThrowIfNull(factors);
        ArgumentNullException.ThrowIfNull(sessions);
        var id = request.UserId ?? throw new ValidationError("ArgumentNull", "UserId", "Send the UserId.");
        rules.ChangePerson(uow, id, () =>
        {
            var person = uow.Connection.ById<UserRow>(id, query => query.Select(UserRow.Fields.UserId, UserRow.Fields.Username));
            if (factors.TurnOff(uow.Connection, id, person.Username!))
                uow.OnCommit += () => sessions.EndAll(id.ToString(CultureInfo.InvariantCulture), AccountSessionEndReason.TwoFactorReset);
        });
        return new();
    }

    [HttpPost, AuthorizeList(typeof(UserRow))]
    public Task<ListResponse<UserRow>> List(IDbConnection connection, UserListRequest request, [FromServices] IUserListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeRetrieve(typeof(UserRow))]
    public Task<RetrieveResponse<UserRow>> Retrieve(IDbConnection connection, RetrieveRequest request, [FromServices] IUserRetrieveHandler handler,
        CancellationToken cancellationToken) => handler.RetrieveAsync(connection, request, cancellationToken);
}

public sealed class UserListRequest : ListRequest
{
    /// <summary>Only the people who have this role.</summary>
    public int? RoleId { get; set; }

    /// <summary>Only the people who do not have this role, to choose from.</summary>
    public int? WithoutRoleId { get; set; }
}

public interface IUserListHandler : IListHandlerAsync<UserRow>;

public sealed class UserListHandler(IRequestContext context) : SearchListHandler<UserRow>(context), IUserListHandler
{
    protected override bool HasSearchText => true;

    protected override IReadOnlyList<Together> AllTogether { get; } =
    [
        new("allRoles", """SELECT l."UserId", string_agg(r."RoleName", chr(10) ORDER BY r."RoleName") AS "Names" FROM "UserRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" GROUP BY l."UserId" """, "\"UserId\"",
            new Dictionary<string, string> { [nameof(UserRow.RoleNames)] = "allRoles.\"Names\"" }),
        new("allSessions", """SELECT "UserId", max("CreatedDate") AS "Last" FROM "Sessions" GROUP BY "UserId" """, "\"UserId\"",
            new Dictionary<string, string> { [nameof(UserRow.LastSignIn)] = "allSessions.\"Last\"" }),
    ];

    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        var request = Request as UserListRequest;
        if (request?.RoleId is int roleId)
            query.Where(Has("EXISTS", roleId));
        if (request?.WithoutRoleId is int without)
            query.Where(Has("NOT EXISTS", without));

        static Criteria Has(string exists, int role) => new($"""{exists} (SELECT 1 FROM "UserRoles" l WHERE l."UserId" = T0."UserId" AND l."RoleId" = {role})""");
    }
}

public interface IUserRetrieveHandler : IRetrieveHandlerAsync<UserRow>;

public sealed class UserRetrieveHandler(IRequestContext context) : RetrieveRequestHandlerAsync<UserRow>(context), IUserRetrieveHandler;
