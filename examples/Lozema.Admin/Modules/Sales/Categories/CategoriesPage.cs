using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>What the script of the page needs to know of the server.</summary>
public sealed class CategoriesPageModel
{
    public bool MayEdit { get; init; }
    public int MostLevels { get; init; } = CategorySaveHandler.MostLevels;
}

[PageAuthorize(ProductPermissions.View)]
public sealed class CategoriesPage(IPermissionService permissions) : Controller
{
    [HttpGet("~/categories")]
    public IActionResult Index() => View("~/Modules/Sales/Categories/CategoriesPage.cshtml", new CategoriesPageModel { MayEdit = permissions.HasPermission(ProductPermissions.Edit) });
}
