using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// LZ-GRD-12. Named filters, groups and order of a list: for one person, or shared with everyone who may open the list. And the view
/// that a list opens with, for each person.
/// </summary>
[Migration(202612232300, "SavedViews")]
public sealed class M202612232300_SavedViews : Migration
{
    public override void Up()
    {
        Create.Table("SavedViews")
            .WithColumn("SavedViewId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("List").AsString(30).NotNullable()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_SavedViews_Users", "Users", "UserId")
            .WithColumn("Name").AsString(80, $"\"{ArabicSearch.Collation}\"").NotNullable()
            .WithColumn("Shared").AsBoolean().NotNullable()
            .WithColumn("Content").AsString(2000).NotNullable();
        Execute.Sql("""
            CREATE UNIQUE INDEX "UQ_SavedViews_Own" ON "SavedViews" ("UserId", "List", lower("Name")) WHERE NOT "Shared";
            CREATE UNIQUE INDEX "UQ_SavedViews_Shared" ON "SavedViews" ("List", lower("Name")) WHERE "Shared";
            """);

        Create.Table("FirstViews")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey("PK_FirstViews").ForeignKey("FK_FirstViews_Users", "Users", "UserId")
            .WithColumn("List").AsString(30).NotNullable().PrimaryKey("PK_FirstViews")
            .WithColumn("SavedViewId").AsInt32().NotNullable().ForeignKey("FK_FirstViews_SavedViews", "SavedViews", "SavedViewId").OnDelete(System.Data.Rule.Cascade)
                .Indexed("IX_FirstViews_SavedViewId");
    }

    public override void Down()
    {
        Delete.Table("FirstViews");
        Delete.Table("SavedViews");
    }
}
