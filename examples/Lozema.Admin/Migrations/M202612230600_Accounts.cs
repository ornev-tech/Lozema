using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>People, roles and rights, and the role that has every right.</summary>
[Migration(202612230600, "Accounts")]
public sealed class M202612230600_Accounts : Migration
{
    public override void Up()
    {
        Create.Table("Users")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Username").AsString(100).NotNullable()
            .WithColumn("NormalizedUsername").AsString(100).NotNullable().Unique("UQ_Users_NormalizedUsername")
            .WithColumn("DisplayName").AsString(100).NotNullable()
            .WithColumn("Email").AsString(100).Nullable()
            .WithColumn("NormalizedEmail").AsString(100).Nullable().Unique("UQ_Users_NormalizedEmail")
            .WithColumn("Source").AsString(4).NotNullable()
            .WithColumn("PasswordHash").AsString(86).NotNullable()
            .WithColumn("PasswordSalt").AsString(10).NotNullable()
            .WithColumn("IsActive").AsInt16().NotNullable()
            .WithAuthorAndTime();
        Execute.Sql("""ALTER TABLE "Users" ADD CONSTRAINT "CK_Users_IsActive" CHECK ("IsActive" IN (-1, 0, 1))""");

        Create.Table("Roles")
            .WithColumn("RoleId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("RoleKey").AsString(50).NotNullable().Unique("UQ_Roles_RoleKey")
            .WithColumn("RoleName").AsString(100).NotNullable().Unique("UQ_Roles_RoleName")
            .WithAuthorAndTime();

        Create.Table("UserRoles")
            .WithColumn("UserRoleId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_UserRoles_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("RoleId").AsInt32().NotNullable().ForeignKey("FK_UserRoles_RoleId", "Roles", "RoleId").Indexed("IX_UserRoles_RoleId");
        Create.UniqueConstraint("UQ_UserRoles_UserId_RoleId").OnTable("UserRoles").Columns("UserId", "RoleId");

        Create.Table("RolePermissions")
            .WithColumn("RolePermissionId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("RoleId").AsInt32().NotNullable().ForeignKey("FK_RolePermissions_RoleId", "Roles", "RoleId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("PermissionKey").AsString(100).NotNullable();
        Create.UniqueConstraint("UQ_RolePermissions_RoleId_PermissionKey").OnTable("RolePermissions").Columns("RoleId", "PermissionKey");

        Create.Table("UserPermissions")
            .WithColumn("UserPermissionId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_UserPermissions_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("PermissionKey").AsString(100).NotNullable()
            .WithColumn("Granted").AsBoolean().NotNullable();
        Create.UniqueConstraint("UQ_UserPermissions_UserId_PermissionKey").OnTable("UserPermissions").Columns("UserId", "PermissionKey");

        Insert.IntoTable("Roles").Row(new { RoleKey = "administrator", RoleName = "مدير النظام", InsertDate = SystemMethods.CurrentDateTimeOffset, InsertUserId = 0 });
    }

    public override void Down()
    {
        Delete.Table("UserPermissions");
        Delete.Table("RolePermissions");
        Delete.Table("UserRoles");
        Delete.Table("Roles");
        Delete.Table("Users");
    }
}
