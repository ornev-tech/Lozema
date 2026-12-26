using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Whether an administrator agreed to send the usage report. It starts without consent, and without a number of the installation.</summary>
[Migration(202612240540, "Usage report")]
public sealed class M202612240540_UsageReport : Migration
{
    public override void Up()
    {
        Create.Table("UsageReport")
            .WithColumn("UsageReportId").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("IsOn").AsBoolean().NotNullable()
            .WithColumn("WithModules").AsBoolean().NotNullable()
            .WithColumn("Country").AsString(2).Nullable()
            .WithColumn("AgreedAddress").AsString(500).Nullable()
            .WithColumn("AgreedKind").AsString(50).Nullable()
            .WithColumn("Installation").AsGuid().Nullable()
            .WithColumn("SentDate").AsDateTimeOffset().Nullable()
            .WithColumn("Problem").AsString(500).Nullable();
        Execute.Sql("""
            ALTER TABLE "UsageReport" ADD CONSTRAINT "CK_UsageReport_One" CHECK ("UsageReportId" = 1);
            ALTER TABLE "UsageReport" ADD CONSTRAINT "CK_UsageReport_Consent" CHECK (
                ("IsOn" AND "Installation" IS NOT NULL AND "AgreedAddress" IS NOT NULL AND "AgreedKind" IS NOT NULL) OR (NOT "IsOn" AND "Installation" IS NULL));
            INSERT INTO "UsageReport" ("UsageReportId", "IsOn", "WithModules") VALUES (1, false, false);
            """);
    }

    public override void Down() => Delete.Table("UsageReport");
}
