using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>A category can stand below another one. Nothing changes for the categories that are there: they are all on the first level.</summary>
[Migration(202612250010, "CategoryTree")]
public sealed class M202612250010_CategoryTree : Migration
{
    public override void Up()
    {
        Alter.Table("Categories")
            .AddColumn("ParentId").AsInt32().Nullable().ForeignKey("FK_Categories_Parent", "Categories", "CategoryId").Indexed("IX_Categories_ParentId")
            .AddColumn("Version").AsInt32().NotNullable().WithDefaultValue(1);
        Execute.Sql("""
            ALTER TABLE "Categories" ADD CONSTRAINT "CK_Categories_Parent" CHECK ("ParentId" <> "CategoryId");
            CREATE TRIGGER "TR_Categories_Version" BEFORE UPDATE ON "Categories" FOR EACH ROW EXECUTE FUNCTION lozema_next_version();
            """);
    }

    public override void Down()
    {
        Execute.Sql("""
            DROP TRIGGER "TR_Categories_Version" ON "Categories";
            ALTER TABLE "Categories" DROP CONSTRAINT "CK_Categories_Parent";
            """);
        Delete.ForeignKey("FK_Categories_Parent").OnTable("Categories");
        Delete.Index("IX_Categories_ParentId").OnTable("Categories");
        Delete.Column("ParentId").Column("Version").FromTable("Categories");
    }
}
