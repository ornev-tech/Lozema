using Lozema.Admin.Administration;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Audit;

/// <param name="MaySeePeople">Then the name of a person leads to that person.</param>
public sealed record AuditPageModel(AuditNames Names, SavedViewsResponse Views, bool MaySeePeople);

[PageAuthorize(AuditPermissions.Read)]
public sealed class AuditPage(AuditNamesReader names, SavedViews views, IPermissionService permissions) : Controller
{
    [HttpGet("~/audit")]
    public IActionResult Index() =>
        View("~/Modules/Audit/AuditPage.cshtml", new AuditPageModel(names.Read(), views.Read(User, "audit"), permissions.HasPermission(AdministrationPermissions.Security)));
}
