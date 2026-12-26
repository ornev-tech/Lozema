using Lozema.Admin.Settings;
using Serenity.Extensions.Entities;

namespace Lozema.Admin.Administration;

/// <summary>An invitation to make an account. The hash of its link is never read into a row.</summary>
[ConnectionKey("Default"), Module("Administration"), TableName("Invitations")]
[DisplayText("الدعوات"), InstanceName("دعوة")]
[DataAuditLog, ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
public sealed class InvitationRow : LoggingRow<InvitationRow.RowFields>, IIdRow, INameRow
{
    public const string Pending = "pending", Expired = "expired", Accepted = "accepted", Withdrawn = "withdrawn";

    private const string Letter = $"""
        SELECT {MailOutbox.StateOf} FROM "MailMessages" m WHERE m."Kind" = '{InvitationService.LetterKind}' AND m."RecordId" = T0."InvitationId"
        ORDER BY m."MailMessageId" DESC LIMIT 1
        """;

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? InvitationId { get => fields.InvitationId[this]; set => fields.InvitationId[this] = value; }

    [DisplayText("البريد الإلكتروني"), Size(100), NotNull, QuickSearch, NameProperty]
    public string? Email { get => fields.Email[this]; set => fields.Email[this] = value; }

    [DisplayText("الاسم"), Size(100), NotNull, QuickSearch]
    public string? DisplayName { get => fields.DisplayName[this]; set => fields.DisplayName[this] = value; }

    [DisplayText("لغة الرسالة"), Size(5), NotNull]
    public string? Language { get => fields.Language[this]; set => fields.Language[this] = value; }

    [DisplayText("تنتهي في"), NotNull, DateTimeKind(DateTimeKind.Utc)]
    public DateTime? ExpiresDate { get => fields.ExpiresDate[this]; set => fields.ExpiresDate[this] = value; }

    [DisplayText("قُبلت في"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? AcceptedDate { get => fields.AcceptedDate[this]; set => fields.AcceptedDate[this] = value; }

    [DisplayText("حساب المدعو")]
    public int? AcceptedUserId { get => fields.AcceptedUserId[this]; set => fields.AcceptedUserId[this] = value; }

    [DisplayText("سُحبت في"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? WithdrawnDate { get => fields.WithdrawnDate[this]; set => fields.WithdrawnDate[this] = value; }

    [DisplayText("الحالة"), MinSelectLevel(SelectLevel.List)]
    [Expression($"""(CASE WHEN T0."AcceptedDate" IS NOT NULL THEN '{Accepted}' WHEN T0."WithdrawnDate" IS NOT NULL THEN '{Withdrawn}' WHEN T0."ExpiresDate" <= now() THEN '{Expired}' ELSE '{Pending}' END)""")]
    public string? State { get => fields.State[this]; set => fields.State[this] = value; }

    /// <summary>The names of the roles, each on a line of its own.</summary>
    [DisplayText("الأدوار"), MinSelectLevel(SelectLevel.List)]
    [Expression("""(SELECT string_agg(r."RoleName", chr(10) ORDER BY r."RoleName") FROM "InvitationRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" WHERE l."InvitationId" = T0."InvitationId")""")]
    public string? RoleNames { get => fields.RoleNames[this]; set => fields.RoleNames[this] = value; }

    /// <summary>Who sent it last.</summary>
    [DisplayText("دعاه"), MinSelectLevel(SelectLevel.List)]
    [Expression("""(SELECT u."DisplayName" FROM "Users" u WHERE u."UserId" = coalesce(T0."UpdateUserId", T0."InsertUserId"))""")]
    public string? InvitedBy { get => fields.InvitedBy[this]; set => fields.InvitedBy[this] = value; }

    /// <summary>A state of <see cref="MailOutbox"/>: whether the latest letter left.</summary>
    [DisplayText("رسالة البريد"), MinSelectLevel(SelectLevel.List)]
    [Expression($"({Letter})")]
    public string? LetterState { get => fields.LetterState[this]; set => fields.LetterState[this] = value; }

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field InvitationId = null!;
        public StringField Email = null!;
        public StringField DisplayName = null!;
        public StringField Language = null!;
        public DateTimeField ExpiresDate = null!;
        public DateTimeField AcceptedDate = null!;
        public Int32Field AcceptedUserId = null!;
        public DateTimeField WithdrawnDate = null!;
        public StringField State = null!;
        public StringField RoleNames = null!;
        public StringField InvitedBy = null!;
        public StringField LetterState = null!;
    }
}
