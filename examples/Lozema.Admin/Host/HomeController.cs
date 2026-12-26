using Lozema.Admin.Settings;
using Lozema.Modules.Hosting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Host;

/// <summary>Where people arrive after they sign in, and the page with the state of every module.</summary>
public sealed class HomeController(IPermissionService permissions, ModuleRuntime modules, IWebHostEnvironment environment) : Controller
{
    /// <summary>
    /// Leads to the first page of the menu that the person may open. That is the dashboard for everyone who sees orders or products.
    /// The pages of the own account are open to everybody, so there always is one.
    /// </summary>
    [Authorize, HttpGet("~/")]
    public IActionResult Index() =>
        LocalRedirect(MainMenu.For(permissions, modules, environment).SelectMany(section => section.Pages).First(page => !ComponentLibrary.Has(page)).Address);

    [PageAuthorize(SettingsPermissions.System), HttpGet(ModuleStates.Address)]
    public IActionResult States() => View("~/Host/Views/ModuleStates.cshtml");
}
