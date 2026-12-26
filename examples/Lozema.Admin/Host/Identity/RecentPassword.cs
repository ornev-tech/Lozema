using System.Net;
using System.Security.Claims;
using Lozema.Admin.Administration;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// SEC-15. Knows whether this session gave the password a short while ago, by signing in or by giving it again.
/// It is kept with the session on the server, so it ends with the session and does not reach another one.
/// </summary>
public sealed class RecentPassword(ISqlConnections connections, PasswordSignIn passwords)
{
    public const int Minutes = 15;

    public bool IsRecent(ClaimsPrincipal person)
    {
        if (person.GetSessionId() is not string sessionId)
            return false;
        using var connection = connections.NewFor<UserRow>();
        // greatest() passes over an empty date.
        return connection.Query<int>($"""
            SELECT 1 FROM "Sessions" WHERE "SessionId" = @sessionId AND "EndedDate" IS NULL
            AND greatest("CreatedDate", "ConfirmedDate") > now() - interval '{Minutes} minutes'
            """, new { sessionId }).Any();
    }

    /// <summary>Returns false for a wrong password. Wrong tries count together with those of signing in.</summary>
    public bool Confirm(ClaimsPrincipal person, string? password, IPAddress? address)
    {
        ArgumentNullException.ThrowIfNull(person);
        if (person.GetSessionId() is not string sessionId || passwords.Check(person.Identity?.Name, password, address) is null)
            return false;
        using var connection = connections.NewFor<UserRow>();
        return connection.Execute("""UPDATE "Sessions" SET "ConfirmedDate" = now() WHERE "SessionId" = @sessionId AND "EndedDate" IS NULL""", new { sessionId }) == 1;
    }
}

/// <summary>
/// For services that change people, roles or rights. Without a recent password they answer with the code that the framework uses
/// for this, so a screen can ask for the password and send the request again.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class RequiresRecentPasswordAttribute : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        var services = context.HttpContext.RequestServices;
        if (!services.GetRequiredService<RecentPassword>().IsRecent(context.HttpContext.User))
            throw new ValidationError(DefaultElevationHandler.RequiresElevationCode, null,
                AccountTexts.ConfirmPasswordFirst.ToString(services.GetRequiredService<ITextLocalizer>()));
    }
}
