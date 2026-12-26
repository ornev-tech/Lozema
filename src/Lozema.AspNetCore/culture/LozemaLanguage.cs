using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Localization;
using Microsoft.Extensions.DependencyInjection;

namespace Lozema.AspNetCore.Culture;

/// <summary>Gives the language a signed-in person saved. An application registers one when it stores that choice.</summary>
public interface ISavedLanguage
{
    string? Find(HttpContext context);
}

/// <summary>Chooses the language on the server before anything is drawn: the saved choice, then the cookie, then Arabic.</summary>
public static class LozemaLanguage
{
    public const string CookieName = "lozema-language";

    public static IServiceCollection AddLozemaLanguage(this IServiceCollection services) =>
        services.Configure<RequestLocalizationOptions>(options =>
        {
            options.DefaultRequestCulture = new RequestCulture(LozemaCultures.All[0]);
            options.SupportedCultures = [.. LozemaCultures.All];
            options.SupportedUICultures = [.. LozemaCultures.All];
            options.ApplyCurrentCultureToResponseHeaders = true;
            options.RequestCultureProviders = [new CustomRequestCultureProvider(context =>
                Task.FromResult(Chosen(context) is string language ? new ProviderCultureResult(language) : null))];
        });

    /// <summary>Must follow UseAuthentication, because the saved choice belongs to a person.</summary>
    public static IApplicationBuilder UseLozemaLanguage(this IApplicationBuilder app) => app.UseRequestLocalization();

    /// <summary>Remembers the choice in this browser, for visitors and for the sign-in page.</summary>
    public static void RememberLanguage(this HttpResponse response, string language)
    {
        ArgumentNullException.ThrowIfNull(response);
        response.Cookies.Append(CookieName, LozemaCultures.Known(language) ?? LozemaCultures.Default,
            new CookieOptions { HttpOnly = true, IsEssential = true, MaxAge = TimeSpan.FromDays(365), SameSite = SameSiteMode.Lax, Path = "/" });
    }

    internal static string? Chosen(HttpContext context) =>
        LozemaCultures.Known(context.RequestServices.GetService<ISavedLanguage>()?.Find(context))
        ?? LozemaCultures.Known(context.Request.Cookies[CookieName]);
}
