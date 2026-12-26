using Microsoft.AspNetCore.Authentication.Cookies;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// Tells a page how many seconds its session still has. It stands before the check of the sign-in, because every request that passes the check
/// counts as use: a page that only looks at the clock would keep the session open for ever.
/// </summary>
public static class SessionTime
{
    /// <summary>The same address with POST keeps the session, see <c>AccountSecurityController</c>.</summary>
    public const string Address = "/account/session";

    public static void UseSessionTime(this IApplicationBuilder app) => app.Use((context, next) =>
        HttpMethods.IsGet(context.Request.Method) && context.Request.Path.Equals(Address, StringComparison.OrdinalIgnoreCase) ? AnswerAsync(context) : next(context));

    /// <summary>A browser learns only about the session of its own cookie. Without one, or when it has ended, no seconds are left.</summary>
    private static Task AnswerAsync(HttpContext context)
    {
        var services = context.RequestServices;
        var options = services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>().Get(CookieAuthenticationDefaults.AuthenticationScheme);
        var cookie = options.CookieManager.GetRequestCookie(context, options.Cookie.Name!);
        var sessionId = cookie is null ? null : options.TicketDataFormat.Unprotect(cookie)?.Principal.GetSessionId();
        context.Response.Headers.CacheControl = "no-store";
        return context.Response.WriteAsJsonAsync(new { secondsLeft = sessionId is null ? 0 : services.GetRequiredService<SessionStore>().SecondsLeft(sessionId) }, context.RequestAborted);
    }
}
