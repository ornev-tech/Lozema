using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-06 and TM-07. How a person arranged the list and the board, and the most cards of a column.</summary>
[Migration(202612241200, "Lists and board of the tasks")]
public sealed class M202612241200_TaskViews : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "TaskLayouts" (
            "UserId" int NOT NULL CONSTRAINT "FK_TaskLayouts_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "View" varchar(10) NOT NULL CONSTRAINT "CK_TaskLayouts_View" CHECK ("View" IN ('list', 'board')),
            "Content" varchar(4000) NOT NULL,
            CONSTRAINT "PK_TaskLayouts" PRIMARY KEY ("UserId", "View"));

        CREATE TABLE "TaskColumnLimits" (
            "ProjectId" int NOT NULL CONSTRAINT "FK_TaskColumnLimits_ProjectId" REFERENCES "Projects" ("ProjectId") ON DELETE CASCADE,
            "StatusId" int NOT NULL CONSTRAINT "FK_TaskColumnLimits_StatusId" REFERENCES "TaskStatuses" ("StatusId") ON DELETE CASCADE,
            "Most" int NOT NULL CONSTRAINT "CK_TaskColumnLimits_Most" CHECK ("Most" BETWEEN 1 AND 1000),
            -- Otherwise the board only says that there are too many.
            "Refuses" boolean NOT NULL DEFAULT false,
            CONSTRAINT "PK_TaskColumnLimits" PRIMARY KEY ("ProjectId", "StatusId"));
        CREATE INDEX "IX_TaskColumnLimits_StatusId" ON "TaskColumnLimits" ("StatusId");

        -- A board without a project shows the first cards of each meaning.
        CREATE INDEX "IX_Tasks_State" ON "Tasks" ("CompanyId", "State", "Position") WHERE "ArchivedDate" IS NULL;
        """);

    public override void Down() => Execute.Sql("""
        DROP INDEX "IX_Tasks_State";
        DROP TABLE "TaskColumnLimits", "TaskLayouts";
        """);
}
