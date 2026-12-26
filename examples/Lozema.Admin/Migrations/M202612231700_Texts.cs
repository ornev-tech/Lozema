using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Texts that people changed in the application, and texts that were shown in the other language because none existed.</summary>
[Migration(202612231700, "Texts")]
public sealed class M202612231700_Texts : Migration
{
    public override void Up()
    {
        Create.Table("SavedTexts")
            .WithColumn("SavedTextId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("LanguageId").AsString(10).NotNullable()
            .WithColumn("TextKey").AsString(200).NotNullable()
            .WithColumn("Text").AsString(2000).NotNullable()
            .WithAuthorAndTime();
        Create.UniqueConstraint("UQ_SavedTexts_LanguageId_TextKey").OnTable("SavedTexts").Columns("LanguageId", "TextKey");

        Create.Table("MissingTexts")
            .WithColumn("LanguageId").AsString(10).NotNullable().PrimaryKey("PK_MissingTexts")
            .WithColumn("TextKey").AsString(200).NotNullable().PrimaryKey("PK_MissingTexts")
            .WithColumn("FirstShownDate").AsDateTimeOffset().NotNullable().WithDefaultValue(RawSql.Insert("clock_timestamp()"));
    }

    public override void Down()
    {
        Delete.Table("MissingTexts");
        Delete.Table("SavedTexts");
    }
}
