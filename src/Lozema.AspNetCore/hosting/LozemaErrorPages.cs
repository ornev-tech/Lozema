using System.Text.Encodings.Web;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Localization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Lozema.AspNetCore.Hosting;

/// <summary>
/// Error pages that tell the reader what to do and give a reference number. The details go to the log only.
/// They use no view, so they also work when drawing a page is what failed.
/// </summary>
public static partial class LozemaErrorPages
{
    /// <param name="theme">The theme of the reader. It is not asked after a failure of the server, because it may be what failed.</param>
    public static IApplicationBuilder UseLozemaErrorPages(this IApplicationBuilder app, Func<HttpContext, string>? theme = null)
    {
        app.UseExceptionHandler(new ExceptionHandlerOptions
        {
            // Logged once, here, together with the reference the reader sees.
            SuppressDiagnosticsCallback = _ => true,
            ExceptionHandler = async context =>
            {
                var error = context.Features.Get<IExceptionHandlerFeature>();
                var log = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(LozemaErrorPages));
                LogUnhandled(log, error?.Error, context.TraceIdentifier, error?.Path);
                await WriteAsync(context, null);
            },
        });
        return app.UseLozemaStatusPages(theme);
    }

    /// <summary>Only the pages for an answer without content, such as an unknown address. For development, where a failure shows its details.</summary>
    public static IApplicationBuilder UseLozemaStatusPages(this IApplicationBuilder app, Func<HttpContext, string>? theme = null) =>
        app.UseStatusCodePages(context => WriteAsync(context.HttpContext, theme));

    private static Task WriteAsync(HttpContext context, Func<HttpContext, string>? theme)
    {
        var response = context.Response;
        if (!context.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase))
            return response.WriteAsJsonAsync(new { error = new { code = $"HTTP{response.StatusCode}", reference = context.TraceIdentifier } });

        // The culture of the thread is already gone here. An error that came before the language was chosen has only the cookie.
        var language = context.Features.Get<IRequestCultureFeature>()?.RequestCulture.UICulture.Name
            ?? LozemaCultures.Known(context.Request.Cookies[LozemaLanguage.CookieName])
            ?? LozemaCultures.Default;
        var look = response.StatusCode < 500 && theme is not null ? theme(context)
            : context.RequestServices.GetRequiredService<IOptions<LozemaThemeSettings>>().Value.DefaultTheme;
        response.ContentType = "text/html; charset=utf-8";
        return response.WriteAsync(Page(response.StatusCode, context.TraceIdentifier, context.Request.PathBase, look, language == LozemaCultures.English));
    }

    /* The words of ErrorPage in @lozema/react, for the pages that both have. */
    private static (string Title, string Advice) Text(int status, bool english) => (status, english) switch
    {
        (403, false) => ("لا تملك صلاحية فتح هذه الصفحة", "اطلب الصلاحية من مدير النظام."),
        (403, true) => ("You may not open this page", "Ask an administrator for access."),
        (404, false) => ("الصفحة غير موجودة", "ربما نُقلت الصفحة أو حُذفت. تحقق من الرابط."),
        (404, true) => ("Page not found", "The page may have moved or been deleted. Check the address."),
        (429, false) => ("محاولات كثيرة في وقت قصير", "انتظر دقيقة ثم حاول مرة أخرى."),
        (429, true) => ("Too many tries in a short time", "Wait a minute and try again."),
        ( < 500, false) => ("تعذر تنفيذ الطلب", "ارجع إلى الصفحة السابقة وحاول مرة أخرى."),
        ( < 500, true) => ("The request could not be completed", "Go back to the previous page and try again."),
        (_, false) => ("حدث خطأ في الخادم", "حاول مرة أخرى بعد قليل. إذا تكرر الخطأ، أرسل الرقم المرجعي إلى مدير النظام."),
        (_, true) => ("Something went wrong on the server", "Try again in a moment. If it happens again, send the reference number to an administrator."),
    };

    private static string Page(int status, string reference, string pathBase, string theme, bool english)
    {
        var (title, advice) = Text(status, english);
        var root = HtmlEncoder.Default.Encode(pathBase);
        var icon = LozemaIcons.Of(status switch { 403 => "lock", 404 => "search", _ => "alert" });
        // Only a failure of the server is in the log under this number.
        var number = status < 500 ? "" : $"""<p class="lz-muted">{(english ? "Reference number" : "الرقم المرجعي")}: <bdi class="lz-num lz-ltr">{HtmlEncoder.Default.Encode(reference)}</bdi></p>""";
        return $"""
            <!DOCTYPE html>
            <html lang="{(english ? "en" : "ar")}" dir="{(english ? "ltr" : "rtl")}" data-lz-theme="{HtmlEncoder.Default.Encode(theme)}">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>{title} - Lozema</title>
            <link rel="stylesheet" href="{root}/_content/Lozema/lozema-core.css">
            </head>
            <body>
            <header class="lz-top"><a class="lz-logo lz-logo-header" href="{root}/" aria-label="Lozema"></a></header>
            <main class="lz-empty">
            {icon}
            <h1>{title}</h1>
            <p>{advice}</p>
            {number}
            <div class="lz-empty-actions"><a class="lz-btn" href="{root}/">{LozemaIcons.Of("home")}{(english ? "Home page" : "الصفحة الرئيسية")}</a></div>
            </main>
            </body>
            </html>
            """;
    }

    [LoggerMessage(1, LogLevel.Error, "Unhandled error, reference {Reference}, path {Path}")]
    private static partial void LogUnhandled(ILogger log, Exception? error, string reference, string? path);
}
