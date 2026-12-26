using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>The language a person chose, kept with the account.</summary>
[Migration(202612230700, "UserLanguage")]
public sealed class M202612230700_UserLanguage : Migration
{
    public override void Up()
    {
        Alter.Table("Users").AddColumn("Language").AsString(5).Nullable();
        Execute.Sql("""ALTER TABLE "Users" ADD CONSTRAINT "CK_Users_Language" CHECK ("Language" IN ('ar', 'en'))""");
    }

    public override void Down() => Delete.Column("Language").FromTable("Users");
}
