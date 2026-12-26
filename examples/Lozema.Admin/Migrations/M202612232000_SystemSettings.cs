using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>What holds for everyone, in one row. The values at first are what the application did before.</summary>
[Migration(202612232000, "SystemSettings")]
public sealed class M202612232000_SystemSettings : Migration
{
    public override void Up()
    {
        Create.Table("SystemSettings")
            .WithColumn("SystemSettingsId").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("SessionMinutes").AsInt32().NotNullable()
            .WithColumn("NeedsSecondStep").AsBoolean().NotNullable();
        Execute.Sql("""
            ALTER TABLE "SystemSettings" ADD CONSTRAINT "CK_SystemSettings_OneRow" CHECK ("SystemSettingsId" = 1);
            ALTER TABLE "SystemSettings" ADD CONSTRAINT "CK_SystemSettings_SessionMinutes" CHECK ("SessionMinutes" IN (15, 30, 60, 120));
            INSERT INTO "SystemSettings" ("SystemSettingsId", "SessionMinutes", "NeedsSecondStep") VALUES (1, 30, false);
            """);
    }

    public override void Down() => Delete.Table("SystemSettings");
}
