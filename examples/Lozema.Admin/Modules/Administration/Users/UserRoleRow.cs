namespace Lozema.Admin.Administration;

[ConnectionKey("Default"), Module("Administration"), TableName("UserRoles")]
[DisplayText("أدوار المستخدم"), InstanceName("دور مستخدم")]
[ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
[TwoLevelCached(typeof(UserPermissionRow))]
public sealed class UserRoleRow : Row<UserRoleRow.RowFields>, IIdRow, IUserRoleRow
{
    private const string Role = "jRole";

    [DisplayText("الرقم"), Identity, IdProperty]
    public long? UserRoleId { get => fields.UserRoleId[this]; set => fields.UserRoleId[this] = value; }

    [DisplayText("المستخدم"), NotNull, ForeignKey(typeof(UserRow))]
    public int? UserId { get => fields.UserId[this]; set => fields.UserId[this] = value; }

    [DisplayText("الدور"), NotNull, ForeignKey(typeof(RoleRow)), LeftJoin(Role)]
    public int? RoleId { get => fields.RoleId[this]; set => fields.RoleId[this] = value; }

    [DisplayText("مفتاح الدور"), Expression($"{Role}.[RoleKey]")]
    public string? RoleKey { get => fields.RoleKey[this]; set => fields.RoleKey[this] = value; }

    [DisplayText("اسم الدور"), Expression($"{Role}.[RoleName]")]
    public string? RoleName { get => fields.RoleName[this]; set => fields.RoleName[this] = value; }

    Field IUserRoleRow.UserIdField => fields.UserId;
    StringField IUserRoleRow.RoleKeyOrNameField => fields.RoleKey;

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field UserRoleId = null!;
        public Int32Field UserId = null!;
        public Int32Field RoleId = null!;
        public StringField RoleKey = null!;
        public StringField RoleName = null!;
    }
}
