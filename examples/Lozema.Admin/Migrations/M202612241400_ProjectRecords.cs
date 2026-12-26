using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-03. The records of other modules that a project is about, as "TaskRecords" has them for a task.</summary>
[Migration(202612241400, "Records of projects")]
public sealed class M202612241400_ProjectRecords : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "ProjectRecords" (
            "ProjectId" int NOT NULL CONSTRAINT "FK_ProjectRecords_ProjectId" REFERENCES "Projects" ("ProjectId") ON DELETE CASCADE,
            "RecordType" varchar(60) NOT NULL,
            "RecordId" varchar(60) NOT NULL,
            "InsertDate" timestamptz NOT NULL,
            "InsertUserId" int NOT NULL,
            CONSTRAINT "PK_ProjectRecords" PRIMARY KEY ("ProjectId", "RecordType", "RecordId"));
        CREATE INDEX "IX_ProjectRecords_Record" ON "ProjectRecords" ("RecordType", "RecordId", "ProjectId");
        """);

    public override void Down() => Execute.Sql("""DROP TABLE "ProjectRecords";""");
}
