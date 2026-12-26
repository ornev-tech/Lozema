using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// How many years a company keeps its audit log, and the holds that keep entries longer. Nothing removes an entry yet: the period only
/// says which ones have reached their end. A hold is never deleted; releasing it once is the only change that the database allows.
/// </summary>
[Migration(202612240110, "AuditRetention")]
public sealed class M202612240110_AuditRetention : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "AuditRetention" (
            "CompanyId" int NOT NULL CONSTRAINT "PK_AuditRetention" PRIMARY KEY CONSTRAINT "FK_AuditRetention_CompanyId" REFERENCES "Companies" ("CompanyId"),
            "Years" int NOT NULL CONSTRAINT "CK_AuditRetention_Years" CHECK ("Years" IN (1, 2, 3, 5, 7, 10))
        );
        INSERT INTO "AuditRetention" ("CompanyId", "Years") SELECT "CompanyId", 5 FROM "Companies";

        CREATE TABLE "AuditHolds" (
            "AuditHoldId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_AuditHolds" PRIMARY KEY,
            "Reason" varchar(500) NOT NULL,
            "RecordType" varchar(100),
            "RecordId" varchar(50),
            "UserId" int CONSTRAINT "FK_AuditHolds_UserId" REFERENCES "Users" ("UserId"),
            "FromTime" timestamptz,
            "ToTime" timestamptz,
            "PlacedDate" timestamptz NOT NULL DEFAULT now(),
            "PlacedByUserId" int NOT NULL,
            "ReleasedDate" timestamptz,
            "ReleasedByUserId" int,
            "ReleaseReason" varchar(500),
            CONSTRAINT "CK_AuditHolds_Record" CHECK ("RecordId" IS NULL OR "RecordType" IS NOT NULL),
            CONSTRAINT "CK_AuditHolds_Time" CHECK ("FromTime" < "ToTime"),
            CONSTRAINT "CK_AuditHolds_Released" CHECK (num_nonnulls("ReleasedDate", "ReleasedByUserId", "ReleaseReason") IN (0, 3))
        );
        CREATE INDEX "IX_AuditHolds_UserId" ON "AuditHolds" ("UserId");

        CREATE FUNCTION lozema_audit_hold_stays() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
        BEGIN
            IF TG_OP = 'UPDATE' AND OLD."ReleasedDate" IS NULL AND NEW."ReleasedDate" IS NOT NULL
                AND to_jsonb(OLD) - '{ReleasedDate,ReleasedByUserId,ReleaseReason}'::text[] = to_jsonb(NEW) - '{ReleasedDate,ReleasedByUserId,ReleaseReason}'::text[] THEN
                RETURN NEW;
            END IF;
            RAISE EXCEPTION 'A hold on the audit log is only released, once, and never changed or removed.' USING ERRCODE = 'insufficient_privilege';
        END $$;
        CREATE TRIGGER "TR_AuditHolds_Stay" BEFORE UPDATE OR DELETE ON "AuditHolds" FOR EACH ROW EXECUTE FUNCTION lozema_audit_hold_stays();
        CREATE TRIGGER "TR_AuditHolds_StayAll" BEFORE TRUNCATE ON "AuditHolds" FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_hold_stays();
        """);

    public override void Down() => Execute.Sql("""
        DROP TABLE "AuditHolds";
        DROP FUNCTION lozema_audit_hold_stays();
        DROP TABLE "AuditRetention";
        """);
}
