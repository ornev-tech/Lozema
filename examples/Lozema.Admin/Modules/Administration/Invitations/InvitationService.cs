using System.Data;
using System.Globalization;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Notices;
using Lozema.Admin.Settings;
using Lozema.AspNetCore.Culture;
using Microsoft.AspNetCore.WebUtilities;
using Npgsql;

namespace Lozema.Admin.Administration;

public sealed class InvitationRequest : ServiceRequest
{
    public string? Email { get; set; }
    public string? DisplayName { get; set; }
    /// <summary>Of the letter and of the page that the link opens.</summary>
    public string? Language { get; set; }
    public List<int>? Roles { get; set; }
}

/// <summary>The link is in this answer only. It is not stored and cannot be read again.</summary>
public sealed class InvitationLinkResponse : ServiceResponse
{
    public int InvitationId { get; set; }
    public string Link { get; set; } = "";
    /// <summary>False when no mail server is set up, so the link has to be handed over.</summary>
    public bool MailIsOn { get; set; }
}

/// <param name="Problem">Null when the account was made.</param>
/// <param name="Field">The form field that is wrong.</param>
public sealed record AcceptResult(string? Problem, string? Field = null);

/// <summary>AD-05.4. Writes, renews and withdraws invitations, and makes the account when one is accepted.</summary>
public sealed class InvitationService(ISqlConnections connections, AccessRules rules, AuditLog log, MailOutbox outbox, MailSettings mail, IUserAccessor users,
    IPasswordHashService hashes, NewPassword newPassword, ITwoLevelCache cache, ILocalTextRegistry registry, ITextLocalizer texts,
    NoticeStore notices)
{
    public const int DaysOpen = 7;
    public const string LetterKind = "invitation";
    public const string Page = "/account/invitation";
    private const int TokenBytes = 32;

    private int ActorId => int.Parse(users.User!.GetIdentifier()!, CultureInfo.InvariantCulture);

    public InvitationLinkResponse Create(IUnitOfWork work, InvitationRequest request, string site)
    {
        ArgumentNullException.ThrowIfNull(work);
        ArgumentNullException.ThrowIfNull(request);
        var name = request.DisplayName.TrimToNull();
        if (name is null || name.Length > 100)
            throw new ValidationError("InvalidName", nameof(InvitationRow.DisplayName), InvitationTexts.NameNeeded.ToString(texts));
        var email = request.Email.TrimToNull();
        if (email is null || email.Length > 100 || !MailAddress.TryCreate(email, out var read) || read.Address != email)
            throw new ValidationError("InvalidEmail", nameof(InvitationRow.Email), InvitationTexts.EmailNeeded.ToString(texts));
        var language = LozemaCultures.Known(request.Language) ?? LozemaCultures.Default;
        var roles = (request.Roles ?? []).Distinct().ToList();

        EnsureMayGive(work, roles);
        var normalized = BaseUserRetrieveService.NormalizeEmail(email);
        if (work.Connection.Exists<UserRow>(UserRow.Fields.NormalizedEmail == normalized))
            throw new ValidationError("UniqueViolation", nameof(InvitationRow.Email), AccessTexts.EmailTaken.ToString(texts));
        // Changes of access wait for each other in EnsureMayGive, so nobody can add the same address in between.
        if (work.Connection.Query<int>("""SELECT 1 FROM "Invitations" WHERE "NormalizedEmail" = @normalized AND "AcceptedDate" IS NULL AND "WithdrawnDate" IS NULL""", new { normalized }).Any())
            throw new ValidationError("InvitedAlready", nameof(InvitationRow.Email), InvitationTexts.InvitedAlready.ToString(texts));

        var (token, hash) = NewToken();
        var id = work.Connection.Query<int>("""
            INSERT INTO "Invitations" ("Email", "NormalizedEmail", "DisplayName", "Language", "TokenHash", "ExpiresDate", "InsertDate", "InsertUserId")
            VALUES (@email, @normalized, @name, @language, @hash, now() + make_interval(days => @days), now(), @actor) RETURNING "InvitationId"
            """, new { email, normalized, name, language, hash, days = DaysOpen, actor = ActorId }).Single();
        foreach (var roleId in roles)
            if (work.Connection.Execute("""INSERT INTO "InvitationRoles" ("InvitationId", "RoleId") SELECT @id, "RoleId" FROM "Roles" WHERE "RoleId" = @roleId""", new { id, roleId }) != 1)
                throw new ValidationError("EntityNotFound", null, AccessTexts.NoSuchRole.ToString(texts));
        var stored = (InvitationRow)AuditLog.Read(work.Connection, new InvitationRow(), id)!;
        log.Write(work.Connection, AuditActions.Insert, stored, [.. AuditLog.Compare(null, stored), .. FieldChange.OfList("Roles", new Dictionary<string, string?>(), RolesOf(work.Connection, id))]);
        return Send(work.Connection, stored, site, token);
    }

    /// <summary>Makes a new link and a new letter. The link before it stops working, so only the latest one is out there.</summary>
    public InvitationLinkResponse Resend(IUnitOfWork work, int id, string site)
    {
        ArgumentNullException.ThrowIfNull(work);
        // Whoever sends it again answers for its roles from now on.
        EnsureMayGive(work, RoleIdsOf(work.Connection, id));
        var before = Open(work.Connection, id);
        var (token, hash) = NewToken();
        work.Connection.Execute("""
            UPDATE "Invitations" SET "TokenHash" = @hash, "ExpiresDate" = now() + make_interval(days => @days), "UpdateDate" = now(), "UpdateUserId" = @actor WHERE "InvitationId" = @id
            """, new { id, hash, days = DaysOpen, actor = ActorId });
        var after = (InvitationRow)AuditLog.Read(work.Connection, new InvitationRow(), id)!;
        log.Write(work.Connection, AuditActions.Update, after, AuditLog.Compare(before, after));
        MailOutbox.Cancel(work.Connection, LetterKind, id);
        return Send(work.Connection, after, site, token);
    }

    public void Withdraw(IUnitOfWork work, int id)
    {
        ArgumentNullException.ThrowIfNull(work);
        var before = Open(work.Connection, id);
        work.Connection.Execute("""UPDATE "Invitations" SET "WithdrawnDate" = now(), "UpdateDate" = now(), "UpdateUserId" = @actor WHERE "InvitationId" = @id""", new { id, actor = ActorId });
        var after = AuditLog.Read(work.Connection, new InvitationRow(), id)!;
        log.Write(work.Connection, AuditActions.Update, after, AuditLog.Compare(before, after));
        MailOutbox.Cancel(work.Connection, LetterKind, id);
    }

    /// <summary>The invitation that a link opens. Null when it was used, withdrawn or replaced, or its time is over; the page does not say which.</summary>
    public InvitationRow? Find(string? token)
    {
        using var connection = connections.NewFor<InvitationRow>();
        return IdOf(connection, token) is int id ? connection.ById<InvitationRow>(id) : null;
    }

    /// <summary>Makes the account with the roles of the invitation, and uses the invitation up. Both happen or neither.</summary>
    public AcceptResult Accept(string? token, string? displayName, string? username, string? password, string? repeated, string language)
    {
        var name = displayName.TrimToNull();
        username = username.TrimToNull();
        if (name is null)
            return Wrong(InvitationTexts.NameNeeded, "displayName");
        if (name.Length > 100)
            return Wrong(AccountTexts.NameTooLong, "displayName");
        if (!UserNames.IsValid(username))
            return Wrong(AccessTexts.InvalidUsername, "username");
        if (password != repeated)
            return Wrong(InvitationTexts.PasswordsDiffer, "repeated");
        try
        {
            newPassword.Validate(password, username);
        }
        catch (ValidationError error)
        {
            return new(error.Message, "wanted");
        }
        // Before the transaction, because it takes long on purpose.
        var (hash, salt) = hashes.Hash(password!);

        using var connection = connections.NewFor<InvitationRow>();
        using var work = new UnitOfWork(connection);
        if (IdOf(connection, token) is not int id)
            return Wrong(InvitationTexts.NoSuchLink);
        var giver = connection.Query<int>("""SELECT coalesce("UpdateUserId", "InsertUserId") FROM "Invitations" WHERE "InvitationId" = @id""", new { id }).Single();
        if (!rules.MayGive(work, giver, RoleIdsOf(connection, id)))
            return Wrong(InvitationTexts.NoSuchLink);
        // Locks the invitation, so two requests with one link make one account.
        var before = (InvitationRow)AuditLog.Read(connection, new InvitationRow(), id)!;
        if (IdOf(connection, token) != id)
            return Wrong(InvitationTexts.NoSuchLink);

        int userId;
        try
        {
            userId = (int)connection.InsertAndGetID(new UserRow
            {
                Username = username,
                NormalizedUsername = BaseUserRetrieveService.NormalizeUsername(username!),
                DisplayName = name,
                Email = before.Email,
                NormalizedEmail = BaseUserRetrieveService.NormalizeEmail(before.Email!),
                Source = UserRow.OwnSource,
                PasswordHash = hash,
                PasswordSalt = salt,
                IsActive = 1,
                Language = language,
                InsertDate = DateTime.UtcNow,
                InsertUserId = giver,
            })!.Value;
        }
        catch (Exception error) when (error.GetBaseException() is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } taken)
        {
            return taken.ConstraintName == "UQ_Users_NormalizedEmail" ? Wrong(AccessTexts.EmailTaken) : Wrong(AccessTexts.UsernameTaken, "username");
        }
        connection.Execute("""INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT @userId, "RoleId" FROM "InvitationRoles" WHERE "InvitationId" = @id""", new { userId, id });
        connection.Execute("""UPDATE "Invitations" SET "AcceptedDate" = now(), "AcceptedUserId" = @userId WHERE "InvitationId" = @id""", new { userId, id });
        MailOutbox.Cancel(connection, LetterKind, id);

        var person = AuditLog.Read(connection, new UserRow(), userId)!;
        log.Write(connection, AuditActions.Insert, person,
            [.. AuditLog.Compare(null, person), .. FieldChange.OfList("Roles", new Dictionary<string, string?>(), UserRoleEndpoint.RolesOf(connection, userId))]);
        var after = AuditLog.Read(connection, new InvitationRow(), id)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(before, after));
        notices.Tell(connection, NoticeKinds.InvitationAccepted, giver, "/invitations", name);
        cache.InvalidateOnCommit(work, UserRow.Fields);
        work.Commit();
        return new(null);

        AcceptResult Wrong(LocalText problem, string? field = null) => new(problem.ToString(texts), field);
    }

    private InvitationLinkResponse Send(IDbConnection connection, InvitationRow invitation, string site, string token)
    {
        var language = invitation.Language!;
        var link = $"{site}{Page}?token={token}";
        var company = connection.ById<CompanyRow>(CompanyRow.FirstId);
        var companyName = (language == LozemaCultures.English ? company.EnglishName.TrimToNull() : null) ?? company.ArabicName!;
        var inviter = connection.ById<UserRow>(ActorId, query => query.Select(UserRow.Fields.DisplayName)).DisplayName!;
        // Mail knows no time zone of its reader, so the letter names the one it means.
        var until = invitation.ExpiresDate!.Value.ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);
        outbox.Add(connection, new(LetterKind, invitation.InvitationId, invitation.Email!, invitation.DisplayName, Say(InvitationTexts.LetterSubject, companyName),
            new(language, [Say(InvitationTexts.LetterHello, invitation.DisplayName!), Say(InvitationTexts.LetterBody, inviter, companyName)], link, Say(InvitationTexts.LetterLink),
                [Say(InvitationTexts.LetterEnd, until)]), invitation.ExpiresDate));
        return new() { InvitationId = invitation.InvitationId!.Value, Link = link, MailIsOn = mail.IsOn };

        // In the language of the person who is invited, not of the one who invites.
        string Say(LocalText text, params string[] values) => string.Format(CultureInfo.InvariantCulture, registry.TryGet(language, text.Key, false) ?? text.ToString(texts), values);
    }

    private void EnsureMayGive(IUnitOfWork work, List<int> roles)
    {
        if (!rules.MayGive(work, ActorId, roles))
            throw new ValidationError("MoreThanOwn", null, AccessTexts.MoreThanOwn.ToString(texts));
    }

    /// <summary>Locks an invitation that was neither accepted nor withdrawn. One whose time is over is still open: it can be sent again.</summary>
    private InvitationRow Open(IDbConnection connection, int id)
    {
        var row = (InvitationRow?)AuditLog.Read(connection, new InvitationRow(), id)
            ?? throw new ValidationError("EntityNotFound", null, InvitationTexts.NotFound.ToString(texts));
        return row.AcceptedDate is null && row.WithdrawnDate is null ? row : throw new ValidationError("NotOpen", null, InvitationTexts.NotOpen.ToString(texts));
    }

    private static int? IdOf(IDbConnection connection, string? token) => string.IsNullOrEmpty(token) || token.Length > 100 ? null : connection.Query<int?>("""
        SELECT "InvitationId" FROM "Invitations" WHERE "TokenHash" = @hash AND "AcceptedDate" IS NULL AND "WithdrawnDate" IS NULL AND "ExpiresDate" > now()
        """, new { hash = Hash(token) }).FirstOrDefault();

    private static List<int> RoleIdsOf(IDbConnection connection, int id) => [.. connection.Query<int>("""SELECT "RoleId" FROM "InvitationRoles" WHERE "InvitationId" = @id""", new { id })];

    private static Dictionary<string, string?> RolesOf(IDbConnection connection, int id) => connection.Query<RoleRow>("""
        SELECT r."RoleKey", r."RoleName" FROM "InvitationRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" WHERE l."InvitationId" = @id
        """, new { id }).ToDictionary(row => row.RoleKey!, row => row.RoleName);

    /// <summary>256 random bits, so a plain hash is enough: there is nothing to guess.</summary>
    private static (string Token, string Hash) NewToken()
    {
        var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(TokenBytes));
        return (token, Hash(token));
    }

    private static string Hash(string token) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
