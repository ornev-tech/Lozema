using Lozema.Admin.Administration;

namespace Lozema.Admin.Audit;

/// <summary>How long a company keeps its audit log. Entries do not say which company they belong to, so far there is one.</summary>
[ConnectionKey("Default"), Module("Audit"), TableName("AuditRetention")]
[DisplayText("مدة حفظ سجل التدقيق"), InstanceName("مدة حفظ سجل التدقيق")]
[DataAuditLog, ReadPermission(AuditPermissions.Retention), ModifyPermission(AuditPermissions.Retention)]
public sealed class AuditRetentionRow : Row<AuditRetentionRow.RowFields>, IIdRow
{
    [DisplayText("المنشأة"), PrimaryKey, IdProperty, NotNull]
    public int? CompanyId { get => fields.CompanyId[this]; set => fields.CompanyId[this] = value; }

    [DisplayText("مدة الحفظ بالسنوات"), NotNull]
    public int? Years { get => fields.Years[this]; set => fields.Years[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field CompanyId = null!;
        public Int32Field Years = null!;
    }
}

/// <summary>Keeps entries after the end of their period, until it is released. What is empty does not narrow it.</summary>
[ConnectionKey("Default"), Module("Audit"), TableName("AuditHolds")]
[DisplayText("تعليقات الحذف"), InstanceName("تعليق حذف")]
[DataAuditLog, ReadPermission(AuditPermissions.Retention), ModifyPermission(AuditPermissions.Retention)]
public sealed class AuditHoldRow : Row<AuditHoldRow.RowFields>, IIdRow, INameRow
{
    private const string Person = "jUser";

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? AuditHoldId { get => fields.AuditHoldId[this]; set => fields.AuditHoldId[this] = value; }

    [DisplayText("السبب"), Size(500), NotNull, NameProperty]
    public string? Reason { get => fields.Reason[this]; set => fields.Reason[this] = value; }

    [DisplayText("نوع السجل"), Size(100)]
    public string? RecordType { get => fields.RecordType[this]; set => fields.RecordType[this] = value; }

    [DisplayText("رقم السجل"), Size(50)]
    public string? RecordId { get => fields.RecordId[this]; set => fields.RecordId[this] = value; }

    [DisplayText("تغييرات المستخدم"), ForeignKey(typeof(UserRow)), LeftJoin(Person), TextualField(nameof(Username))]
    public int? UserId { get => fields.UserId[this]; set => fields.UserId[this] = value; }

    [DisplayText("تغييرات المستخدم"), Expression($"{Person}.[Username]")]
    public string? Username { get => fields.Username[this]; set => fields.Username[this] = value; }

    [DisplayText("من وقت"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? FromTime { get => fields.FromTime[this]; set => fields.FromTime[this] = value; }

    /// <summary>The first moment that it does not cover any more.</summary>
    [DisplayText("حتى وقت"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? ToTime { get => fields.ToTime[this]; set => fields.ToTime[this] = value; }

    [DisplayText("وقت الرفع"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? ReleasedDate { get => fields.ReleasedDate[this]; set => fields.ReleasedDate[this] = value; }

    [DisplayText("سبب الرفع"), Size(500)]
    public string? ReleaseReason { get => fields.ReleaseReason[this]; set => fields.ReleaseReason[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field AuditHoldId = null!;
        public StringField Reason = null!;
        public StringField RecordType = null!;
        public StringField RecordId = null!;
        public Int32Field UserId = null!;
        public StringField Username = null!;
        public DateTimeField FromTime = null!;
        public DateTimeField ToTime = null!;
        public DateTimeField ReleasedDate = null!;
        public StringField ReleaseReason = null!;
    }
}
