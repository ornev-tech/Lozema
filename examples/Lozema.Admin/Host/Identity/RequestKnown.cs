using System.Security.Claims;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// What <see cref="SessionStore"/> read together with the session, for this one request. Every request needs it, and one question to the
/// database is quicker than three. It is never kept for the next request, so a change on any server holds at once.
/// </summary>
public sealed class RequestKnown
{
    private static readonly object Key = new();

    public required string SessionId { get; init; }
    public required string UserId { get; init; }
    public required DateTime LastSeenDate { get; init; }
    public required bool MustSetUpSecondStep { get; init; }
    /// <summary>Null when the person chose nothing.</summary>
    public required PreferenceChoices? Choices { get; init; }

    /// <summary>Null outside a request, and for anybody but the person of the session.</summary>
    public static RequestKnown? Of(HttpContext? http, ClaimsPrincipal person) =>
        http?.Items[Key] is RequestKnown known && known.UserId == person.GetIdentifier() ? known : null;

    public static RequestKnown? Of(HttpContext? http, string sessionId) => http?.Items[Key] is RequestKnown known && known.SessionId == sessionId ? known : null;

    public static void Keep(HttpContext? http, RequestKnown? known)
    {
        if (http is not null)
            http.Items[Key] = known;
    }

    /// <summary>After a change of anything in it, so that the rest of the same request reads it again.</summary>
    public static void Forget(HttpContext? http) => Keep(http, null);
}
