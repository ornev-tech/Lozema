using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Texts;

[PageAuthorize(typeof(SavedTextRow))]
public sealed class TextPage : Controller
{
    [HttpGet("~/texts")]
    public IActionResult Index() => View("~/Modules/Texts/TextPage.cshtml");
}
