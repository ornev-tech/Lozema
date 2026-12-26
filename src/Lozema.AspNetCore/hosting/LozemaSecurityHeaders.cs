using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace Lozema.AspNetCore.Hosting;

/// <summary>Security headers for every response. Pages allow only scripts that carry the nonce of the request.</summary>
public static class LozemaSecurityHeaders
{
    private static readonly object NonceKey = new();
    private static readonly object PolicyKey = new();

    /// <summary>States the nonce the page wrote on its scripts. Without it, the page may load script files of its own site only.</summary>
    public static void SetScriptNonce(this HttpContext context, string nonce)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentException.ThrowIfNullOrEmpty(nonce);
        if (!nonce.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_' or '+' or '/' or '='))
            throw new ArgumentException("A nonce holds base64 characters only.", nameof(nonce));
        context.Items[NonceKey] = nonce;
    }

    /// <summary>Gives one answer a content security policy of its own, for something that is stricter than a page. The other headers stay.</summary>
    public static void SetContentSecurityPolicy(this HttpContext context, string policy)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentException.ThrowIfNullOrEmpty(policy);
        context.Items[PolicyKey] = policy;
    }

    public static IApplicationBuilder UseLozemaSecurityHeaders(this IApplicationBuilder app) =>
        app.Use((context, next) =>
        {
            // Written just before the response starts, because the page sets its nonce while it is drawn.
            context.Response.OnStarting(() =>
            {
                Write(context);
                return Task.CompletedTask;
            });
            return next(context);
        });

    private static void Write(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "SAMEORIGIN";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()";
        var nonce = context.Items[NonceKey] is string value ? $" 'nonce-{value}'" : "";
        // Style attributes are allowed: grids and dialogs place their parts with them.
        headers.ContentSecurityPolicy = context.Items[PolicyKey] as string ??
            $"default-src 'self'; script-src 'self'{nonce}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
            "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
    }
}
