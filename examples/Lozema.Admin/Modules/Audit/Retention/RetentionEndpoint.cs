using System.Data;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Audit;

/// <summary>Every service answers with the state after it. Changes need a recent password.</summary>
[Route("Services/Audit/Retention/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(RetentionPage.Right)]
public sealed class RetentionEndpoint(AuditRetention retention) : ServiceEndpoint
{
    [HttpPost]
    public RetentionResponse Read(IDbConnection connection, ServiceRequest request) => retention.Read(connection);

    [HttpPost, RequiresRecentPassword]
    public RetentionResponse SetYears(IUnitOfWork uow, RetentionYearsRequest request) => After(uow, connection => retention.SetYears(connection, request?.Years));

    [HttpPost, RequiresRecentPassword]
    public RetentionResponse PlaceHold(IUnitOfWork uow, PlaceHoldRequest request) => After(uow, connection => retention.Place(connection, SavedViews.IdOf(User), request));

    [HttpPost, RequiresRecentPassword]
    public RetentionResponse ReleaseHold(IUnitOfWork uow, ReleaseHoldRequest request) => After(uow, connection => retention.Release(connection, SavedViews.IdOf(User), request));

    private RetentionResponse After(IUnitOfWork uow, Action<IDbConnection> change)
    {
        ArgumentNullException.ThrowIfNull(uow);
        change(uow.Connection);
        return retention.Read(uow.Connection);
    }
}

public sealed record RetentionPageModel(IReadOnlyDictionary<string, string> Types, IReadOnlyList<int> Choices);

[PageAuthorize(Right)]
public sealed class RetentionPage(AuditNamesReader names) : Controller
{
    /// <summary>The page names people and records of the log, so it also needs the right to read it.</summary>
    public const string Right = AuditPermissions.Read + "&" + AuditPermissions.Retention;

    [HttpGet("~/audit/retention")]
    public IActionResult Index() => View("~/Modules/Audit/Retention/RetentionPage.cshtml",
        new RetentionPageModel(names.Read().Types.ToDictionary(type => type.Key, type => type.Value.Name), AuditRetention.Choices));
}
