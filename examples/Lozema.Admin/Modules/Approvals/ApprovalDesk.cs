using System.Data;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Notices;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Approvals;

public sealed class ApprovalStep
{
    public int ApprovalId { get; set; }
    public int Position { get; set; }
    /// <summary>Whose decision it is.</summary>
    public int UserId { get; set; }
    public string Name { get; set; } = "";
    /// <summary>Who handed it over.</summary>
    public string? PassedName { get; set; }
    public string State { get; set; } = ApprovalState.Waiting;
    /// <summary>Who decided. Another than <see cref="UserId"/> did it as a stand-in.</summary>
    public int? ActorUserId { get; set; }
    public string? ActorName { get; set; }
    public DateTime? DecidedDate { get; set; }
    public string? Comment { get; set; }
    /// <summary>The reader decides it now, for themselves or as a stand-in.</summary>
    public bool MayDecide { get; set; }
    public bool MayPass { get; set; }
}

public sealed class Approval
{
    public int ApprovalId { get; set; }
    public string Subject { get; set; } = "";
    public int SubjectId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = "";
    public DateTime InsertDate { get; set; }
    public string? Note { get; set; }
    public bool InOrder { get; set; }
    public bool SeparateDuties { get; set; }
    public string State { get; set; } = ApprovalState.Waiting;
    public DateTime? EndedDate { get; set; }
    /// <summary>It was used up. What it stood for needs a new one.</summary>
    public DateTime? SpentDate { get; set; }
    public IReadOnlyList<ApprovalStep> Steps { get; set; } = [];
}

/// <summary>One decision that waits for the reader.</summary>
public sealed class WaitingDecision
{
    public int ApprovalId { get; set; }
    public int Position { get; set; }
    public string Subject { get; set; } = "";
    public int SubjectId { get; set; }
    /// <summary>Of the thing, read with the rights of the reader.</summary>
    public string Title { get; set; } = "";
    public string? Address { get; set; }
    public string AskedBy { get; set; } = "";
    public DateTime InsertDate { get; set; }
    public string? Note { get; set; }
    /// <summary>For whom the reader stands in. Empty for an own decision.</summary>
    public string? ForName { get; set; }
}

public sealed class StandIn
{
    public int StandInId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = "";
    public int StandInUserId { get; set; }
    public string StandInName { get; set; } = "";
    public DateOnly FromDate { get; set; }
    public DateOnly ToDate { get; set; }
    public string TimeZone { get; set; } = "";
    public bool IsNow { get; set; }
}

/// <summary>
/// TM-14. Asks, decides and remembers, for every kind of thing that has an <see cref="IApprovalSubject"/>. A decision needs three things: the
/// right of the subject, that the person sees it, and that the step is theirs or that they stand in for its owner at that moment.
/// </summary>
public sealed class ApprovalDesk(IEnumerable<IApprovalSubject> subjects, AccessRules rules, IPermissionService permissions, IUserAccessor users, AuditLog log, ITextLocalizer texts, TimeProvider clock)
{
    public const int MostSteps = 20, LongestText = 1000, MostStandIns = 10;

    private readonly Dictionary<string, IApprovalSubject> all = subjects.ToDictionary(one => one.Key);

    private const string Columns = """
        a."ApprovalId", a."Subject", a."SubjectId", a."UserId", u."DisplayName" AS "UserName", a."InsertDate", a."Note", a."InOrder", a."SeparateDuties", a."State", a."EndedDate", a."SpentDate"
        """;

    /// <summary>Whether <c>i</c>, a row of "ApprovalStandIns", holds at this moment.</summary>
    private const string IsNow = """(@now AT TIME ZONE i."TimeZone")::date BETWEEN i."FromDate" AND i."ToDate" """;

    /// <summary>The signed-in person. Whoever may see nothing that is approved is refused here, before anything is looked up.</summary>
    public Approver Current
    {
        get
        {
            var id = int.TryParse(users.User?.GetIdentifier(), CultureInfo.InvariantCulture, out var known) ? known : throw new ValidationError("NotLoggedIn", "Nobody is signed in.");
            return all.Values.Any(one => permissions.HasPermission(one.ViewRight)) ? new(id, CompanyRow.FirstId, permissions.HasPermission) : throw Refuse("AccessDenied", null, ApprovalTexts.NoAccess);
        }
    }

