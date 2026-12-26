using System.Data;
using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The pictures of a product, which the approved product page has today. They are in the database and not in a folder, so a backup
/// has both or neither, and nothing serves them without asking for the right.
/// </summary>
[Migration(202612232100, "ProductPictures")]
public sealed class M202612232100_ProductPictures : Migration
{
    public override void Up()
    {
        Create.Table("ProductPictures")
            .WithColumn("PictureId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("ProductId").AsInt32().NotNullable().ForeignKey("FK_ProductPictures_Products", "Products", "ProductId").OnDelete(Rule.Cascade)
                .Indexed("IX_ProductPictures_ProductId")
            // The first is the main picture.
            .WithColumn("Position").AsInt32().NotNullable()
            .WithColumn("Name").AsString(200).NotNullable()
            .WithColumn("ContentType").AsString(20).NotNullable()
            .WithColumn("Width").AsInt32().NotNullable()
            .WithColumn("Height").AsInt32().NotNullable()
            .WithColumn("Content").AsBinary(int.MaxValue).NotNullable()
            .WithColumn("InsertDate").AsDateTimeOffset().NotNullable()
            .WithColumn("InsertUserId").AsInt32().NotNullable();
        Execute.Sql("""
            ALTER TABLE "ProductPictures" ADD CONSTRAINT "CK_ProductPictures_ContentType" CHECK ("ContentType" IN ('image/png', 'image/jpeg', 'image/webp'));
            ALTER TABLE "ProductPictures" ALTER COLUMN "Content" SET STORAGE EXTERNAL;
            """);
    }

    public override void Down() => Delete.Table("ProductPictures");
}
