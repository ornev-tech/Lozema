using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Where answers to the letters of the application go.</summary>
[Migration(202612240330, "CompanyContact")]
public sealed class M202612240330_CompanyContact : Migration
{
    public override void Up() => Alter.Table("Companies").AddColumn("ContactEmail").AsString(100).Nullable();

    public override void Down() => Delete.Column("ContactEmail").FromTable("Companies");
}
