using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// How each person wants to see the application. A column without a value means the default, so a new default reaches everyone who
/// never chose. The theme has no check here, because the list of themes belongs to the application and grows.
/// </summary>
[Migration(202612231600, "Preferences")]
public sealed class M202612231600_Preferences : Migration
{
    public override void Up()
    {
        Create.Table("Preferences")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey().ForeignKey("FK_Preferences_Users", "Users", "UserId")
            .WithColumn("Theme").AsString(30).Nullable()
            .WithColumn("DarkWithDevice").AsBoolean().Nullable()
            .WithColumn("HighContrast").AsBoolean().Nullable()
            .WithColumn("GridDensity").AsString(12).Nullable()
            .WithColumn("RecordLayout").AsString(12).Nullable()
            .WithColumn("MenuCollapsed").AsBoolean().Nullable();
        Execute.Sql("""
            ALTER TABLE "Preferences" ADD CONSTRAINT "CK_Preferences_Choices"
            CHECK ("GridDensity" IN ('compact', 'comfortable') AND "RecordLayout" IN ('tabbed', 'classic'))
            """);
    }

    public override void Down() => Delete.Table("Preferences");
}
