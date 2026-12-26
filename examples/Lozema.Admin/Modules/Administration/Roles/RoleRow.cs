using Serenity.Extensions.Entities;

namespace Lozema.Admin.Administration;

[ConnectionKey("Default"), Module("Administration"), TableName("Roles")]
[DisplayText("الأدوار"), InstanceName("دور")]
[DataAuditLog, ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
public sealed class RoleRow : LoggingRow<RoleRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("الرقم"), Identity, IdProperty]
    public int? RoleId { get => fields.RoleId[this]; set => fields.RoleId[this] = value; }

    /// <summary>Never changes, so rights stay right when a role gets another name.</summary>
    [DisplayText("المفتاح"), Size(50), NotNull, Updatable(false)]
    public string? RoleKey { get => fields.RoleKey[this]; set => fields.RoleKey[this] = value; }

    [DisplayText("اسم الدور"), Size(100), NotNull, QuickSearch, NameProperty]
    public string? RoleName { get => fields.RoleName[this]; set => fields.RoleName[this] = value; }

    [DisplayText("المستخدمون"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COUNT(*) FROM [UserRoles] l WHERE l.[RoleId] = T0.[RoleId])")]
    public int? PeopleCount { get => fields.PeopleCount[this]; set => fields.PeopleCount[this] = value; }

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field RoleId = null!;
        public StringField RoleKey = null!;
        public StringField RoleName = null!;
        public Int32Field PeopleCount = null!;
    }
}
