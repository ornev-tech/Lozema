using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>The mail server, in one row that is off at first, and the letters that wait for it. What a letter says is encrypted, because it may hold a link that opens an account.</summary>
[Migration(202612240300, "Mail")]
public sealed class M202612240300_Mail : Migration
{
    public override void Up()
    {
        Create.Table("MailSettings")
            .WithColumn("MailSettingsId").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("IsOn").AsBoolean().NotNullable()
            .WithColumn("Host").AsString(200).Nullable()
            .WithColumn("Port").AsInt32().NotNullable()
            .WithColumn("Security").AsString(10).NotNullable()
            .WithColumn("Username").AsString(200).Nullable()
            .WithColumn("ProtectedPassword").AsString(2000).Nullable()
            .WithColumn("FromAddress").AsString(100).Nullable()
            .WithColumn("FromName").AsString(100).Nullable();
        Execute.Sql("""
            ALTER TABLE "MailSettings" ADD CONSTRAINT "CK_MailSettings_OneRow" CHECK ("MailSettingsId" = 1);
            ALTER TABLE "MailSettings" ADD CONSTRAINT "CK_MailSettings_Port" CHECK ("Port" BETWEEN 1 AND 65535);
            ALTER TABLE "MailSettings" ADD CONSTRAINT "CK_MailSettings_Security" CHECK ("Security" IN ('starttls', 'tls', 'none'));
            ALTER TABLE "MailSettings" ADD CONSTRAINT "CK_MailSettings_Complete" CHECK (NOT "IsOn" OR ("Host" IS NOT NULL AND "FromAddress" IS NOT NULL));
            INSERT INTO "MailSettings" ("MailSettingsId", "IsOn", "Port", "Security") VALUES (1, false, 587, 'starttls');
            """);

        Create.Table("MailMessages")
            .WithColumn("MailMessageId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("Kind").AsString(30).NotNullable()
            .WithColumn("RecordId").AsInt32().Nullable()
            .WithColumn("ToAddress").AsString(100).NotNullable()
            .WithColumn("ToName").AsString(100).Nullable()
            .WithColumn("Subject").AsString(200).NotNullable()
            // Empty once the letter is sent or no longer needed.
            .WithColumn("ProtectedContent").AsString().Nullable()
            .WithColumn("CreatedDate").AsDateTimeOffset().NotNullable().WithDefault(SystemMethods.CurrentDateTimeOffset)
            .WithColumn("NotAfterDate").AsDateTimeOffset().Nullable()
            .WithColumn("Tries").AsInt32().NotNullable().WithDefaultValue(0)
            .WithColumn("NextTryDate").AsDateTimeOffset().NotNullable().WithDefault(SystemMethods.CurrentDateTimeOffset)
            .WithColumn("SentDate").AsDateTimeOffset().Nullable()
            .WithColumn("FailedDate").AsDateTimeOffset().Nullable()
            .WithColumn("CancelledDate").AsDateTimeOffset().Nullable()
            .WithColumn("LastError").AsString(500).Nullable();
        Execute.Sql("""
            CREATE INDEX "IX_MailMessages_Waiting" ON "MailMessages" ("NextTryDate") WHERE "SentDate" IS NULL AND "FailedDate" IS NULL AND "CancelledDate" IS NULL;
            CREATE INDEX "IX_MailMessages_Record" ON "MailMessages" ("Kind", "RecordId");
            """);
    }

    public override void Down()
    {
        Delete.Table("MailMessages");
        Delete.Table("MailSettings");
    }
}
