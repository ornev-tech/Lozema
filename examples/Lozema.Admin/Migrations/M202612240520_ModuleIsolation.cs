using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Modules in processes of their own: what somebody agreed to, what they did, and their database users. Each of these users belongs to one module and
/// one company, and sees of the tables here only the rows of its module, through the views in lozema_own.
/// </summary>
[Migration(202612240520, "Module isolation")]
public sealed class M202612240520_ModuleIsolation : Migration
{
    private const int Id = 40;

    public override void Up()
    {
        Alter.Table("Modules")
            .AddColumn("IsIsolated").AsBoolean().NotNullable().WithDefaultValue(false)
            .AddColumn("Approval").AsCustom("text").Nullable()
            // Why somebody, or the server, stopped it at once.
            .AddColumn("Stopped").AsCustom("text").Nullable();
        // The names of users are the same for the whole server of PostgreSQL, so they hold a key of this database. Their passwords come from the secret.
        Create.Table("ModuleHosts")
            .WithColumn("ModuleHostId").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("Key").AsString(32).NotNullable()
            .WithColumn("Secret").AsCustom("bytea").NotNullable();
        // Without a key to Modules, because the tables of a removed module can stay, and with them their owner.
        Create.Table("ModuleRoles")
            .WithColumn("Role").AsString(63).NotNullable().PrimaryKey()
            .WithColumn("ModuleId").AsString(Id).NotNullable()
            .WithColumn("CompanyId").AsInt32().Nullable();
        Create.Table("ModuleActivity")
            .WithColumn("ModuleId").AsString(Id).NotNullable().PrimaryKey()
            // 0 for what belongs to no company.
            .WithColumn("CompanyId").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("Hour").AsDateTimeOffset().NotNullable().PrimaryKey()
            .WithColumn("Kind").AsString(20).NotNullable().PrimaryKey()
            .WithColumn("Detail").AsString(200).NotNullable().PrimaryKey()
            .WithColumn("Count").AsInt64().NotNullable()
            .WithColumn("Milliseconds").AsInt64().NotNullable();
        Execute.Sql("""
            CREATE SCHEMA lozema_own;
            CREATE VIEW lozema_own."Modules" WITH (security_barrier) AS SELECT "ModuleId", "Version", "UpdatedDate", "UpdatedUserId" FROM public."Modules"
                WHERE "ModuleId" = (SELECT "ModuleId" FROM public."ModuleRoles" WHERE "Role" = session_user) WITH CHECK OPTION;
            CREATE VIEW lozema_own."ModuleMigrations" WITH (security_barrier) AS SELECT "ModuleId", "Number", "Name", "Checksum", "AppliedDate" FROM public."ModuleMigrations"
                WHERE "ModuleId" = (SELECT "ModuleId" FROM public."ModuleRoles" WHERE "Role" = session_user) WITH CHECK OPTION;
            CREATE VIEW lozema_own."ModuleSettings" WITH (security_barrier) AS SELECT "ModuleId", "CompanyId", "Key", "Value" FROM public."ModuleSettings"
                WHERE "ModuleId" = (SELECT "ModuleId" FROM public."ModuleRoles" WHERE "Role" = session_user) WITH CHECK OPTION;
            CREATE VIEW lozema_own."Updates" WITH (security_barrier) AS SELECT "UpdateId", "Target", "HasCopy" FROM public."Updates"
                WHERE "Target" = (SELECT "ModuleId" FROM public."ModuleRoles" WHERE "Role" = session_user) WITH CHECK OPTION;
            """);
    }

    public override void Down()
    {
        // The users themselves stay, because they own the tables of modules. They can do nothing without this schema.
        Execute.Sql("DROP SCHEMA lozema_own CASCADE");
        foreach (var table in new[] { "ModuleActivity", "ModuleRoles", "ModuleHosts" })
            Delete.Table(table);
        foreach (var column in new[] { "IsIsolated", "Approval", "Stopped" })
            Delete.Column(column).FromTable("Modules");
    }
}
