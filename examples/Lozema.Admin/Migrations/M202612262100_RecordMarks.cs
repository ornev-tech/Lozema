using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>CX-10. What a person marked: a flag or a favorite. The record can stand in any table, so whoever deletes it also deletes its marks.</summary>
[Migration(202612262100, "RecordMarks")]
public sealed class M202612262100_RecordMarks : Migration
{
    public override void Up()
    {
        Create.Table("RecordMarks")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey("PK_RecordMarks").ForeignKey("FK_RecordMarks_Users", "Users", "UserId")
            .WithColumn("Subject").AsString(50).NotNullable().PrimaryKey("PK_RecordMarks")
            .WithColumn("Kind").AsString(10).NotNullable().PrimaryKey("PK_RecordMarks")
            .WithColumn("SubjectId").AsInt32().NotNullable().PrimaryKey("PK_RecordMarks");
        Create.Index("IX_RecordMarks_Subject").OnTable("RecordMarks").OnColumn("Subject").Ascending().OnColumn("SubjectId").Ascending();
        Execute.Sql("""ALTER TABLE "RecordMarks" ADD CONSTRAINT "CK_RecordMarks_Kind" CHECK ("Kind" IN ('flag', 'favorite'))""");
    }

    public override void Down() => Delete.Table("RecordMarks");
}
