using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Mvc;

namespace Shop;

public class LanguageController : Controller
{
    /// <summary>The page is drawn again in the chosen language. An unknown name is refused.</summary>
    [HttpPost("language/{language}"), ValidateAntiForgeryToken]
    public IActionResult Choose(string language)
    {
        if (LozemaCultures.Known(language) is not { } known) return BadRequest();
        Response.RememberLanguage(known);
        return LocalRedirect("~/");
    }
}
