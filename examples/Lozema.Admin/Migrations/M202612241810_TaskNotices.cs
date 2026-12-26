using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-10. What a notice is about, how a person wants to hear about tasks, and their reminders.</summary>
[Migration(202612241810, "TaskNotices")]
public sealed class M202612241810_TaskNotices : Migration
{
    public override void Up() => Execute.Sql("""
        -- A notice about something whose name not everybody may read keeps its key. The name is read when the notice is.
        ALTER TABLE "Notices" ADD COLUMN "Subject" varchar(30), ADD COLUMN "SubjectId" int, ADD CONSTRAINT "CK_Notices_Subject" CHECK (num_nonnulls("Subject", "SubjectId") IN (0, 2));

        CREATE TABLE "TaskNoticeSettings" (
            "UserId" int NOT NULL CONSTRAINT "PK_TaskNoticeSettings" PRIMARY KEY CONSTRAINT "FK_TaskNoticeSettings_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "TimeZone" varchar(100) NOT NULL,
            -- When a day begins for this person: reminders of tasks without a time, overdue tasks and summaries.
            "Morning" varchar(5) NOT NULL,
            "QuietFrom" varchar(5),
            "QuietTo" varchar(5),
            -- Minutes before a task is due.
            "RemindBefore" int[] NOT NULL,
            -- An overdue task is named again after this many days. Empty for once.
            "OverdueEvery" int,
            "Daily" boolean NOT NULL,
            -- From 1 for Monday to 7 for Sunday.
            "WeeklyDay" int,
            CONSTRAINT "CK_TaskNoticeSettings_Times" CHECK ("Morning" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND "QuietFrom" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND "QuietTo" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
            CONSTRAINT "CK_TaskNoticeSettings_Quiet" CHECK (num_nonnulls("QuietFrom", "QuietTo") IN (0, 2) AND "QuietFrom" <> "QuietTo"),
            CONSTRAINT "CK_TaskNoticeSettings_Days" CHECK ("OverdueEvery" BETWEEN 1 AND 30 AND "WeeklyDay" BETWEEN 1 AND 7));

        CREATE TABLE "TaskNoticePolicies" (
            "CompanyId" int NOT NULL CONSTRAINT "PK_TaskNoticePolicies" PRIMARY KEY CONSTRAINT "FK_TaskNoticePolicies_CompanyId" REFERENCES "Companies" ("CompanyId"),
            -- The manager of the project hears of a task that is overdue for this many days. Empty for never.
            "EscalateAfter" int CONSTRAINT "CK_TaskNoticePolicies_Escalate" CHECK ("EscalateAfter" BETWEEN 1 AND 90));

        CREATE TABLE "TaskMutes" (
            "UserId" int NOT NULL CONSTRAINT "FK_TaskMutes_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskMutes_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            CONSTRAINT "PK_TaskMutes" PRIMARY KEY ("UserId", "TaskId"));
        CREATE INDEX "IX_TaskMutes_TaskId" ON "TaskMutes" ("TaskId");

        -- What came during the quiet hours of a person.
        CREATE TABLE "TaskNoticesHeld" (
            "HeldId" bigint GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskNoticesHeld" PRIMARY KEY,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskNoticesHeld_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "Kind" varchar(50) NOT NULL,
            "Values" jsonb NOT NULL,
            "Address" varchar(300),
            "Subject" varchar(30),
            "SubjectId" int,
            "UntilDate" timestamptz NOT NULL);
        CREATE INDEX "IX_TaskNoticesHeld_UntilDate" ON "TaskNoticesHeld" ("UntilDate");
        CREATE INDEX "IX_TaskNoticesHeld_UserId" ON "TaskNoticesHeld" ("UserId");

        CREATE TABLE "TaskReminders" (
            "ReminderId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskReminders" PRIMARY KEY,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskReminders_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskReminders_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            -- Either so many minutes before the task is due, below zero for after it, or a moment that can come again.
            "MinutesBefore" int,
            "NextDate" timestamptz,
            "RepeatDays" int,
            CONSTRAINT "CK_TaskReminders_Kind" CHECK (num_nonnulls("MinutesBefore", "NextDate") = 1 AND ("RepeatDays" IS NULL OR "NextDate" IS NOT NULL)),
            CONSTRAINT "CK_TaskReminders_Values" CHECK ("MinutesBefore" BETWEEN -44640 AND 44640 AND "RepeatDays" BETWEEN 1 AND 366));
        CREATE UNIQUE INDEX "UQ_TaskReminders_Own" ON "TaskReminders" ("TaskId", "UserId", "MinutesBefore", "NextDate") NULLS NOT DISTINCT;
        CREATE INDEX "IX_TaskReminders_UserId" ON "TaskReminders" ("UserId");
        CREATE INDEX "IX_TaskReminders_NextDate" ON "TaskReminders" ("NextDate") WHERE "NextDate" IS NOT NULL;

        -- Until when the work that watches the clock has looked. It moves in the transaction of what was sent, so nothing is sent twice or left out.
        CREATE TABLE "TaskClocks" (
            "Key" varchar(30) NOT NULL CONSTRAINT "PK_TaskClocks" PRIMARY KEY,
            "LookedDate" timestamptz NOT NULL);
        """);

    public override void Down() => Execute.Sql("""
        DROP TABLE "TaskClocks", "TaskReminders", "TaskNoticesHeld", "TaskMutes", "TaskNoticePolicies", "TaskNoticeSettings";
        DELETE FROM "Notices" WHERE "Subject" IS NOT NULL;
        ALTER TABLE "Notices" DROP COLUMN "Subject", DROP COLUMN "SubjectId";
        """);
}
