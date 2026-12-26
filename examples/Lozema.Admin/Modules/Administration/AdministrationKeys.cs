namespace Lozema.Admin.Administration;

[NestedPermissionKeys, DisplayText("الإدارة")]
public static class AdministrationPermissions
{
    [DescriptionText("المستخدمون والأدوار والصلاحيات")]
    public const string Security = "Administration:Security";
}

/// <summary>Roles the code depends on. Their names can be changed, their keys cannot.</summary>
public static class RoleKeys
{
    public const string Administrator = "administrator";
}
