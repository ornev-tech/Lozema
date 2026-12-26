using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-04. What a person keeps for themselves about a task. Nobody else ever reads it.</summary>
[Migration(202612241100, "Personal marks of tasks")]
public sealed class M202612241100_TaskMarks : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "TaskMarks" (
            "UserId" int NOT NULL CONSTRAINT "FK_TaskMarks_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskMarks_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            "IsFavorite" boolean NOT NULL DEFAULT false,
            "IsMuted" boolean NOT NULL DEFAULT false,
            "SeenAt" timestamptz,
            -- The place among the own tasks. Without one a task stands by its date.
            "Place" int,
            CONSTRAINT "PK_TaskMarks" PRIMARY KEY ("UserId", "TaskId"));
        CREATE INDEX "IX_TaskMarks_TaskId" ON "TaskMarks" ("TaskId");
        CREATE INDEX "IX_TaskMarks_SeenAt" ON "TaskMarks" ("UserId", "SeenAt" DESC) WHERE "SeenAt" IS NOT NULL;
        """);

    public override void Down() => Execute.Sql("""DROP TABLE "TaskMarks";""");
}
