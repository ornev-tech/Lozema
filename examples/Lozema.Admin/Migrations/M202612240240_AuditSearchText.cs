using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The search text of each entry of the daily audit log, ready to be searched. It lies in a table of its own, so that the protected
/// tables of the log and their rules stay as they are. The database fills it by itself: it holds nothing that the entry does not say,
/// and it can neither be changed nor lose the row of an entry that is still there.
/// </summary>
[Migration(202612240240, "Audit search text")]
public sealed class M202612240240_AuditSearchText : Migration
{
    // The functions name their schema, as those of the archive do.
    private const string Fixed = "SET search_path = public, pg_temp";

    public override void Up() => Execute.Sql($"""
        CREATE TABLE "AuditSearch" ("AuditEntryId" bigint NOT NULL CONSTRAINT "PK_AuditSearch" PRIMARY KEY, "SearchText" text NOT NULL);

        -- A line break between the texts, because no typed word holds one.
        CREATE FUNCTION lozema_audit_search_text(username text, record_name text, changes jsonb) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
        RETURN concat_ws(chr(10), {ArabicSearch.TextFunction}(username), {ArabicSearch.TextFunction}(record_name), {ArabicSearch.TextFunction}(lozema_audit_values(changes)));

        CREATE FUNCTION lozema_audit_search_follows() RETURNS trigger LANGUAGE plpgsql {Fixed} AS $$
        BEGIN
            IF TG_OP = 'INSERT' THEN
                INSERT INTO "AuditSearch" VALUES (NEW."AuditEntryId", lozema_audit_search_text(NEW."Username", NEW."RecordName", NEW."Changes"));
            ELSE
                DELETE FROM "AuditSearch" WHERE "AuditEntryId" = OLD."AuditEntryId";
            END IF;
            RETURN NULL;
        END $$;
        CREATE FUNCTION lozema_audit_search_stays() RETURNS trigger LANGUAGE plpgsql {Fixed} AS $$
        BEGIN
            IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "AuditEntries" WHERE "AuditEntryId" = OLD."AuditEntryId") THEN
                RETURN OLD;
            END IF;
            RAISE EXCEPTION 'The search text of the audit log follows its entries and is never changed.' USING ERRCODE = 'insufficient_privilege';
        END $$;

        LOCK TABLE "AuditEntries" IN SHARE ROW EXCLUSIVE MODE;
        INSERT INTO "AuditSearch" SELECT "AuditEntryId", lozema_audit_search_text("Username", "RecordName", "Changes") FROM "AuditEntries";
        CREATE INDEX "IX_AuditSearch_SearchText" ON "AuditSearch" USING gin ("SearchText" gin_trgm_ops);
        CREATE TRIGGER "TR_AuditEntries_Search" AFTER INSERT OR DELETE ON "AuditEntries" FOR EACH ROW EXECUTE FUNCTION lozema_audit_search_follows();
        CREATE TRIGGER "TR_AuditSearch_Stay" BEFORE UPDATE OR DELETE ON "AuditSearch" FOR EACH ROW EXECUTE FUNCTION lozema_audit_search_stays();
        CREATE TRIGGER "TR_AuditSearch_StayAll" BEFORE TRUNCATE ON "AuditSearch" FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_search_stays();
        """);

    public override void Down() => Execute.Sql("""
        DROP TRIGGER "TR_AuditEntries_Search" ON "AuditEntries";
        DROP TABLE "AuditSearch";
        DROP FUNCTION lozema_audit_search_follows();
        DROP FUNCTION lozema_audit_search_stays();
        DROP FUNCTION lozema_audit_search_text(text, text, jsonb);
        """);
}
