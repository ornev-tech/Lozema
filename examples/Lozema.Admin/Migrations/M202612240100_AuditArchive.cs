using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Entries older than 12 months move to a table of their own, so that the daily search stays quick, and "AuditRecords" shows both.
/// The database itself lets an entry leave "AuditEntries" only when it is old enough and an equal one is in the archive, and lets
/// nothing leave the archive. A migration that adds a column to one table must add it to the other and make the view again.
/// </summary>
[Migration(202612240100, "AuditArchive")]
public sealed class M202612240100_AuditArchive : Migration
{
    // The functions name their schema. Otherwise a temporary table of the same name could stand in for the archive.
    private const string Fixed = "SET search_path = public, pg_temp";

    public override void Up()
    {
        Execute.Sql($"""
            CREATE TABLE "AuditArchive" (LIKE "AuditEntries", CONSTRAINT "PK_AuditArchive" PRIMARY KEY ("AuditEntryId"));
            CREATE INDEX "IX_AuditArchive_Time" ON "AuditArchive" ("Time");
            CREATE INDEX "IX_AuditArchive_UserId" ON "AuditArchive" ("UserId");
            CREATE INDEX "IX_AuditArchive_Record" ON "AuditArchive" ("RecordType", "RecordId");
            CREATE INDEX "IX_AuditArchive_Username_Search" ON "AuditArchive" USING gin ({ArabicSearch.TextFunction}("Username") gin_trgm_ops);
            CREATE INDEX "IX_AuditArchive_RecordName_Search" ON "AuditArchive" USING gin ({ArabicSearch.TextFunction}("RecordName") gin_trgm_ops);
            CREATE INDEX "IX_AuditArchive_Changes_Search" ON "AuditArchive" USING gin ({ArabicSearch.TextFunction}(lozema_audit_values("Changes")) gin_trgm_ops);
            CREATE VIEW "AuditRecords" AS SELECT * FROM "AuditEntries" UNION ALL SELECT * FROM "AuditArchive";

            CREATE FUNCTION lozema_audit_recent_since() RETURNS timestamptz LANGUAGE sql STABLE RETURN now() - interval '12 months';

            CREATE FUNCTION lozema_audit_entry_leaves() RETURNS trigger LANGUAGE plpgsql {Fixed} AS $$
            BEGIN
                IF OLD."Time" < lozema_audit_recent_since()
                    AND EXISTS (SELECT 1 FROM "AuditArchive" a WHERE a."AuditEntryId" = OLD."AuditEntryId" AND to_jsonb(a) = to_jsonb(OLD)) THEN
                    RETURN OLD;
                END IF;
                RAISE EXCEPTION 'Entries of the audit log are never removed. Old ones only move to the archive.' USING ERRCODE = 'insufficient_privilege';
            END $$;

            CREATE FUNCTION lozema_audit_entry_arrives() RETURNS trigger LANGUAGE plpgsql {Fixed} AS $$
            BEGIN
                IF NEW."Time" < lozema_audit_recent_since()
                    AND EXISTS (SELECT 1 FROM "AuditEntries" e WHERE e."AuditEntryId" = NEW."AuditEntryId" AND to_jsonb(e) = to_jsonb(NEW)) THEN
                    RETURN NEW;
                END IF;
                RAISE EXCEPTION 'The archive of the audit log takes only old entries of the audit log, as they are.' USING ERRCODE = 'insufficient_privilege';
            END $$;

            DROP TRIGGER "TR_AuditEntries_Stay" ON "AuditEntries";
            CREATE TRIGGER "TR_AuditEntries_Stay" BEFORE UPDATE OR TRUNCATE ON "AuditEntries" FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_entries_stay();
            CREATE TRIGGER "TR_AuditEntries_Leave" BEFORE DELETE ON "AuditEntries" FOR EACH ROW EXECUTE FUNCTION lozema_audit_entry_leaves();
            CREATE TRIGGER "TR_AuditArchive_Stay" BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditArchive" FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_entries_stay();
            CREATE TRIGGER "TR_AuditArchive_Arrive" BEFORE INSERT ON "AuditArchive" FOR EACH ROW EXECUTE FUNCTION lozema_audit_entry_arrives();

            -- Moves the oldest entries, at most so many, and says how many it moved. When another server is at it, it moves none.
            CREATE FUNCTION lozema_archive_audit_entries(most int) RETURNS int LANGUAGE plpgsql {Fixed} AS $$
            DECLARE ids bigint[];
            BEGIN
                IF NOT pg_try_advisory_xact_lock(5020261224) THEN RETURN 0; END IF;
                ids := ARRAY(SELECT "AuditEntryId" FROM "AuditEntries" WHERE "Time" < lozema_audit_recent_since() ORDER BY "Time" LIMIT most);
                INSERT INTO "AuditArchive" SELECT * FROM "AuditEntries" WHERE "AuditEntryId" = ANY(ids);
                DELETE FROM "AuditEntries" WHERE "AuditEntryId" = ANY(ids);
                RETURN cardinality(ids);
            END $$;
            """);
    }

    /// <summary>Brings every archived entry back first, with its number.</summary>
    public override void Down() => Execute.Sql("""
        DROP FUNCTION lozema_archive_audit_entries(int);
        DROP VIEW "AuditRecords";
        DROP TRIGGER "TR_AuditEntries_Leave" ON "AuditEntries";
        DROP TRIGGER "TR_AuditEntries_Stay" ON "AuditEntries";
        INSERT INTO "AuditEntries" OVERRIDING SYSTEM VALUE SELECT * FROM "AuditArchive";
        CREATE TRIGGER "TR_AuditEntries_Stay" BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditEntries" FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_entries_stay();
        DROP TABLE "AuditArchive";
        DROP FUNCTION lozema_audit_entry_leaves();
        DROP FUNCTION lozema_audit_entry_arrives();
        DROP FUNCTION lozema_audit_recent_since();
        """);
}
