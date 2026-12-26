using Serenity.Extensions.Entities;

namespace Lozema.Admin.Administration;

[ConnectionKey("Default"), Module("Administration"), TableName("Users")]
[DisplayText("المستخدمون"), InstanceName("مستخدم")]
[DataAuditLog, ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
public sealed class UserRow : LoggingRow<UserRow.RowFields>, IIdRow, INameRow, INormalizedUsernameRow, INormalizedEmailRow, IIsActiveRow,
    IDisplayNameRow, IEmailRow, IPasswordRow
{
    /// <summary>Accounts whose password is kept by this application.</summary>
    public const string OwnSource = "site";

    /// <summary>Recorded as the author of what no person did, such as the first administrator.</summary>
    public const int SystemUserId = 0;

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? UserId { get => fields.UserId[this]; set => fields.UserId[this] = value; }

    [DisplayText("اسم المستخدم"), Size(100), NotNull, QuickSearch, NameProperty]
    public string? Username { get => fields.Username[this]; set => fields.Username[this] = value; }

    [DisplayText("اسم المستخدم للمقارنة"), Size(100), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Never)]
    public string? NormalizedUsername { get => fields.NormalizedUsername[this]; set => fields.NormalizedUsername[this] = value; }

    [DisplayText("الاسم"), Size(100), NotNull, QuickSearch]
    public string? DisplayName { get => fields.DisplayName[this]; set => fields.DisplayName[this] = value; }

    [DisplayText("البريد الإلكتروني"), Size(100), QuickSearch]
    public string? Email { get => fields.Email[this]; set => fields.Email[this] = value; }

    [DisplayText("البريد الإلكتروني للمقارنة"), Size(100), Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Never)]
    public string? NormalizedEmail { get => fields.NormalizedEmail[this]; set => fields.NormalizedEmail[this] = value; }

    [DisplayText("مصدر الحساب"), Size(4), NotNull, Insertable(false), Updatable(false)]
    public string? Source { get => fields.Source[this]; set => fields.Source[this] = value; }

    [DisplayText("بصمة كلمة المرور"), Size(86), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Never)]
    public string? PasswordHash { get => fields.PasswordHash[this]; set => fields.PasswordHash[this] = value; }

    [DisplayText("ملح كلمة المرور"), Size(10), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Never)]
    public string? PasswordSalt { get => fields.PasswordSalt[this]; set => fields.PasswordSalt[this] = value; }

    [DisplayText("نشط"), NotNull, Insertable(false)]
    public short? IsActive { get => fields.IsActive[this]; set => fields.IsActive[this] = value; }

    /// <summary>A new password on its way in. It is never stored or sent out; only its hash is kept.</summary>
    [DisplayText("كلمة المرور"), Size(256), NotMapped, MinSelectLevel(SelectLevel.Never), Audited(KeepValues = false)]
    public string? Password { get => fields.Password[this]; set => fields.Password[this] = value; }

    /// <summary>An administrator set the password, so the person chooses another one at the next sign-in.</summary>
    [DisplayText("يجب تغيير كلمة المرور"), NotNull, Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Details), Audited(false)]
    public bool? MustChangePassword { get => fields.MustChangePassword[this]; set => fields.MustChangePassword[this] = value; }

    /// <summary>The language the person chose, "ar" or "en". Empty until the first choice.</summary>
    [DisplayText("اللغة"), Size(5), Insertable(false), Updatable(false)]
    public string? Language { get => fields.Language[this]; set => fields.Language[this] = value; }

    /// <summary>The names of the roles, each on a line of its own.</summary>
    [DisplayText("الأدوار"), MinSelectLevel(SelectLevel.List)]
    [Expression("""(SELECT string_agg(r."RoleName", chr(10) ORDER BY r."RoleName") FROM "UserRoles" l JOIN "Roles" r ON r."RoleId" = l."RoleId" WHERE l."UserId" = T0."UserId")""")]
    public string? RoleNames { get => fields.RoleNames[this]; set => fields.RoleNames[this] = value; }

    [DisplayText("الدخول بخطوتين"), MinSelectLevel(SelectLevel.List)]
    [Expression("""(EXISTS (SELECT 1 FROM "SecondFactors" s WHERE s."UserId" = T0."UserId" AND s."ConfirmedDate" IS NOT NULL))""")]
    public bool? HasSecondFactor { get => fields.HasSecondFactor[this]; set => fields.HasSecondFactor[this] = value; }

    /// <summary>Empty when it is longer ago than sessions are kept.</summary>
    [DisplayText("آخر دخول"), MinSelectLevel(SelectLevel.List), DateTimeKind(DateTimeKind.Utc)]
    [Expression("""(SELECT max(s."CreatedDate") FROM "Sessions" s WHERE s."UserId" = T0."UserId")""")]
    public DateTime? LastSignIn { get => fields.LastSignIn[this]; set => fields.LastSignIn[this] = value; }

    StringField INormalizedUsernameRow.NormalizedUsernameField => fields.NormalizedUsername;
    StringField INormalizedEmailRow.NormalizedEmailField => fields.NormalizedEmail;
    StringField IDisplayNameRow.DisplayNameField => fields.DisplayName;
    StringField IEmailRow.EmailField => fields.Email;
    Int16Field IIsActiveRow.IsActiveField => fields.IsActive;
    StringField IPasswordRow.PasswordHashField => fields.PasswordHash;
    StringField IPasswordRow.PasswordSaltField => fields.PasswordSalt;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field UserId = null!;
        public StringField Username = null!;
        public StringField NormalizedUsername = null!;
        public StringField DisplayName = null!;
        public StringField Email = null!;
        public StringField NormalizedEmail = null!;
        public StringField Source = null!;
        public StringField PasswordHash = null!;
        public StringField PasswordSalt = null!;
        public Int16Field IsActive = null!;
        public StringField Password = null!;
        public BooleanField MustChangePassword = null!;
        public StringField Language = null!;
        public StringField RoleNames = null!;
        public BooleanField HasSecondFactor = null!;
        public DateTimeField LastSignIn = null!;
    }
}
