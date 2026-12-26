using Serenity.Extensions.Entities;

namespace Lozema.Admin.Settings;

/// <summary>A company that uses the application. There is one so far, and records do not say which company they belong to.</summary>
[ConnectionKey("Default"), Module("Settings"), TableName("Companies")]
[DisplayText("المنشآت"), InstanceName("منشأة")]
[DataAuditLog, ReadPermission(SettingsPermissions.System), ModifyPermission(SettingsPermissions.System)]
public sealed class CompanyRow : LoggingRow<CompanyRow.RowFields>, IIdRow, INameRow
{
    /// <summary>The company that the migration makes. Settings of a company are read for this one.</summary>
    public const int FirstId = 1;

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? CompanyId { get => fields.CompanyId[this]; set => fields.CompanyId[this] = value; }

    [DisplayText("الاسم العربي"), Size(200), NotNull, NameProperty]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    [DisplayText("الاسم الإنجليزي"), Size(200)]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    /// <summary>Answers to the letters of the application go here. Without it they go to the sender.</summary>
    [DisplayText("بريد التواصل"), Size(100)]
    public string? ContactEmail { get => fields.ContactEmail[this]; set => fields.ContactEmail[this] = value; }

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field CompanyId = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public StringField ContactEmail = null!;
    }
}
