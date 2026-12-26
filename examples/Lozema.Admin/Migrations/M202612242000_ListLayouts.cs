using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>LZ-GRD-10, 11 and 22. How each person arranged a list: its columns, their order and width, the pinned ones, and table or cards.</summary>
[Migration(202612242000, "ListLayouts")]
public sealed class M202612242000_ListLayouts : Migration
{
    public override void Up() => Create.Table("ListLayouts")
        .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey("PK_ListLayouts").ForeignKey("FK_ListLayouts_Users", "Users", "UserId")
        .WithColumn("List").AsString(30).NotNullable().PrimaryKey("PK_ListLayouts")
        .WithColumn("Content").AsString(4000).NotNullable();

    public override void Down() => Delete.Table("ListLayouts");
}
