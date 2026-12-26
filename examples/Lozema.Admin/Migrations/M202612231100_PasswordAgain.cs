using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>When a session last gave the password again, and who must choose a password of their own.</summary>
[Migration(202612231100, "PasswordAgain")]
public sealed class M202612231100_PasswordAgain : Migration
{
    public override void Up()
    {
        Alter.Table("Sessions").AddColumn("ConfirmedDate").AsDateTimeOffset().Nullable();
        Alter.Table("Users").AddColumn("MustChangePassword").AsBoolean().NotNullable().WithDefaultValue(false);
    }

    public override void Down()
    {
        Delete.Column("MustChangePassword").FromTable("Users");
        Delete.Column("ConfirmedDate").FromTable("Sessions");
    }
}
