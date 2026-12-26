using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-10.2. The hour of a reminder follows the zone that the person chose, or their device, or the company.</summary>
[Migration(202612241840, "TaskZones")]
public sealed class M202612241840_TaskZones : Migration
{
    public override void Up() => Execute.Sql("""
        -- Empty for where the person was last, see "TaskZones".
        ALTER TABLE "TaskNoticeSettings" ALTER COLUMN "TimeZone" DROP NOT NULL;
        -- For people who never said where they are and whose device was not seen yet.
        ALTER TABLE "TaskNoticePolicies" ADD COLUMN "TimeZone" varchar(100);

        -- Where the device of a person was when they last opened a page of the tasks.
        CREATE TABLE "TaskZones" (
            "UserId" int NOT NULL CONSTRAINT "PK_TaskZones" PRIMARY KEY CONSTRAINT "FK_TaskZones_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "TimeZone" varchar(100) NOT NULL);
        """);

    public override void Down() => Execute.Sql("""
        UPDATE "TaskNoticeSettings" s SET "TimeZone" = COALESCE((SELECT z."TimeZone" FROM "TaskZones" z WHERE z."UserId" = s."UserId"),
            (SELECT p."TimeZone" FROM "TaskNoticePolicies" p ORDER BY p."CompanyId" LIMIT 1), 'Africa/Cairo') WHERE "TimeZone" IS NULL;
        DROP TABLE "TaskZones";
        ALTER TABLE "TaskNoticePolicies" DROP COLUMN "TimeZone";
        ALTER TABLE "TaskNoticeSettings" ALTER COLUMN "TimeZone" SET NOT NULL;
        """);
}
