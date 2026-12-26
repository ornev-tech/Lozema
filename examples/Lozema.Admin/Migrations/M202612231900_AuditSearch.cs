using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>Lets the search of the audit log find an entry by a value before or after the change. No entry is touched, only an index is added.</summary>
[Migration(202612231900, "AuditSearch")]
public sealed class M202612231900_AuditSearch : Migration
{
    public override void Up()
    {
        Execute.Sql("""
            CREATE FUNCTION lozema_audit_values(changes jsonb) RETURNS text
            LANGUAGE sql IMMUTABLE PARALLEL SAFE
            RETURN (SELECT string_agg(concat_ws(' ', change ->> 'Old', change ->> 'OldText', change ->> 'New', change ->> 'NewText'), ' ')
                FROM jsonb_array_elements(changes) AS change)
            """);
        Execute.Sql($"""CREATE INDEX "IX_AuditEntries_Changes_Search" ON "AuditEntries" USING gin ({ArabicSearch.TextFunction}(lozema_audit_values("Changes")) gin_trgm_ops)""");
    }

    public override void Down()
    {
        Execute.Sql("""DROP INDEX "IX_AuditEntries_Changes_Search" """);
        Execute.Sql("DROP FUNCTION lozema_audit_values(jsonb)");
    }
}
