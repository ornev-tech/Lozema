namespace Lozema.Admin.Administration;

/// <summary>A right given to one person, or refused although a role gives it.</summary>
[ConnectionKey("Default"), Module("Administration"), TableName("UserPermissions")]
[DisplayText("صلاحيات المستخدم"), InstanceName("صلاحية مستخدم")]
[ReadPermission(AdministrationPermissions.Security), ModifyPermission(AdministrationPermissions.Security)]
public sealed class UserPermissionRow : Row<UserPermissionRow.RowFields>, IIdRow, IUserPermissionRow
{
    [DisplayText("الرقم"), Identity, IdProperty]
    public long? UserPermissionId { get => fields.UserPermissionId[this]; set => fields.UserPermissionId[this] = value; }

    [DisplayText("المستخدم"), NotNull, ForeignKey(typeof(UserRow))]
    public int? UserId { get => fields.UserId[this]; set => fields.UserId[this] = value; }

    [DisplayText("الصلاحية"), Size(100), NotNull]
    public string? PermissionKey { get => fields.PermissionKey[this]; set => fields.PermissionKey[this] = value; }

    [DisplayText("ممنوحة"), NotNull]
    public bool? Granted { get => fields.Granted[this]; set => fields.Granted[this] = value; }

    Field IUserPermissionRow.UserIdField => fields.UserId;
    StringField IUserPermissionRow.PermissionKeyField => fields.PermissionKey;
    BooleanField IUserPermissionRow.GrantedField => fields.Granted;

    public sealed class RowFields : RowFieldsBase
    {
        public Int64Field UserPermissionId = null!;
        public Int32Field UserId = null!;
        public StringField PermissionKey = null!;
        public BooleanField Granted = null!;
    }
}
