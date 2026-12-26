using System.Data;
using System.Globalization;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Notices;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Administration;

/// <summary>What the page of one person's activity starts with.</summary>
/// <param name="Names">Null when the reader may not read the audit log, and then the page shows no changes.</param>
public sealed record ActivityPageModel(int UserId, string Username, string DisplayName, bool IsOwn, AuditNames? Names);

/// <summary>AD-05.4. One page with the sign-ins, sessions and changes of a person.</summary>
[PageAuthorize(AdministrationPermissions.Security)]
public sealed class ActivityPage(ISqlConnections connections, AuditNamesReader names, IPermissionService permissions) : Controller
{
    [HttpGet("~/people/{id:int}/activity")]
    public IActionResult Index(int id)
    {
        using var connection = connections.NewFor<UserRow>();
        var fields = UserRow.Fields;
        return connection.TryById<UserRow>(id, query => query.Select(fields.UserId, fields.Username, fields.DisplayName)) is not UserRow person ? NotFound()
            : View("~/Modules/Administration/Users/ActivityPage.cshtml", new ActivityPageModel(id, person.Username!, person.DisplayName!,
                User.GetIdentifier() == id.ToString(CultureInfo.InvariantCulture), permissions.HasPermission(AuditPermissions.Read) ? names.Read() : null));
    }
}

/// <summary>One sign-in and the session that it opened.</summary>
public sealed class PersonSession
{
    /// <summary>A hash, because whoever knows the id of a session could try to use it.</summary>
    public string? Key { get; set; }
    public DateTime CreatedDate { get; set; }
    public DateTime LastSeenDate { get; set; }
    public DateTime? EndedDate { get; set; }
    /// <summary>A name of <see cref="AccountSessionEndReason"/>, or null when it was not ended by anyone.</summary>
    public string? EndReason { get; set; }
    public bool IsOpen { get; set; }
    public bool WithSecondStep { get; set; }
    /// <summary>Such as "Chrome, Windows". Null when it is not recognized.</summary>
    public string? Browser { get; set; }
    public string? IPAddress { get; set; }
}

public sealed class PersonSessionListRequest : ServiceRequest
{
    public int? UserId { get; set; }
    public int Take { get; set; }
}

public sealed class EndSessionRequest : ServiceRequest
{
    public int? UserId { get; set; }
    /// <summary>The key of one session. Without it all of them end.</summary>
    public string? Key { get; set; }
}

[Route("Services/Administration/PersonSession/[action]")]
[ConnectionKey(typeof(UserRow)), ServiceAuthorize(AdministrationPermissions.Security)]
public sealed class PersonSessionEndpoint : ServiceEndpoint
{
    private const int Most = 500;
    private const string KeyOf = """encode(sha256(convert_to("SessionId", 'UTF8')), 'hex')""";

    /// <summary>The sessions that are still kept, newest first.</summary>
    [HttpPost]
    public ListResponse<PersonSession> List(IDbConnection connection, PersonSessionListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var userId = request.UserId ?? throw new ValidationError("ArgumentNull", "UserId", "Send the UserId.");
        var take = Math.Clamp(request.Take, 1, Most);
        var found = connection.Query<StoredSession>($"""
            SELECT {KeyOf} AS "Key", "CreatedDate", "LastSeenDate", "EndedDate", "EndReason", {SessionStore.IsOpen} AS "IsOpen", "Method", "IPAddress", "UserAgent"
            FROM "Sessions" WHERE "UserId" = @userId ORDER BY "CreatedDate" DESC, "SessionId" LIMIT @take
            """, new { userId, take });
        return new()
        {
            Take = take,
            TotalCount = connection.Query<int>("""SELECT count(*)::int FROM "Sessions" WHERE "UserId" = @userId""", new { userId }).Single(),
            Entities = [.. found.Select(one => new PersonSession
            {
                Key = one.Key,
                CreatedDate = one.CreatedDate,
                LastSeenDate = one.LastSeenDate,
                EndedDate = one.EndedDate,
                EndReason = one.EndReason is int reason ? ((AccountSessionEndReason)reason).ToString() : null,
                IsOpen = one.IsOpen,
                WithSecondStep = one.Method == SecondFactorController.Method,
                Browser = BrowserNames.Of(one.UserAgent),
                IPAddress = one.IPAddress,
            })],
        };
    }

