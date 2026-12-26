namespace Lozema.Admin.Audit;

[NestedPermissionKeys, DisplayText("سجل التدقيق")]
public static class AuditPermissions
{
    [DescriptionText("عرض سجل التدقيق")]
    public const string Read = "Audit:Read";
    [DescriptionText("مدة حفظ سجل التدقيق وتعليق حذفه")]
    public const string Retention = "Audit:Retention";
}

/// <summary>An entry of the audit log. There is no service that changes one, and the database refuses it too.</summary>
[ConnectionKey("Default"), Module("Audit"), TableName("AuditEntries")]
[DisplayText("سجل التدقيق"), InstanceName("سجل تدقيق")]
[ReadPermission(AuditPermissions.Read), ModifyPermission("?"), DataAuditLog(false)]
public sealed class AuditEntryRow : Row<AuditEntryRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("الرقم"), Identity, IdProperty, SortOrder(1, true)]
    public long? AuditEntryId { get => fields.AuditEntryId[this]; set => fields.AuditEntryId[this] = value; }

    [DisplayText("الوقت"), NotNull, DateTimeKind(DateTimeKind.Utc)]
    public DateTime? Time { get => fields.Time[this]; set => fields.Time[this] = value; }

    /// <summary>Empty when a command on the server did it and no signed-in person.</summary>
    [DisplayText("رقم المستخدم")]
    public int? UserId { get => fields.UserId[this]; set => fields.UserId[this] = value; }

    [DisplayText("المستخدم"), Size(100), QuickSearch]
    public string? Username { get => fields.Username[this]; set => fields.Username[this] = value; }

    [DisplayText("الإجراء"), Size(30), NotNull]
    public string? Action { get => fields.Action[this]; set => fields.Action[this] = value; }

    [DisplayText("نوع السجل"), Size(100), NotNull]
    public string? RecordType { get => fields.RecordType[this]; set => fields.RecordType[this] = value; }

    [DisplayText("رقم السجل"), Size(50), NotNull]
    public string? RecordId { get => fields.RecordId[this]; set => fields.RecordId[this] = value; }

    [DisplayText("اسم السجل"), Size(200), QuickSearch, NameProperty]
    public string? RecordName { get => fields.RecordName[this]; set => fields.RecordName[this] = value; }

    [DisplayText("عنوان الشبكة"), Size(64), Column("IPAddress")]
    public string? IPAddress { get => fields.IPAddress[this]; set => fields.IPAddress[this] = value; }

    [DisplayText("رقم الطلب"), Size(100)]
    public string? RequestId { get => fields.RequestId[this]; set => fields.RequestId[this] = value; }

    [DisplayText("التغييرات"), NotNull]
    public List<FieldChange>? Changes { get => fields.Changes[this]; set => fields.Changes[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field AuditEntryId = null!;
        public DateTimeField Time = null!;
        public Int32Field UserId = null!;
        public StringField Username = null!;
        public StringField Action = null!;
        public StringField RecordType = null!;
        public StringField RecordId = null!;
        public StringField RecordName = null!;
        public StringField IPAddress = null!;
        public StringField RequestId = null!;
        public JsonField<List<FieldChange>> Changes = null!;
    }
}
