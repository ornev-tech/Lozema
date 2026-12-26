using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;

namespace Lozema.Admin.Host;

/// <summary>
/// The component library and the theme editor beside the application, for the private staging server only. They are plain files that
/// the deployment puts into the folder "library". The password of the server protects them like every other address.
/// </summary>
public static partial class ComponentLibrary
{
    public const string Folder = "library";

    public static void UseComponentLibrary(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        if (!IsHere(app.Environment))
            return;
        var files = new FileServerOptions { RequestPath = "/" + Folder, FileProvider = new PhysicalFileProvider(FilesOf(app.Environment)), RedirectToAppendTrailingSlash = true };
        files.StaticFileOptions.OnPrepareResponse = Keep;
        app.UseWhen(context => context.Request.Path.StartsWithSegments("/" + Folder, StringComparison.Ordinal), library =>
        {
            /* The files of the application have compressed copies beside them, those of the library have none. Compressing the answers is safe for these files only: they hold nothing secret. */
            library.UseMiddleware<ResponseCompressionMiddleware>(new ResponseCompressionProvider(app.Services, Options.Create(new ResponseCompressionOptions
            {
                EnableForHttps = true,
                MimeTypes = [.. ResponseCompressionDefaults.MimeTypes, "image/svg+xml"],
            })));
            library.UseFileServer(files);
        });
    }

    /// <summary>How long a browser may keep a file. The password stands before it, so no shared cache may.</summary>
    private static void Keep(StaticFileResponseContext answer) =>
        answer.Context.Response.Headers.CacheControl = answer.Context.Request.Query.ContainsKey("v") || HashInName().IsMatch(answer.File.Name) ? "private, max-age=31536000, immutable"
            : answer.File.Name.EndsWith(".woff2", StringComparison.OrdinalIgnoreCase) ? "private, max-age=604800"
            : "no-cache";

    /// <summary>The build gives a script another name when its content changes.</summary>
    [GeneratedRegex(@"-[A-Z0-9]{8}\.js$", RegexOptions.CultureInvariant)]
    private static partial Regex HashInName();

    /// <summary>Its lines in the side menu, in the language of the reader. None where the library is not delivered.</summary>
    public static IReadOnlyList<MenuPage> Pages(IWebHostEnvironment environment)
    {
        if (!IsHere(environment))
            return [];
        var start = $"~/{Folder}/{CultureInfo.CurrentUICulture.TwoLetterISOLanguageName}/";
        return
        [
            new(LibraryTexts.Section, LibraryTexts.Components, "cards", start + "index.html", Words: "كومبوننت عناصر أزرار حقول design system components buttons fields"),
            new(LibraryTexts.Section, LibraryTexts.ThemeEditor, "palette", start + "theme-editor.html", Words: "ثيم ألوان theme colors tokens"),
        ];
    }

    /// <summary>These are no pages of the application itself.</summary>
    public static bool Has(MenuPage page)
    {
        ArgumentNullException.ThrowIfNull(page);
        return page.Address.StartsWith($"~/{Folder}/", StringComparison.Ordinal);
    }

    private static string FilesOf(IWebHostEnvironment environment) => Path.Combine(environment.ContentRootPath, Folder);

    private static bool IsHere(IWebHostEnvironment environment) => environment.IsStaging() && Directory.Exists(FilesOf(environment));
}

[NestedLocalTexts(Prefix = "Site.Library.")]
public static class LibraryTexts
{
    public static readonly LocalText Section = "نظام التصميم";
    public static readonly LocalText Components = "مكتبة المكونات";
    public static readonly LocalText ThemeEditor = "محرر المظهر";
}
