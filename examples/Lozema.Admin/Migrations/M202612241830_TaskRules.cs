using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-15. Rules that people write for their tasks, and what each of them did.</summary>
[Migration(202612241830, "TaskRules")]
public sealed class M202612241830_TaskRules : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "TaskRules" (
            "RuleId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskRules" PRIMARY KEY,
            "CompanyId" int NOT NULL CONSTRAINT "FK_TaskRules_CompanyId" REFERENCES "Companies" ("CompanyId"),
            -- The rule acts with the rights that this person has at that moment.
            "OwnerId" int NOT NULL CONSTRAINT "FK_TaskRules_OwnerId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "Name" varchar(100) NOT NULL,
            "Trigger" varchar(20) NOT NULL,
            -- For "dueSoon": how many days before.
            "Days" int CONSTRAINT "CK_TaskRules_Days" CHECK ("Days" BETWEEN 0 AND 30),
            -- Both are lists whose form is known to the code. All conditions hold together, and actions happen in their order.
            "Conditions" jsonb NOT NULL,
            "Actions" jsonb NOT NULL,
            "IsOn" boolean NOT NULL,
            -- Only what happens after this moment concerns the rule. A rule that is turned on does not work through the past.
            "SinceDate" timestamptz NOT NULL,
            -- Why the application turned it off by itself. Empty when a person did.
            "StopReason" varchar(20) CONSTRAINT "CK_TaskRules_StopReason" CHECK ("StopReason" IN ('rights', 'failures', 'flood')),
            -- Refused runs since the last one that went well.
            "Failures" int NOT NULL DEFAULT 0,
            "Version" int NOT NULL DEFAULT 1,
            "InsertDate" timestamptz NOT NULL,
            "UpdateDate" timestamptz,
            CONSTRAINT "CK_TaskRules_Stopped" CHECK ("StopReason" IS NULL OR NOT "IsOn"));
        CREATE INDEX "IX_TaskRules_OwnerId" ON "TaskRules" ("OwnerId");
        CREATE INDEX "IX_TaskRules_Trigger" ON "TaskRules" ("CompanyId", "Trigger") WHERE "IsOn";

        CREATE TABLE "TaskRuleRuns" (
            "RunId" bigint GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskRuleRuns" PRIMARY KEY,
            "RuleId" int NOT NULL CONSTRAINT "FK_TaskRuleRuns_RuleId" REFERENCES "TaskRules" ("RuleId") ON DELETE CASCADE,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskRuleRuns_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            -- What happened, such as an event or a day on which something was due. The same thing starts a rule once.
            "Key" varchar(60) NOT NULL,
            -- The rules whose work led to this, the first one first.
            "Chain" int[] NOT NULL,
            "State" varchar(10) NOT NULL DEFAULT 'waiting' CONSTRAINT "CK_TaskRuleRuns_State" CHECK ("State" IN ('waiting', 'done', 'failed', 'skipped')),
            "ErrorCode" varchar(50),
            "Message" varchar(500),
            "Attempts" int NOT NULL DEFAULT 0,
            "InsertDate" timestamptz NOT NULL,
            "NextDate" timestamptz NOT NULL,
            "EndedDate" timestamptz,
            CONSTRAINT "UQ_TaskRuleRuns_Key" UNIQUE ("RuleId", "Key"),
            CONSTRAINT "CK_TaskRuleRuns_Ended" CHECK (("State" = 'waiting') = ("EndedDate" IS NULL)));
        CREATE INDEX "IX_TaskRuleRuns_Waiting" ON "TaskRuleRuns" ("NextDate") WHERE "State" = 'waiting';
        CREATE INDEX "IX_TaskRuleRuns_Rule" ON "TaskRuleRuns" ("RuleId", "RunId" DESC);
        CREATE INDEX "IX_TaskRuleRuns_TaskId" ON "TaskRuleRuns" ("TaskId");
        """);

    public override void Down() => Execute.Sql("""DROP TABLE "TaskRuleRuns", "TaskRules";""");
}