    public Approver Of(IDbConnection connection, int userId) => new(userId, CompanyRow.FirstId, rules.RightsOf(connection, userId));

    /// <param name="userIds">Who decides, in this order when <paramref name="inOrder"/>.</param>
    public int Ask(IUnitOfWork uow, Approver actor, string subject, int subjectId, IReadOnlyList<int>? userIds, bool inOrder, string? note)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var (connection, about) = (uow.Connection, SubjectOf(subject));
        MustSee(connection, actor, about, subjectId);
        if (!about.MayAsk(connection, actor, subjectId))
            throw Refuse("AccessDenied", null, ApprovalTexts.NoRight);
        if (userIds is not { Count: > 0 and <= MostSteps } || userIds.Distinct().Count() != userIds.Count)
            throw Refuse("PeopleNeeded", "UserIds", ApprovalTexts.PeopleNeeded, MostSteps);
        note = note.TrimToNull();
        if (note?.Length > LongestText)
            throw Refuse("TooLong", "Note", ApprovalTexts.TooLong, LongestText);
        var isSeparate = IsSeparate(connection, actor.CompanyId);
        MustFit(connection, about, actor.UserId, subjectId, userIds, isSeparate);
        about.LetIn(uow, actor, subjectId, [.. userIds.Except(about.Seeing(connection, actor.CompanyId, subjectId, userIds))]);

