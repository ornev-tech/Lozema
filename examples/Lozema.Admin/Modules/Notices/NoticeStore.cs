using System.Data;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Settings;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Notices;

/// <summary>One notice as a person reads it.</summary>
public sealed record Notice(long Id, string Icon, string Text, string? Address, DateTime Time, bool IsNew);

/// <summary>What a person chose for one kind.</summary>
public sealed record NoticeChoice(NoticeKind Kind, bool InApp, bool ByEmail);

/// <summary>
/// IM-03.3. The notices behind the bell. Another module calls <see cref="Tell"/> or <see cref="TellEveryoneWith"/> in the transaction of
/// what happened, so a change that is undone tells nobody.
/// </summary>
public sealed class NoticeStore(ISqlConnections connections, IPermissionService permissions, ITwoLevelCache cache, ITypeSource types, ITextLocalizer texts, ILocalTextRegistry registry,
    MailOutbox outbox, MailSettings mail, IHttpContextAccessor http, IEnumerable<INoticeSubject> subjects)
{
    public const int DaysKept = 90;
    /// <summary>A letter about something older than this helps nobody.</summary>
    private const int LetterDays = 2;

    private readonly INoticeSubject[] about = [.. subjects];

    /// <summary>The name of the signed-in person, for a notice about what they did.</summary>
    public static string NameOf(IDbConnection connection, ClaimsPrincipal person) =>
        connection.Query<string>("""SELECT "DisplayName" FROM "Users" WHERE "UserId" = @userId""", new { userId = IdOf(person) }).Single();

    /// <param name="address">Where the notice leads, such as <c>/orders?id=5</c>, without the path that the application runs under.</param>
    /// <param name="values">What stands in the sentence of the kind.</param>
    public void Tell(IDbConnection connection, string kind, int userId, string? address, params string[] values) => Tell(connection, kind, [userId], address, values);

    /// <summary>Tells every active person who has the right of the kind, except the one who did it.</summary>
    public void TellEveryoneWith(IDbConnection connection, string kind, int? exceptUserId, string? address, params string[] values)
    {
        var right = KindOf(kind).Right ?? throw new ArgumentException("This kind has no right, so name the person.", nameof(kind));
        Tell(connection, kind, PeopleWith(connection, right, exceptUserId), address, values);
    }

    /// <summary>Every active person who has a right, by a role or by name.</summary>
    public IReadOnlyList<int> PeopleWith(IDbConnection connection, string right, int? exceptUserId = null)
    {
        ArgumentNullException.ThrowIfNull(connection);
        // Some rights bring others with them.
        var givers = BasePermissionService.GetImplicitPermissions(cache.Memory, types).Where(one => one.Value.Contains(right)).Select(one => one.Key).Append(right).Distinct().ToArray();
        return [.. connection.Query<int>("""
            SELECT u."UserId" FROM "Users" u WHERE u."IsActive" = 1 AND u."UserId" IS DISTINCT FROM @exceptUserId AND (
                EXISTS (SELECT 1 FROM "UserRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" WHERE l."UserId" = u."UserId" AND r."RoleKey" = @administrator)
                OR (NOT EXISTS (SELECT 1 FROM "UserPermissions" p WHERE p."UserId" = u."UserId" AND NOT p."Granted" AND p."PermissionKey" = @right)
                    AND EXISTS (
                        SELECT p."PermissionKey" FROM "RolePermissions" p JOIN "UserRoles" l ON l."RoleId" = p."RoleId" WHERE l."UserId" = u."UserId" AND p."PermissionKey" = ANY(@givers)
                        UNION SELECT p."PermissionKey" FROM "UserPermissions" p WHERE p."UserId" = u."UserId" AND p."Granted" AND p."PermissionKey" = ANY(@givers)
                        EXCEPT SELECT p."PermissionKey" FROM "UserPermissions" p WHERE p."UserId" = u."UserId" AND NOT p."Granted")))
            """, new { exceptUserId, administrator = RoleKeys.Administrator, right, givers })];
    }

    private void Tell(IDbConnection connection, string kind, IReadOnlyCollection<int> userIds, string? address, string[] values)
    {
        ArgumentNullException.ThrowIfNull(values);
        foreach (var userId in userIds)
            Deliver(connection, userId, [new(kind, address, values)]);
    }

    /// <summary>Several notices for one person at the same moment. What goes by email goes in one letter.</summary>
    public void Deliver(IDbConnection connection, int userId, IReadOnlyList<NoticeWish> wishes)
    {
        ArgumentNullException.ThrowIfNull(connection);
        ArgumentNullException.ThrowIfNull(wishes);
        connection.Execute("""DELETE FROM "Notices" WHERE "CreatedDate" < now() - make_interval(days => @days)""", new { days = DaysKept });
        var letter = new List<(NoticeKind, NoticeWish)>();
        Receiver? to = null;
        foreach (var wish in wishes)
        {
            var (known, kind, address) = (KindOf(wish.Kind), wish.Kind, wish.Address);
            to = connection.Query<Receiver>("""
                SELECT u."Email", u."DisplayName", u."Language", c."InApp", c."ByEmail" FROM "Users" u
                LEFT JOIN "NoticeChoices" c ON c."UserId" = u."UserId" AND c."Kind" = @kind WHERE u."UserId" = @userId
                """, new { userId, kind }).FirstOrDefault();
            if (to is null)
                return;
            if (to.InApp ?? true)
            {
                var stored = JsonSerializer.Serialize(wish.Values);
                // The same thing again takes the place of the one that nobody read yet, so one event cannot fill the list.
                connection.Execute("""
                    DELETE FROM "Notices" WHERE "UserId" = @userId AND "Kind" = @kind AND "ReadDate" IS NULL AND "Values" = @stored::jsonb AND "Address" IS NOT DISTINCT FROM @address
                        AND "Subject" IS NOT DISTINCT FROM @Subject AND "SubjectId" IS NOT DISTINCT FROM @SubjectId
                    """, new { userId, kind, stored, address, wish.Subject, wish.SubjectId });
                connection.Execute("""
                    INSERT INTO "Notices" ("UserId", "Kind", "Values", "Address", "Subject", "SubjectId") VALUES (@userId, @kind, @stored::jsonb, @address, @Subject, @SubjectId)
                    """, new { userId, kind, stored, address, wish.Subject, wish.SubjectId });
            }
            if (to.ByEmail == true && known.CanEmail && !string.IsNullOrEmpty(to.Email) && mail.IsOn)
                letter.Add((known, wish));
        }
        if (letter.Count > 0)
            Write(connection, userId, to!, letter);
    }

    /// <summary>The newest notices of a person. A person who lost a right no longer sees what it was about.</summary>
    /// <param name="before">Only notices older than the one with this id.</param>
    public IReadOnlyList<Notice> Read(ClaimsPrincipal person, int count, long? before = null)
    {
        var kinds = KindsOf();
        using var connection = connections.NewFor<UserRow>();
        return [.. connection.Query<Stored>($"""
            SELECT * FROM (
                SELECT n."NoticeId", n."Kind", n."Values"::text AS "Values", n."Address", n."CreatedDate", n."ReadDate", n."Subject", {NameFor(connection, IdOf(person))} AS "Name" FROM "Notices" n
                WHERE n."UserId" = @userId AND n."Kind" = ANY(@keys) AND (@before::bigint IS NULL OR n."NoticeId" < @before)) x
            WHERE "Subject" IS NULL OR "Name" IS NOT NULL ORDER BY "NoticeId" DESC LIMIT @count
            """, new { userId = IdOf(person), keys = kinds.Keys.ToArray(), before, count }).Select(one => new Notice(one.NoticeId, kinds[one.Kind].Icon,
                Fill(kinds[one.Kind].Text.ToString(texts), one.Name, JsonSerializer.Deserialize<string[]>(one.Values)!), one.Address, one.CreatedDate, one.ReadDate is null))];
    }

    public int CountUnread(ClaimsPrincipal person)
    {
        using var connection = connections.NewFor<UserRow>();
        return connection.Query<int>($"""
            SELECT count(*)::int FROM "Notices" n WHERE n."UserId" = @userId AND n."ReadDate" IS NULL AND n."Kind" = ANY(@keys) AND (n."Subject" IS NULL OR {NameFor(connection, IdOf(person))} IS NOT NULL)
            """,
            new { userId = IdOf(person), keys = KindsOf().Keys.ToArray() }).Single();
    }

    /// <summary>Marks one notice of this person as read, or all of them.</summary>
    public void MarkRead(ClaimsPrincipal person, long? id)
    {
        using var connection = connections.NewFor<UserRow>();
        connection.Execute("""UPDATE "Notices" SET "ReadDate" = now() WHERE "UserId" = @userId AND "ReadDate" IS NULL AND (@id::bigint IS NULL OR "NoticeId" = @id)""", new { userId = IdOf(person), id });
    }

    /// <summary>The kinds that this person can get, with what was chosen for each.</summary>
    public IReadOnlyList<NoticeChoice> Choices(ClaimsPrincipal person)
    {
        using var connection = connections.NewFor<UserRow>();
        var chosen = connection.Query<Receiver>("""SELECT "Kind", "InApp", "ByEmail" FROM "NoticeChoices" WHERE "UserId" = @userId""", new { userId = IdOf(person) }).ToDictionary(one => one.Kind!);
        return [.. KindsOf().Values.Select(kind => new NoticeChoice(kind, chosen.GetValueOrDefault(kind.Key)?.InApp ?? true, kind.CanEmail && chosen.GetValueOrDefault(kind.Key)?.ByEmail == true))];
    }

    public void Choose(ClaimsPrincipal person, IReadOnlyCollection<string> inApp, IReadOnlyCollection<string> byEmail)
    {
        ArgumentNullException.ThrowIfNull(inApp);
        ArgumentNullException.ThrowIfNull(byEmail);
        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        foreach (var kind in KindsOf().Values)
            connection.Execute("""
                INSERT INTO "NoticeChoices" ("UserId", "Kind", "InApp", "ByEmail") VALUES (@userId, @kind, @app, @email)
                ON CONFLICT ("UserId", "Kind") DO UPDATE SET "InApp" = excluded."InApp", "ByEmail" = excluded."ByEmail"
                """, new { userId = IdOf(person), kind = kind.Key, app = inApp.Contains(kind.Key), email = kind.CanEmail && byEmail.Contains(kind.Key) });
        work.Commit();
    }

    /// <summary>The name of what a notice "n" is about, for this person.</summary>
    private string NameFor(IDbConnection connection, int userId) => about.Length == 0 ? "NULL::text"
        : $"""CASE n."Subject" {string.Join(' ', about.Select(one => $"WHEN '{one.Key}' THEN {one.Name(connection, userId, "n.\"SubjectId\"")}"))} END""";

    /// <summary>In the language of the person who gets it, not of the one who did something.</summary>
    private void Write(IDbConnection connection, int userId, Receiver to, List<(NoticeKind Kind, NoticeWish Wish)> all)
    {
        var language = LozemaCultures.Known(to.Language) ?? LozemaCultures.Default;
        var names = all.Select(one => one.Wish.Subject is null ? null : connection.Query<string>($"""
            SELECT {NameFor(connection, userId)} FROM (SELECT @Subject::text AS "Subject", @SubjectId::int AS "SubjectId") n
            """, new { one.Wish.Subject, one.Wish.SubjectId }).Single()).ToList();
        // Somebody who may not read the name gets no letter about it either.
        var sentences = all.Zip(names).Where(one => one.First.Wish.Subject is null || one.Second is not null).Select(one => Fill(Say(one.First.Kind.Text), one.Second, one.First.Wish.Values)).ToList();
        if (sentences.Count == 0)
            return;
        var request = http.HttpContext?.Request;
        var link = request is null ? null : $"{request.Scheme}://{request.Host}{request.PathBase}{(all.Count == 1 ? all[0].Wish.Address : null) ?? NoticePages.Address}";
        var title = sentences.Count == 1 ? sentences[0] : string.Format(CultureInfo.InvariantCulture, Say(NoticeTexts.Several), sentences.Count);
        outbox.Add(connection, new("notice", null, to.Email!, to.DisplayName, title.Length > 200 ? title[..200] : title, new(language, sentences, link, Say(NoticeTexts.Open)), DateTime.UtcNow.AddDays(LetterDays)));

        string Say(LocalText text) => registry.TryGet(language, text.Key, false) ?? text.ToString(texts);
    }

    private static string Fill(string text, string? name, string[] values) => string.Format(CultureInfo.InvariantCulture, text, name is null ? values : [name, .. values]);

    private static NoticeKind KindOf(string key) => NoticeKinds.All.FirstOrDefault(kind => kind.Key == key) ?? throw new ArgumentException($"There is no kind of notice named {key}.", nameof(key));

    /// <summary>The kinds whose right the signed-in person has.</summary>
    private Dictionary<string, NoticeKind> KindsOf() => NoticeKinds.All.Where(kind => kind.Right is null || permissions.HasPermission(kind.Right)).ToDictionary(kind => kind.Key);

    private static int IdOf(ClaimsPrincipal person) => int.Parse(person.GetIdentifier()!, CultureInfo.InvariantCulture);

    private sealed class Receiver
    {
        public string? Kind { get; set; }
        public string? Email { get; set; }
        public string? DisplayName { get; set; }
        public string? Language { get; set; }
        public bool? InApp { get; set; }
        public bool? ByEmail { get; set; }
    }

    private sealed class Stored
    {
        public long NoticeId { get; set; }
        public string Kind { get; set; } = "";
        public string Values { get; set; } = "";
        public string? Address { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? ReadDate { get; set; }
        public string? Name { get; set; }
    }
}
