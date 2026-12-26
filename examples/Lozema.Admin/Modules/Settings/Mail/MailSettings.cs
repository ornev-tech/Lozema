using System.Data;
using System.Security.Cryptography;
using Lozema.Admin.Audit;
using Microsoft.AspNetCore.DataProtection;

namespace Lozema.Admin.Settings;

/// <summary>How the connection to the mail server is protected. A rule of the table holds the same list.</summary>
public static class MailSecurity
{
    public const string StartTls = "starttls";
    public const string Tls = "tls";
    /// <summary>Only for a server on the same machine or network that asks for no password.</summary>
    public const string None = "none";

    public static IReadOnlyList<string> All { get; } = [StartTls, Tls, None];
}

/// <summary>The one row with the mail server. The password is encrypted, and no service or page sends it out.</summary>
[ConnectionKey("Default"), Module("Settings"), TableName("MailSettings")]
[DisplayText("خادم البريد"), InstanceName("خادم البريد")]
[DataAuditLog, ReadPermission(SettingsPermissions.System), ModifyPermission(SettingsPermissions.System)]
public sealed class MailSettingsRow : Row<MailSettingsRow.RowFields>, IIdRow
{
    public const int OnlyId = 1;
    /// <summary>What the migration writes, and what the page names as the default.</summary>
    public const int DefaultPort = 587;

    [DisplayText("الرقم"), PrimaryKey, IdProperty, NotNull]
    public int? MailSettingsId { get => fields.MailSettingsId[this]; set => fields.MailSettingsId[this] = value; }

    [DisplayText("إرسال البريد"), NotNull]
    public bool? IsOn { get => fields.IsOn[this]; set => fields.IsOn[this] = value; }

    [DisplayText("عنوان الخادم"), Size(200)]
    public string? Host { get => fields.Host[this]; set => fields.Host[this] = value; }

    [DisplayText("المنفذ"), NotNull]
    public int? Port { get => fields.Port[this]; set => fields.Port[this] = value; }

    [DisplayText("حماية الاتصال"), Size(10), NotNull]
    public string? Security { get => fields.Security[this]; set => fields.Security[this] = value; }

    [DisplayText("اسم المستخدم لدى الخادم"), Size(200)]
    public string? Username { get => fields.Username[this]; set => fields.Username[this] = value; }

    [DisplayText("كلمة مرور الخادم المشفرة"), Size(2000), Insertable(false), Updatable(false), MinSelectLevel(SelectLevel.Never)]
    public string? ProtectedPassword { get => fields.ProtectedPassword[this]; set => fields.ProtectedPassword[this] = value; }

    /// <summary>Names the change in the audit log. It never holds a value.</summary>
    [DisplayText("كلمة مرور الخادم"), Size(256), NotMapped, MinSelectLevel(SelectLevel.Never), Audited(KeepValues = false)]
    public string? Password { get => fields.Password[this]; set => fields.Password[this] = value; }

    [DisplayText("بريد المرسل"), Size(100)]
    public string? FromAddress { get => fields.FromAddress[this]; set => fields.FromAddress[this] = value; }

    [DisplayText("اسم المرسل"), Size(100)]
    public string? FromName { get => fields.FromName[this]; set => fields.FromName[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field MailSettingsId = null!;
        public BooleanField IsOn = null!;
        public StringField Host = null!;
        public Int32Field Port = null!;
        public StringField Security = null!;
        public StringField Username = null!;
        public StringField ProtectedPassword = null!;
        public StringField Password = null!;
        public StringField FromAddress = null!;
        public StringField FromName = null!;
    }
}

/// <summary>What the page of the mail server sends. An empty password keeps the saved one.</summary>
public sealed class MailServerForm
{
    public bool IsOn { get; set; }
    public string? Host { get; set; }
    public int Port { get; set; }
    public string? Security { get; set; }
    public string? Username { get; set; }
    public string? Password { get; set; }
    public bool ForgetPassword { get; set; }
    public string? FromAddress { get; set; }
    public string? FromName { get; set; }
}

/// <summary>Everything that sending needs, with the password readable. It stays inside the server.</summary>
public sealed record MailServer(string Host, int Port, string Security, string? Username, string? Password, string FromAddress, string? FromName, string? ReplyTo);

public sealed partial class MailSettings(ISqlConnections connections, IDataProtectionProvider protection, AuditLog log, ILogger<MailSettings> diary)
{
    private readonly IDataProtector protector = protection.CreateProtector("Lozema.Admin.MailServer.v1");

