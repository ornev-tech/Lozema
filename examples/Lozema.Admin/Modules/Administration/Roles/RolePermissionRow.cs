namespace Lozema.Admin.Administration;

[ConnectionKey("Default"), Module("Administration"), TableName("RolePermissions")]
[DisplayText("صلاحيات الدور"), InstanceName("صلاحية دور")]
[ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
public sealed class RolePermissionRow : Row<RolePermissionRow.RowFields>, IIdRow, IRolePermissionRow
{
    private const string Role = "jRole";

    [DisplayText("الرقم"), Identity, IdProperty]
    public long? RolePermissionId { get => fields.RolePermissionId[this]; set => fields.RolePermissionId[this] = value; }

    [DisplayText("الدور"), NotNull, ForeignKey(typeof(RoleRow)), LeftJoin(Role)]
    public int? RoleId { get => fields.RoleId[this]; set => fields.RoleId[this] = value; }

    [DisplayText("الصلاحية"), Size(100), NotNull]
    public string? PermissionKey { get => fields.PermissionKey[this]; set => fields.PermissionKey[this] = value; }

    [DisplayText("مفتاح الدور"), Expression($"{Role}.[RoleKey]")]
    public string? RoleKey { get => fields.RoleKey[this]; set => fields.RoleKey[this] = value; }

    StringField IRolePermissionRow.RoleKeyOrNameField => fields.RoleKey;
    StringField IRolePermissionRow.PermissionKeyField => fields.PermissionKey;

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field RolePermissionId = null!;
        public Int32Field RoleId = null!;
        public StringField PermissionKey = null!;
        public StringField RoleKey = null!;
    }
}
