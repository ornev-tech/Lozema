using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>LZ-ADM-14. How each person arranged the dashboard. Without a row it is the standard one.</summary>
[Migration(202612240410, "DashboardBoards")]
public sealed class M202612240410_DashboardBoards : Migration
{
    public override void Up() =>
        Create.Table("DashboardBoards")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey().ForeignKey("FK_DashboardBoards_Users", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("Parts").AsString(1000).NotNullable();

    public override void Down() => Delete.Table("DashboardBoards");
}