    public MailSettingsRow Read()
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        return connection.ById<MailSettingsRow>(MailSettingsRow.OnlyId);
    }

    public bool IsOn => Read().IsOn == true;

    public bool HasPassword
    {
        get
        {
            using var connection = connections.NewFor<MailSettingsRow>();
            return StoredPassword(connection) is not null;
        }
    }

    /// <summary>The server to send with. Null while sending is off.</summary>
    public MailServer? Server()
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        var row = connection.ById<MailSettingsRow>(MailSettingsRow.OnlyId);
        if (row.IsOn != true)
            return null;
        string? password = null;
        try
        {
            password = StoredPassword(connection) is string stored ? protector.Unprotect(stored) : null;
        }
        catch (CryptographicException error)
        {
            LogUnreadable(error);
        }
        return new(row.Host!, row.Port!.Value, row.Security!, row.Username, password, row.FromAddress!, row.FromName,
            connection.Query<string?>("""SELECT "ContactEmail" FROM "Companies" WHERE "CompanyId" = @id""", new { id = CompanyRow.FirstId }).FirstOrDefault());
    }

    /// <summary>
    /// The caller has checked the values. A saved password goes only to the server it was typed for: with another server, port, protection
    /// or name it is forgotten, or somebody could point it at a server of their own and read it there.
    /// </summary>
    public void Save(MailServerForm form)
    {
        ArgumentNullException.ThrowIfNull(form);
        using var connection = connections.NewFor<MailSettingsRow>();
        using var work = new UnitOfWork(connection);
        var before = (MailSettingsRow)AuditLog.Read(connection, new MailSettingsRow(), MailSettingsRow.OnlyId)!;
        var row = new MailSettingsRow
        {
            MailSettingsId = MailSettingsRow.OnlyId,
            IsOn = form.IsOn,
            Host = form.Host.TrimToNull(),
            Port = form.Port,
            Security = form.Security,
            Username = form.Username.TrimToNull(),
            FromAddress = form.FromAddress.TrimToNull(),
            FromName = form.FromName.TrimToNull(),
        };
        connection.UpdateById(row);
        var changes = AuditLog.Compare(before, AuditLog.Read(connection, new MailSettingsRow(), MailSettingsRow.OnlyId)).ToList();
        var typed = string.IsNullOrEmpty(form.Password) ? null : form.Password;
        var elsewhere = before.Host != row.Host || before.Port != row.Port || before.Security != row.Security || before.Username != row.Username;
        if (typed is not null || ((form.ForgetPassword || elsewhere) && StoredPassword(connection) is not null))
        {
            connection.Execute("""UPDATE "MailSettings" SET "ProtectedPassword" = @value""", new { value = typed is null ? null : protector.Protect(typed) });
            changes.Add(new() { Field = nameof(MailSettingsRow.Password), Type = FieldChange.Secret });
        }
        log.Write(connection, AuditActions.Update, before, changes);
        work.Commit();
    }

    private static string? StoredPassword(IDbConnection connection) =>
        connection.Query<string?>("""SELECT "ProtectedPassword" FROM "MailSettings" """).Single();

    [LoggerMessage(1, LogLevel.Error, "The password of the mail server cannot be read. Were the keys in DataProtection:FolderPath lost? Type it again on the page of the mail server.")]
    private partial void LogUnreadable(Exception error);
}