        var id = connection.Query<int?>("""
            INSERT INTO "Approvals" ("CompanyId", "Subject", "SubjectId", "UserId", "InsertDate", "Note", "InOrder", "SeparateDuties")
            VALUES (@CompanyId, @subject, @subjectId, @UserId, @now, @note, @inOrder, @isSeparate) ON CONFLICT DO NOTHING RETURNING "ApprovalId"
            """, new { actor.CompanyId, subject, subjectId, actor.UserId, now = clock.GetUtcNow(), note, inOrder, isSeparate }).FirstOrDefault() ?? throw Refuse("AlreadyAsked", null, ApprovalTexts.AlreadyAsked);
        connection.Execute("""INSERT INTO "ApprovalSteps" ("ApprovalId", "Position", "UserId") SELECT @id, n, u FROM unnest(@people) WITH ORDINALITY x(u, n)""", new { id, people = userIds.ToArray() });
        about.Happened(uow, actor, subjectId, id, ApprovalState.Waiting);
        TellNext(connection, about, actor.UserId, Read(connection, id));
        return id;
    }

    /// <param name="decision">Approved, rejected or changes. The last two need a reason and end the whole approval.</param>
    public void Decide(IUnitOfWork uow, Approver actor, int approvalId, int position, string? decision, string? comment)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var approval = Locked(connection, actor, approvalId);
        var about = SubjectOf(approval.Subject);
        if (decision is not (ApprovalState.Approved or ApprovalState.Rejected or ApprovalState.Changes))
            throw new ValidationError("WrongValue", "Decision", "Decision is approved, rejected or changes.");
        comment = comment.TrimToNull();
        if (comment is null && decision != ApprovalState.Approved)
            throw Refuse("CommentNeeded", "Comment", ApprovalTexts.CommentNeeded);
        if (comment?.Length > LongestText)
            throw Refuse("TooLong", "Comment", ApprovalTexts.TooLong, LongestText);
        var step = Open(approval, position);
        if (approval.InOrder && approval.Steps.Any(one => one.Position < position && one.State == ApprovalState.Waiting))
            throw Refuse("NotYourTurn", null, ApprovalTexts.NotYourTurn);
        if (!IsFor(connection, actor.UserId, step.UserId))
            throw Refuse("AccessDenied", null, ApprovalTexts.NotYours);
        if (!actor.Has(about.Right))
            throw Refuse("AccessDenied", null, ApprovalTexts.CannotApprove, NameOf(connection, actor.UserId));
        if (approval.SeparateDuties)
        {
            // The work may have changed hands since it was asked for.
            if (actor.UserId == approval.UserId || about.Doers(connection, approval.SubjectId) is var doers && (doers.Contains(actor.UserId) || doers.Contains(step.UserId)))
                throw Refuse("OwnWork", null, ApprovalTexts.OwnWork, NameOf(connection, actor.UserId));
            if (approval.Steps.Any(one => one.ActorUserId == actor.UserId))
                throw Refuse("SamePerson", null, ApprovalTexts.SamePerson);
        }
        var now = clock.GetUtcNow();
        connection.Execute("""
            UPDATE "ApprovalSteps" SET "State" = @decision, "ActorUserId" = @UserId, "DecidedDate" = @now, "Comment" = @comment WHERE "ApprovalId" = @approvalId AND "Position" = @position
            """, new { approvalId, position, decision, actor.UserId, now, comment });
        if (decision == ApprovalState.Approved && approval.Steps.Any(one => one.Position != position && one.State == ApprovalState.Waiting))
        {
            if (approval.InOrder)
                TellNext(connection, about, approval.UserId, Read(connection, approvalId));
            return;
        }
        End(connection, approvalId, decision, now);
        about.Happened(uow, actor, approval.SubjectId, approvalId, decision);
        if (approval.UserId != actor.UserId && about.Seeing(connection, actor.CompanyId, approval.SubjectId, [approval.UserId]).Count > 0)
            about.Tell(connection, approval.UserId, decision switch
            {
                ApprovalState.Approved => Wish(about, approval.SubjectId, ApprovalTexts.Decided),
                ApprovalState.Rejected => Wish(about, approval.SubjectId, ApprovalTexts.Rejected, NameOf(connection, actor.UserId)),
                _ => Wish(about, approval.SubjectId, ApprovalTexts.Changes, NameOf(connection, actor.UserId)),
            });
    }

    /// <summary>Hands one decision to somebody else for good. Only whoever it belongs to does that, not a stand-in.</summary>
    public void Pass(IUnitOfWork uow, Approver actor, int approvalId, int position, int userId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var approval = Locked(connection, actor, approvalId);
        var about = SubjectOf(approval.Subject);
        var step = Open(approval, position);
        if (step.UserId != actor.UserId || !actor.Has(about.Right))
            throw Refuse("AccessDenied", null, ApprovalTexts.NotYours);
        if (approval.Steps.Any(one => one.UserId == userId))
            throw Refuse("PeopleNeeded", "UserId", ApprovalTexts.PeopleNeeded, MostSteps);
        MustFit(connection, about, approval.UserId, approval.SubjectId, [userId], approval.SeparateDuties);
        // Nobody opens a thing to others by passing on a decision about it.
        if (about.Seeing(connection, actor.CompanyId, approval.SubjectId, [userId]).Count == 0)
            about.LetIn(uow, actor, approval.SubjectId, [userId]);
        connection.Execute("""UPDATE "ApprovalSteps" SET "UserId" = @userId, "PassedUserId" = @by WHERE "ApprovalId" = @approvalId AND "Position" = @position""", new { approvalId, position, userId, by = actor.UserId });
        TellNext(connection, about, actor.UserId, Read(connection, approvalId), position);
    }

    public void Withdraw(IUnitOfWork uow, Approver actor, int approvalId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var approval = Locked(uow.Connection, actor, approvalId);
        var about = SubjectOf(approval.Subject);
        if (approval.State != ApprovalState.Waiting)
            throw Refuse("AlreadyEnded", null, ApprovalTexts.AlreadyEnded);
        if (approval.UserId != actor.UserId && !about.MayAsk(uow.Connection, actor, approval.SubjectId))
            throw Refuse("AccessDenied", null, ApprovalTexts.NoRight);
        End(uow.Connection, approvalId, ApprovalState.Withdrawn, clock.GetUtcNow());
        about.Happened(uow, actor, approval.SubjectId, approvalId, ApprovalState.Withdrawn);
    }

    /// <summary>All approvals of one thing, the newest first.</summary>
    public IReadOnlyList<Approval> List(IDbConnection connection, Approver actor, string subject, int subjectId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var about = SubjectOf(subject);
        MustSee(connection, actor, about, subjectId);
        var found = Read(connection, """a."Subject" = @subject AND a."SubjectId" = @subjectId""", new { subject, subjectId });
        foreach (var approval in found.Where(one => one.State == ApprovalState.Waiting && actor.Has(about.Right)))
            foreach (var step in approval.Steps.Where(one => one.State == ApprovalState.Waiting))
            {
                step.MayPass = step.UserId == actor.UserId;
                step.MayDecide = IsFor(connection, actor.UserId, step.UserId) && !(approval.InOrder && approval.Steps.Any(one => one.Position < step.Position && one.State == ApprovalState.Waiting))
                    && !(approval.SeparateDuties && (actor.UserId == approval.UserId || approval.Steps.Any(one => one.ActorUserId == actor.UserId) || about.Doers(connection, subjectId).Contains(actor.UserId)));
            }
        return found;
    }

    /// <summary>What this person can decide now, for themselves and for those whom they stand in for. The oldest first.</summary>
    public IReadOnlyList<WaitingDecision> Waiting(IDbConnection connection, Approver actor)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var open = all.Values.Where(one => actor.Has(one.Right)).ToList();
        if (open.Count == 0)
            return [];
        var name = $"""CASE a."Subject" {string.Join(' ', open.Select(one => $"WHEN '{one.Key}' THEN {one.Name(connection, actor.UserId, "a.\"SubjectId\"")}"))} END""";
        var found = connection.Query<WaitingDecision>($"""
            SELECT * FROM (
                SELECT a."ApprovalId", s."Position", a."Subject", a."SubjectId", {name} AS "Title", u."DisplayName" AS "AskedBy", a."InsertDate", a."Note", CASE WHEN s."UserId" <> @UserId THEN o."DisplayName" END AS "ForName"
                FROM "ApprovalSteps" s JOIN "Approvals" a USING ("ApprovalId") JOIN "Users" u ON u."UserId" = a."UserId" JOIN "Users" o ON o."UserId" = s."UserId"
                WHERE a."State" = 'waiting' AND s."State" = 'waiting' AND a."CompanyId" = @CompanyId
                    AND (s."UserId" = @UserId OR s."UserId" IN (SELECT i."UserId" FROM "ApprovalStandIns" i WHERE i."StandInUserId" = @UserId AND {IsNow}))
                    AND NOT (a."InOrder" AND EXISTS (SELECT 1 FROM "ApprovalSteps" e WHERE e."ApprovalId" = a."ApprovalId" AND e."Position" < s."Position" AND e."State" = 'waiting'))
                    AND NOT (a."SeparateDuties" AND (a."UserId" = @UserId OR EXISTS (SELECT 1 FROM "ApprovalSteps" e WHERE e."ApprovalId" = a."ApprovalId" AND e."ActorUserId" = @UserId)))) x
            WHERE "Title" IS NOT NULL ORDER BY "InsertDate", "ApprovalId", "Position" LIMIT 200
            """, new { actor.UserId, actor.CompanyId, now = clock.GetUtcNow() }).ToList();
        foreach (var one in found)
            (one.Address, one.InsertDate) = (all[one.Subject].Address(one.SubjectId), DateTime.SpecifyKind(one.InsertDate, DateTimeKind.Utc));
        return found;
    }

    /// <summary>Who can be asked: people with the right, and with separated duties none who did the work or asks for it.</summary>
    public IReadOnlyDictionary<int, string> Candidates(IDbConnection connection, Approver actor, NoticeStore people, string subject, int subjectId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(people);
        var about = SubjectOf(subject);
        MustSee(connection, actor, about, subjectId);
        var able = people.PeopleWith(connection, about.Right).ToList();
        if (IsSeparate(connection, actor.CompanyId))
            able = [.. able.Except(about.Doers(connection, subjectId)).Where(id => id != actor.UserId)];
        return NamesOf(connection, able);
    }

    /// <summary>The state of the last approval of a thing that still holds: null when there is none, or when it was used up.</summary>
    public static string? StateOf(IDbConnection connection, string subject, int subjectId) => connection.Query<string?>("""
        SELECT "State" FROM "Approvals" WHERE "Subject" = @subject AND "SubjectId" = @subjectId AND "SpentDate" IS NULL ORDER BY "ApprovalId" DESC LIMIT 1
        """, new { subject, subjectId }).FirstOrDefault();

    /// <summary>What was approved begins again, so its approval no longer counts.</summary>
    public static void Spend(IDbConnection connection, string subject, int subjectId, DateTimeOffset now) => connection.Execute("""
        UPDATE "Approvals" SET "SpentDate" = @now WHERE "Subject" = @subject AND "SubjectId" = @subjectId AND "State" = 'approved' AND "SpentDate" IS NULL
        """, new { subject, subjectId, now });

    /// <summary>The thing needs no answer any more, such as a task that went to the archive.</summary>
    public static void Close(IDbConnection connection, string subject, int subjectId, DateTimeOffset now) => connection.Execute("""
        UPDATE "Approvals" SET "State" = 'withdrawn', "EndedDate" = @now WHERE "Subject" = @subject AND "SubjectId" = @subjectId AND "State" = 'waiting'
        """, new { subject, subjectId, now });

    /// <summary>On until a company turns it off: nobody approves what they did or asked for themselves.</summary>
    public static bool IsSeparate(IDbConnection connection, int companyId) =>
        connection.Query<bool?>("""SELECT "SeparateDuties" FROM "ApprovalPolicies" WHERE "CompanyId" = @companyId""", new { companyId }).FirstOrDefault() ?? true;

    /// <summary>Holds for approvals that are asked for from now on.</summary>
    public void SetSeparate(IDbConnection connection, Approver actor, bool isSeparate)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var before = IsSeparate(connection, actor.CompanyId);
        if (before == isSeparate)
            return;
        connection.Execute("""
            INSERT INTO "ApprovalPolicies" ("CompanyId", "SeparateDuties") VALUES (@CompanyId, @isSeparate) ON CONFLICT ("CompanyId") DO UPDATE SET "SeparateDuties" = excluded."SeparateDuties"
            """, new { actor.CompanyId, isSeparate });
        log.Write(connection, AuditActions.Update, CompanyRow.Fields.RowIdentifier, actor.CompanyId, AuditFieldTexts.SeparateDuties.ToString(texts),
            [new() { Field = nameof(AuditFieldTexts.SeparateDuties), Type = FieldChange.YesNo, Old = before, New = isSeparate }]);
    }

    /// <summary>Who stands in for this person, and for whom this person stands in, without what has ended.</summary>
    public IReadOnlyList<StandIn> StandInsOf(IDbConnection connection, int userId)
    {
        return [.. connection.Query<Stored>($"""
            SELECT i.*, u."DisplayName" AS "UserName", s."DisplayName" AS "StandInName", {IsNow} AS "IsNow" FROM "ApprovalStandIns" i JOIN "Users" u ON u."UserId" = i."UserId" JOIN "Users" s ON s."UserId" = i."StandInUserId"
            WHERE @userId IN (i."UserId", i."StandInUserId") AND i."ToDate" >= (@now AT TIME ZONE i."TimeZone")::date ORDER BY i."FromDate", i."StandInId"
            """, new { userId, now = clock.GetUtcNow() }).Select(one => new StandIn
            {
                StandInId = one.StandInId, UserId = one.UserId, UserName = one.UserName, StandInUserId = one.StandInUserId, StandInName = one.StandInName, FromDate = one.FromDate, ToDate = one.ToDate, TimeZone = one.TimeZone, IsNow = one.IsNow,
            })];
    }

    private sealed class Stored
    {
        public int StandInId { get; set; }
        public int UserId { get; set; }
        public string UserName { get; set; } = "";
        public int StandInUserId { get; set; }
        public string StandInName { get; set; } = "";
        public DateOnly FromDate { get; set; }
        public DateOnly ToDate { get; set; }
        public string TimeZone { get; set; } = "";
        public bool IsNow { get; set; }
    }

    /// <summary>A person names their own stand-in and nobody else's. It begins and ends by itself, and gives nothing but the decision.</summary>
    public void AddStandIn(IUnitOfWork uow, Approver actor, int standInUserId, DateOnly from, DateOnly to, string? timeZone)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var zone = Host.Services.ReaderZone.Of(timeZone);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).DateTime);
        if (standInUserId == actor.UserId || from > to || to < today || to > today.AddYears(1) || !NamesOf(connection, [standInUserId]).TryGetValue(standInUserId, out var name))
            throw Refuse("WrongDays", "StandInUserId", ApprovalTexts.WrongDays);
        connection.Execute("SELECT pg_advisory_xact_lock(hashtext('ApprovalStandIns'), @UserId)", new { actor.UserId });
        var own = StandInsOf(connection, actor.UserId).Where(one => one.UserId == actor.UserId).ToList();
        if (own.Count >= MostStandIns)
            throw Refuse("TooManyStandIns", null, ApprovalTexts.TooManyStandIns, MostStandIns);
        if (own.Exists(one => one.FromDate <= to && from <= one.ToDate))
            throw Refuse("Overlap", "FromDate", ApprovalTexts.Overlap);
        connection.Execute("""
            INSERT INTO "ApprovalStandIns" ("UserId", "StandInUserId", "FromDate", "ToDate", "TimeZone") VALUES (@UserId, @standInUserId, @from, @to, @zone)
            """, new { actor.UserId, standInUserId, from, to, zone = zone.Id });
        LogStandIn(connection, actor, null, $"{name}, {Day(from)} - {Day(to)}");
    }

    public void RemoveStandIn(IUnitOfWork uow, Approver actor, int standInId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var old = StandInsOf(uow.Connection, actor.UserId).FirstOrDefault(one => one.StandInId == standInId && one.UserId == actor.UserId);
        if (old is null)
            return;
        uow.Connection.Execute("""DELETE FROM "ApprovalStandIns" WHERE "StandInId" = @standInId""", new { standInId });
        LogStandIn(uow.Connection, actor, $"{old.StandInName}, {Day(old.FromDate)} - {Day(old.ToDate)}", null);
    }

    private void LogStandIn(IDbConnection connection, Approver actor, string? before, string? after) => log.Write(connection, AuditActions.Update, UserRow.Fields.RowIdentifier, actor.UserId,
        connection.Query<string>("""SELECT "Username" FROM "Users" WHERE "UserId" = @UserId""", new { actor.UserId }).Single(), [new() { Field = nameof(AuditFieldTexts.ApprovalStandIn), Old = before, New = after }]);

    private static string Day(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private void MustFit(IDbConnection connection, IApprovalSubject about, int askerId, int subjectId, IReadOnlyList<int> userIds, bool isSeparate)
    {
        var names = NamesOf(connection, userIds);
        var doers = isSeparate ? about.Doers(connection, subjectId) : [];
        foreach (var id in userIds)
        {
            // Somebody whose account is switched off has no rights and no name here.
            if (!names.TryGetValue(id, out var name) || !rules.RightsOf(connection, id)(about.Right))
                throw Refuse("CannotApprove", "UserIds", ApprovalTexts.CannotApprove, name ?? "؟");
            if (isSeparate && (id == askerId || doers.Contains(id)))
                throw Refuse("OwnWork", "UserIds", ApprovalTexts.OwnWork, name);
        }
    }

    /// <summary>Tells whoever decides next, and their stand-in when they are away.</summary>
    private void TellNext(IDbConnection connection, IApprovalSubject about, int fromUserId, Approval approval, int? only = null)
    {
        var waiting = approval.Steps.Where(one => one.State == ApprovalState.Waiting).ToList();
        var next = (approval.InOrder ? waiting.Take(1) : waiting).Where(one => only is null || one.Position == only).Select(one => one.UserId).ToList();
        if (next.Count == 0)
            return;
        next.AddRange(connection.Query<int>($"""SELECT i."StandInUserId" FROM "ApprovalStandIns" i WHERE i."UserId" = ANY(@next) AND {IsNow}""", new { next = next.ToArray(), now = clock.GetUtcNow() }));
        var name = NameOf(connection, approval.UserId);
        foreach (var id in about.Seeing(connection, CompanyRow.FirstId, approval.SubjectId, [.. next.Distinct()]).Where(id => id != fromUserId && rules.RightsOf(connection, id)(about.Right)))
            about.Tell(connection, id, Wish(about, approval.SubjectId, ApprovalTexts.Asked, name));
    }

    private static NoticeWish Wish(IApprovalSubject about, int id, string kind, params string[] values) => new(kind, about.Address(id), values, about.Key, id);

    private bool IsFor(IDbConnection connection, int actorId, int userId) => actorId == userId
        || connection.Query<int>($"""SELECT 1 FROM "ApprovalStandIns" i WHERE i."UserId" = @userId AND i."StandInUserId" = @actorId AND {IsNow}""", new { userId, actorId, now = clock.GetUtcNow() }).Any();

    private IApprovalSubject SubjectOf(string? key) => key is not null && all.TryGetValue(key, out var found) ? found : throw Refuse("EntityNotFound", null, ApprovalTexts.NoSuchApproval);

    private void MustSee(IDbConnection connection, Approver actor, IApprovalSubject about, int subjectId)
    {
        if (about.Seeing(connection, actor.CompanyId, subjectId, [actor.UserId]).Count == 0)
            throw Refuse("EntityNotFound", null, ApprovalTexts.NoSuchApproval);
    }

    private Approval Locked(IDbConnection connection, Approver actor, int approvalId)
    {
        connection.Execute("""SELECT 1 FROM "Approvals" WHERE "ApprovalId" = @approvalId FOR UPDATE""", new { approvalId });
        var approval = Read(connection, """a."ApprovalId" = @approvalId AND a."CompanyId" = @CompanyId""", new { approvalId, actor.CompanyId }).FirstOrDefault() ?? throw Refuse("EntityNotFound", null, ApprovalTexts.NoSuchApproval);
        MustSee(connection, actor, SubjectOf(approval.Subject), approval.SubjectId);
        return approval;
    }

    private ApprovalStep Open(Approval approval, int position)
    {
        var step = approval.Steps.FirstOrDefault(one => one.Position == position) ?? throw Refuse("EntityNotFound", null, ApprovalTexts.NoSuchApproval);
        return step.State != ApprovalState.Waiting ? throw Refuse("AlreadyDecided", null, ApprovalTexts.AlreadyDecided)
            : approval.State != ApprovalState.Waiting ? throw Refuse("AlreadyEnded", null, ApprovalTexts.AlreadyEnded) : step;
    }

    private static void End(IDbConnection connection, int approvalId, string state, DateTimeOffset now) =>
        connection.Execute("""UPDATE "Approvals" SET "State" = @state, "EndedDate" = @now WHERE "ApprovalId" = @approvalId""", new { approvalId, state, now });

    private static Approval Read(IDbConnection connection, int approvalId) => Read(connection, """a."ApprovalId" = @approvalId""", new { approvalId }).Single();

    private static List<Approval> Read(IDbConnection connection, string where, object values)
    {
        var found = connection.Query<Approval>($"""SELECT {Columns} FROM "Approvals" a JOIN "Users" u USING ("UserId") WHERE {where} ORDER BY a."ApprovalId" DESC LIMIT 100""", values).ToList();
        var steps = connection.Query<ApprovalStep>("""
            SELECT s."ApprovalId", s."Position", s."UserId", u."DisplayName" AS "Name", p."DisplayName" AS "PassedName", s."State", s."ActorUserId", a."DisplayName" AS "ActorName", s."DecidedDate", s."Comment"
            FROM "ApprovalSteps" s JOIN "Users" u USING ("UserId") LEFT JOIN "Users" p ON p."UserId" = s."PassedUserId" LEFT JOIN "Users" a ON a."UserId" = s."ActorUserId"
            WHERE s."ApprovalId" = ANY(@ids) ORDER BY s."Position"
            """, new { ids = found.Select(one => one.ApprovalId).ToArray() }).ToLookup(one => one.ApprovalId);
        foreach (var one in found)
        {
            one.Steps = [.. steps[one.ApprovalId]];
            (one.InsertDate, one.EndedDate, one.SpentDate) = (Utc(one.InsertDate)!.Value, Utc(one.EndedDate), Utc(one.SpentDate));
            foreach (var step in one.Steps)
                step.DecidedDate = Utc(step.DecidedDate);
        }
        return found;

        static DateTime? Utc(DateTime? time) => time is { } known ? DateTime.SpecifyKind(known, DateTimeKind.Utc) : null;
    }

    private sealed class Named
    {
        public int UserId { get; set; }
        public string DisplayName { get; set; } = "";
    }

    private static Dictionary<int, string> NamesOf(IDbConnection connection, IReadOnlyCollection<int> ids) =>
        connection.Query<Named>("""SELECT "UserId", "DisplayName" FROM "Users" WHERE "UserId" = ANY(@ids) AND "IsActive" = 1 ORDER BY "DisplayName", "UserId" """, new { ids = ids.ToArray() }).ToDictionary(one => one.UserId, one => one.DisplayName);

    private static string NameOf(IDbConnection connection, int userId) => connection.Query<string>("""SELECT "DisplayName" FROM "Users" WHERE "UserId" = @userId""", new { userId }).Single();

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] values) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), values));
}
