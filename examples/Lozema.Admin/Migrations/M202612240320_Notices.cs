using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>The notices behind the bell, one row for each person who gets one, and which of them a person wants.</summary>
[Migration(202612240320, "Notices")]
public sealed class M202612240320_Notices : Migration
{
    public override void Up()
    {
        Create.Table("Notices")
            .WithColumn("NoticeId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_Notices_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("Kind").AsString(50).NotNullable()
            // Only the names and numbers. The sentence is made in the language of the reader.
            .WithColumn("Values").AsCustom("jsonb").NotNullable()
            .WithColumn("Address").AsString(300).Nullable()
            .WithColumn("CreatedDate").AsDateTimeOffset().NotNullable().WithDefault(SystemMethods.CurrentDateTimeOffset)
            .WithColumn("ReadDate").AsDateTimeOffset().Nullable();
        Execute.Sql("""
            CREATE INDEX "IX_Notices_UserId" ON "Notices" ("UserId", "NoticeId" DESC);
            CREATE INDEX "IX_Notices_Unread" ON "Notices" ("UserId", "Kind") WHERE "ReadDate" IS NULL;
            CREATE INDEX "IX_Notices_CreatedDate" ON "Notices" ("CreatedDate");
            """);

        // A person without a row for a kind has the default.
        Create.Table("NoticeChoices")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey().ForeignKey("FK_NoticeChoices_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("Kind").AsString(50).NotNullable().PrimaryKey()
            .WithColumn("InApp").AsBoolean().NotNullable()
            .WithColumn("ByEmail").AsBoolean().NotNullable();
    }

    public override void Down()
    {
        Delete.Table("NoticeChoices");
        Delete.Table("Notices");
    }
}