    /// <summary>Signs a person out, by the same rules as every other change of an account.</summary>
    [HttpPost, RequiresRecentPassword]
    public ServiceResponse End(IUnitOfWork uow, EndSessionRequest request, [FromServices] AccessRules rules, [FromServices] IAccountSessionManager sessions,
        [FromServices] AuditLog log, [FromServices] NoticeStore notices)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(rules);
        ArgumentNullException.ThrowIfNull(sessions);
        ArgumentNullException.ThrowIfNull(log);
        ArgumentNullException.ThrowIfNull(notices);
        var id = request.UserId ?? throw new ValidationError("ArgumentNull", "UserId", "Send the UserId.");
        rules.ChangePerson(uow, id, () =>
        {
            var open = uow.Connection.Query<string>($"""
                SELECT "SessionId" FROM "Sessions" WHERE "UserId" = @id AND {SessionStore.IsOpen} AND (@key::text IS NULL OR {KeyOf} = @key)
                """, new { id, key = request.Key }).ToList();
            if (open.Count == 0)
                return;
            var username = uow.Connection.ById<UserRow>(id, query => query.Select(UserRow.Fields.UserId, UserRow.Fields.Username)).Username;
            log.Write(uow.Connection, AuditActions.ForAccountEvent(AccountEventKind.SessionsRevoked), UserRow.Fields.RowIdentifier, id, username, []);
            notices.Tell(uow.Connection, NoticeKinds.SessionsEnded, id, null, NoticeStore.NameOf(uow.Connection, User));
            uow.OnCommit += () => open.ForEach(session => sessions.End(id.ToString(CultureInfo.InvariantCulture), session, AccountSessionEndReason.RevokedByAdmin));
        });
        return new();
    }

    private sealed class StoredSession
    {
        public string? Key { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime LastSeenDate { get; set; }
        public DateTime? EndedDate { get; set; }
        public int? EndReason { get; set; }
        public bool IsOpen { get; set; }
        public string? Method { get; set; }
        public string? IPAddress { get; set; }
        public string? UserAgent { get; set; }
    }
}

/// <summary>The words of the page of one person's activity. The page reads them as <c>Site.Activity.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Activity.")]
public static class ActivityTexts
{
    public static readonly LocalText Title = "الدخول والجلسات والتغييرات";
    public static readonly LocalText Sessions = "الدخول والجلسات";
    public static readonly LocalText SessionsHelp = "تُحفظ 90 يومًا. الأوقات بتوقيت جهازك.";
    public static readonly LocalText By = "تغييرات أجراها المستخدم";
    public static readonly LocalText About = "تغييرات على الحساب";
    public static readonly LocalText NoSessions = "لم يدخل بعد.";
    public static readonly LocalText UnknownBrowser = "متصفح غير معروف";
    public static readonly LocalText SignedIn = "دخل في";
    public static readonly LocalText LastSeen = "آخر نشاط";
    public static readonly LocalText Address = "عنوان الشبكة";
    public static readonly LocalText SecondStep = "بخطوتين";
    public static readonly LocalText Open = "مفتوحة";
    public static readonly LocalText Expired = "انتهت مدتها";
    public static readonly LocalText EndedSignedOut = "سجّل الخروج";
    public static readonly LocalText EndedRevokedByUser = "أنهاها المستخدم";
    public static readonly LocalText EndedRevokedByAdmin = "أنهاها مسؤول";
    public static readonly LocalText EndedPasswordChanged = "تغيرت كلمة المرور";
    public static readonly LocalText EndedDeactivated = "عُطّل الحساب";
    public static readonly LocalText EndedUsernameChanged = "تغير اسم المستخدم";
    public static readonly LocalText EndedTwoFactorReset = "أُوقف التحقق بخطوتين";
    public static readonly LocalText EndedReplaced = "حلت محلها جلسة أخرى";
    public static readonly LocalText End = "إنهاء الجلسة";
    public static readonly LocalText EndAll = "إنهاء كل الجلسات";
    public static readonly LocalText EndAllQuestion = "إنهاء كل جلسات {0}؟";
    public static readonly LocalText EndAllMeaning = "يخرج فورًا من كل الأجهزة، ويضيع ما لم يحفظه. يستطيع الدخول من جديد.";
    public static readonly LocalText Keep = "إبقاؤها";
    public static readonly LocalText Ended = "انتهت الجلسة.";
    public static readonly LocalText AllEnded = "انتهت كل الجلسات.";
    public static readonly LocalText Older = "عرض الأقدم";
    public static readonly LocalText Failed = "تعذرت العملية";
    public static readonly LocalText OwnAccount = "هذا حسابك";
    public static readonly LocalText OwnSessions = "أنهِ جلساتك من صفحة أجهزتك.";
}
