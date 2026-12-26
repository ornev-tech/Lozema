using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-14. Approvals of anything in the application, and who decides during an absence.</summary>
[Migration(202612241820, "Approvals")]
public sealed class M202612241820_Approvals : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "Approvals" (
            "ApprovalId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_Approvals" PRIMARY KEY,
            "CompanyId" int NOT NULL CONSTRAINT "FK_Approvals_CompanyId" REFERENCES "Companies" ("CompanyId"),
            -- What is to be approved. The kinds are known to the code.
            "Subject" varchar(30) NOT NULL,
            "SubjectId" int NOT NULL,
            "UserId" int NOT NULL CONSTRAINT "FK_Approvals_UserId" REFERENCES "Users" ("UserId"),
            "InsertDate" timestamptz NOT NULL,
            "Note" varchar(1000),
            -- One after the other, or all at once.
            "InOrder" boolean NOT NULL,
            -- As the rule of the company was when it was asked for.
            "SeparateDuties" boolean NOT NULL,
            "State" varchar(20) NOT NULL DEFAULT 'waiting',
            "EndedDate" timestamptz,
            -- An approval that was used up, such as when a finished task is opened again.
            "SpentDate" timestamptz,
            CONSTRAINT "CK_Approvals_State" CHECK ("State" IN ('waiting', 'approved', 'rejected', 'changes', 'withdrawn') AND ("State" = 'waiting') = ("EndedDate" IS NULL)),
            CONSTRAINT "CK_Approvals_Spent" CHECK ("SpentDate" IS NULL OR "State" = 'approved'));
        CREATE UNIQUE INDEX "UQ_Approvals_Waiting" ON "Approvals" ("Subject", "SubjectId") WHERE "State" = 'waiting';
        CREATE INDEX "IX_Approvals_Subject" ON "Approvals" ("Subject", "SubjectId", "ApprovalId" DESC);
        CREATE INDEX "IX_Approvals_UserId" ON "Approvals" ("UserId");

        CREATE TABLE "ApprovalSteps" (
            "ApprovalId" int NOT NULL CONSTRAINT "FK_ApprovalSteps_ApprovalId" REFERENCES "Approvals" ("ApprovalId") ON DELETE CASCADE,
            "Position" int NOT NULL,
            -- Whose decision it is.
            "UserId" int NOT NULL CONSTRAINT "FK_ApprovalSteps_UserId" REFERENCES "Users" ("UserId"),
            -- Who handed it over, when somebody did.
            "PassedUserId" int CONSTRAINT "FK_ApprovalSteps_PassedUserId" REFERENCES "Users" ("UserId"),
            "State" varchar(20) NOT NULL DEFAULT 'waiting',
            -- Who decided. Another person than "UserId" did it as their stand-in.
            "ActorUserId" int CONSTRAINT "FK_ApprovalSteps_ActorUserId" REFERENCES "Users" ("UserId"),
            "DecidedDate" timestamptz,
            "Comment" varchar(1000),
            CONSTRAINT "PK_ApprovalSteps" PRIMARY KEY ("ApprovalId", "Position"),
            CONSTRAINT "UQ_ApprovalSteps_UserId" UNIQUE ("ApprovalId", "UserId"),
            CONSTRAINT "CK_ApprovalSteps_State" CHECK ("State" IN ('waiting', 'approved', 'rejected', 'changes') AND num_nonnulls("ActorUserId", "DecidedDate") = CASE WHEN "State" = 'waiting' THEN 0 ELSE 2 END));
        CREATE INDEX "IX_ApprovalSteps_UserId" ON "ApprovalSteps" ("UserId") WHERE "State" = 'waiting';

        CREATE TABLE "ApprovalStandIns" (
            "StandInId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_ApprovalStandIns" PRIMARY KEY,
            "UserId" int NOT NULL CONSTRAINT "FK_ApprovalStandIns_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "StandInUserId" int NOT NULL CONSTRAINT "FK_ApprovalStandIns_StandInUserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            -- Days of the person who is away, both included.
            "FromDate" date NOT NULL,
            "ToDate" date NOT NULL,
            "TimeZone" varchar(100) NOT NULL,
            CONSTRAINT "CK_ApprovalStandIns_Dates" CHECK ("FromDate" <= "ToDate"),
            CONSTRAINT "CK_ApprovalStandIns_Other" CHECK ("UserId" <> "StandInUserId"));
        CREATE INDEX "IX_ApprovalStandIns_UserId" ON "ApprovalStandIns" ("UserId");
        CREATE INDEX "IX_ApprovalStandIns_StandInUserId" ON "ApprovalStandIns" ("StandInUserId");

        CREATE TABLE "ApprovalPolicies" (
            "CompanyId" int NOT NULL CONSTRAINT "PK_ApprovalPolicies" PRIMARY KEY CONSTRAINT "FK_ApprovalPolicies_CompanyId" REFERENCES "Companies" ("CompanyId"),
            "SeparateDuties" boolean NOT NULL);

        -- Approvals know nothing of tasks, so a task that is removed takes its own with it here.
        CREATE FUNCTION lozema_task_approvals_go() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN DELETE FROM "Approvals" WHERE "Subject" = 'task' AND "SubjectId" = OLD."TaskId"; RETURN NULL; END $$;
        CREATE TRIGGER "TR_Tasks_Approvals" AFTER DELETE ON "Tasks" FOR EACH ROW EXECUTE FUNCTION lozema_task_approvals_go();
        """);

    public override void Down() => Execute.Sql("""
        DROP TRIGGER "TR_Tasks_Approvals" ON "Tasks";
        DROP FUNCTION lozema_task_approvals_go();
        DROP TABLE "ApprovalPolicies", "ApprovalStandIns", "ApprovalSteps", "Approvals";
        """);
}
