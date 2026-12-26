using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Who changed what, and when. The names are copies from that moment and there is no foreign key, so an entry reads the same after
/// its record is renamed or gone. The database itself refuses to change or remove an entry.
/// </summary>
[Migration(202612231200, "AuditLog")]
public sealed class M202612231200_AuditLog : Migration
{
    public override void Up()
    {
        Create.Table("AuditEntries")
            .WithColumn("AuditEntryId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("Time").AsDateTimeOffset().NotNullable().WithDefaultValue(RawSql.Insert("clock_timestamp()")).Indexed("IX_AuditEntries_Time")
            .WithColumn("UserId").AsInt32().Nullable().Indexed("IX_AuditEntries_UserId")
            .WithColumn("Username").AsString(100).Nullable()
            .WithColumn("Action").AsString(30).NotNullable()
            .WithColumn("RecordType").AsString(100).NotNullable()
            .WithColumn("RecordId").AsString(50).NotNullable()
            .WithColumn("RecordName").AsString(200).Nullable()
            .WithColumn("IPAddress").AsString(64).Nullable()
            .WithColumn("RequestId").AsString(100).Nullable()
            .WithColumn("Changes").AsCustom("jsonb").NotNullable();
        Create.Index("IX_AuditEntries_Record").OnTable("AuditEntries").OnColumn("RecordType").Ascending().OnColumn("RecordId").Ascending();
        foreach (var column in new[] { "Username", "RecordName" })
            Execute.Sql($"""CREATE INDEX "IX_AuditEntries_{column}_Search" ON "AuditEntries" USING gin ({ArabicSearch.TextFunction}("{column}") gin_trgm_ops)""");
        Execute.Sql("""
            CREATE FUNCTION lozema_audit_entries_stay() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'Entries of the audit log are never changed or removed.' USING ERRCODE = 'insufficient_privilege'; END $$;
            CREATE TRIGGER "TR_AuditEntries_Stay" BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditEntries"
            FOR EACH STATEMENT EXECUTE FUNCTION lozema_audit_entries_stay();
            """);
    }

    public override void Down()
    {
        Delete.Table("AuditEntries");
        Execute.Sql("DROP FUNCTION lozema_audit_entries_stay()");
    }
}
