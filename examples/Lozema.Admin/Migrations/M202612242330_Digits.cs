using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Which digits a person reads in Arabic. Only for showing: what is stored, counted and exported stays the same number.</summary>
[Migration(202612242330, "Digits")]
public sealed class M202612242330_Digits : Migration
{
    public override void Up()
    {
        Alter.Table("Preferences").AddColumn("Digits").AsString(4).Nullable();
        Execute.Sql("""ALTER TABLE "Preferences" ADD CONSTRAINT "CK_Preferences_Digits" CHECK ("Digits" IN ('latn', 'arab'))""");
    }

    public override void Down() => Delete.Column("Digits").FromTable("Preferences");
}
