using System.Data;
using System.Globalization;
using Lozema.Admin.Administration;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Host.Identity;

/// <summary>
/// Keeps the sessions in the database. The framework asks it on every request, so a session that ended here is over at once,
/// whatever cookie a browser still has.
/// </summary>
public sealed class SessionStore(ISqlConnections connections, IOptions<AccountSessionOptions> options, SystemSettings settings, IHttpContextAccessor http) : IAccountSessionStore
{
    /// <summary>However busy it is, a session ends after this many hours and the person signs in again.</summary>
    public const int LongestHours = 12;

    private const string Columns = """
        "SessionId", "UserId"::text AS "UserId", "CreatedDate", "LastSeenDate", "EndedDate", "EndReason", "Method", "IPAddress", "UserAgent"
        """;

    private static readonly string NotTooOld = $"""("CreatedDate" > now() - interval '{LongestHours} hours')""";

    /// <summary>A condition in SQL: the session of this row still opens the application.</summary>
    public static readonly string IsOpen = $"""("EndedDate" IS NULL AND {NotTooOld} AND {SystemSettings.StillUsed})""";

    public void Create(AccountSession session)
    {
        ArgumentNullException.ThrowIfNull(session);
        using var connection = Open();
        connection.Execute("""
            INSERT INTO "Sessions" ("SessionId", "UserId", "CreatedDate", "LastSeenDate", "Method", "IPAddress", "UserAgent")
            VALUES (@SessionId, @userId, @CreatedDate, @LastSeenDate, @Method, @IPAddress, left(@UserAgent, 300))
            """, new { session.SessionId, userId = Number(session.UserId), session.CreatedDate, session.LastSeenDate, session.Method, session.IPAddress, session.UserAgent });
    }

    /// <summary>Removes the sessions that are older than <see cref="AccountSessionOptions.RetentionDays"/>.</summary>
    public int DeleteOld()
    {
        using var connection = Open();
        return connection.Execute("""DELETE FROM "Sessions" WHERE "CreatedDate" < now() - make_interval(days => @days)""", new { days = options.Value.RetentionDays });
    }

    /// <summary>Reads what the rest of the request needs of the person in the same question, see <see cref="RequestKnown"/>.</summary>
    public AccountSession? Get(string sessionId)
    {
        using var connection = Open();
        var found = connection.Query<Opened>($"""
            SELECT s.*, {settings.MustSetUp("s.\"UserId\"::int")} AS "MustSetUpSecondStep", p."UserId" IS NOT NULL AS "HasChoices",
                p."Theme", p."DarkWithDevice", p."HighContrast", p."GridDensity", p."RecordLayout", p."MenuCollapsed", p."Digits"
            FROM (SELECT {Columns} FROM "Sessions" WHERE "SessionId" = @sessionId AND {NotTooOld} AND {SystemSettings.StillUsed}) s
            LEFT JOIN "Preferences" p ON p."UserId" = s."UserId"::int
            """, new { sessionId }).FirstOrDefault();
        if (found is null)
            return null;
        RequestKnown.Keep(http.HttpContext, new()
        {
            SessionId = found.SessionId,
            UserId = found.UserId,
            LastSeenDate = found.LastSeenDate,
            MustSetUpSecondStep = found.MustSetUpSecondStep,
            Choices = !found.HasChoices ? null : new()
            {
                Theme = found.Theme,
                DarkWithDevice = found.DarkWithDevice,
                HighContrast = found.HighContrast,
                GridDensity = found.GridDensity,
                RecordLayout = found.RecordLayout,
                MenuCollapsed = found.MenuCollapsed,
                Digits = found.Digits,
            },
        });
        return found;
    }

    private sealed class Opened : AccountSession
    {
        public bool MustSetUpSecondStep { get; set; }
        public bool HasChoices { get; set; }
        public string? Theme { get; set; }
        public bool? DarkWithDevice { get; set; }
        public bool? HighContrast { get; set; }
        public string? GridDensity { get; set; }
        public string? RecordLayout { get; set; }
        public bool? MenuCollapsed { get; set; }
        public string? Digits { get; set; }
    }

    /// <summary>Until the session ends without further use, or because it is too old. Zero when it is over.</summary>
    public int SecondsLeft(string sessionId)
    {
        using var connection = Open();
        return connection.Query<int>($"""
            SELECT floor(extract(epoch FROM least("LastSeenDate" + make_interval(mins => (SELECT "SessionMinutes" FROM "SystemSettings")), "CreatedDate" + interval '{LongestHours} hours') - now()))::int
            FROM "Sessions" WHERE "SessionId" = @sessionId AND {IsOpen}
            """, new { sessionId }).FirstOrDefault();
    }

    /// <summary>Writes once a minute at most, not on every request.</summary>
    public void Touch(string sessionId, DateTime lastSeen, string? ipAddress)
    {
        if (RequestKnown.Of(http.HttpContext, sessionId) is { } known && known.LastSeenDate >= lastSeen.AddMinutes(-1))
            return;
        using var connection = Open();
        connection.Execute("""
            UPDATE "Sessions" SET "LastSeenDate" = @lastSeen, "IPAddress" = @ipAddress WHERE "SessionId" = @sessionId AND "LastSeenDate" < @before
            """, new { sessionId, lastSeen, ipAddress, before = lastSeen.AddMinutes(-1) });
    }

    public bool End(string sessionId, AccountSessionEndReason reason, DateTime endedDate)
    {
        using var connection = Open();
        return connection.Execute("""
            UPDATE "Sessions" SET "EndedDate" = @endedDate, "EndReason" = @reason WHERE "SessionId" = @sessionId AND "EndedDate" IS NULL
            """, new { sessionId, endedDate, reason = (int)reason }) > 0;
    }

    public int EndAll(string userId, AccountSessionEndReason reason, DateTime endedDate, string? exceptSessionId = null)
    {
        using var connection = Open();
        return connection.Execute("""
            UPDATE "Sessions" SET "EndedDate" = @endedDate, "EndReason" = @reason
            WHERE "UserId" = @userId AND "EndedDate" IS NULL AND "SessionId" <> @except
            """, new { userId = Number(userId), endedDate, reason = (int)reason, except = exceptSessionId ?? "" });
    }

    public List<AccountSession> ListActive(string userId, DateTime seenSince)
    {
        using var connection = Open();
        return [.. connection.Query<AccountSession>($"""
            SELECT {Columns} FROM "Sessions"
            WHERE "UserId" = @userId AND "EndedDate" IS NULL AND "LastSeenDate" >= @seenSince AND {NotTooOld} AND {SystemSettings.StillUsed}
            ORDER BY "LastSeenDate" DESC
            """, new { userId = Number(userId), seenSince })];
    }

    private IDbConnection Open() => connections.NewFor<UserRow>();

    private static int Number(string userId) => int.Parse(userId, CultureInfo.InvariantCulture);
}
