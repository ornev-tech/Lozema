using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Where a customer is written to, what is told to customers, and letters to them that a server which is not live must keep.</summary>
[Migration(202612240750, "CustomerNotices")]
public sealed class M202612240750_CustomerNotices : Migration
{
    public override void Up()
    {
        Alter.Table("Orders")
            .AddColumn("CustomerEmail").AsString(100).Nullable()
            .AddColumn("CustomerLanguage").AsString(2).NotNullable().WithDefaultValue("ar");
        Alter.Table("MailMessages")
            .AddColumn("IsToCustomer").AsBoolean().NotNullable().WithDefaultValue(false)
            .AddColumn("HeldDate").AsDateTimeOffset().Nullable();
        Create.Table("CustomerNotices")
            .WithColumn("CustomerNoticeId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Kind").AsString(30).NotNullable()
            .WithColumn("Channel").AsString(20).NotNullable()
            .WithColumn("IsOn").AsBoolean().NotNullable()
            // Empty where the text that comes with the application is used.
            .WithColumn("ArabicSubject").AsString(150).Nullable()
            .WithColumn("ArabicText").AsString(2000).Nullable()
            .WithColumn("EnglishSubject").AsString(150).Nullable()
            .WithColumn("EnglishText").AsString(2000).Nullable()
            .WithColumn("InsertDate").AsDateTimeOffset().NotNullable().WithDefault(SystemMethods.CurrentDateTimeOffset)
            .WithColumn("InsertUserId").AsInt32().Nullable()
            .WithColumn("UpdateDate").AsDateTimeOffset().Nullable()
            .WithColumn("UpdateUserId").AsInt32().Nullable();
        Create.UniqueConstraint("UQ_CustomerNotices_Kind_Channel").OnTable("CustomerNotices").Columns("Kind", "Channel");
        Execute.Sql("""
            ALTER TABLE "Orders" ADD CONSTRAINT "CK_Orders_CustomerLanguage" CHECK ("CustomerLanguage" IN ('ar', 'en'));
            DROP INDEX "IX_MailMessages_Waiting";
            CREATE INDEX "IX_MailMessages_Waiting" ON "MailMessages" ("NextTryDate") WHERE "SentDate" IS NULL AND "FailedDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL;
            INSERT INTO "CustomerNotices" ("Kind", "Channel", "IsOn") SELECT 'order.' || kind, 'email', true FROM unnest(ARRAY[
                'confirmed', 'cancelled', 'partCancelled', 'shipped', 'partShipped', 'delivered', 'returnRequested', 'returnApproved', 'returnRefused', 'refundApproved', 'refundCompleted']) AS kind;
            """);
    }

    public override void Down()
    {
        Delete.Table("CustomerNotices");
        Execute.Sql("""
            DROP INDEX "IX_MailMessages_Waiting";
            CREATE INDEX "IX_MailMessages_Waiting" ON "MailMessages" ("NextTryDate") WHERE "SentDate" IS NULL AND "FailedDate" IS NULL AND "CancelledDate" IS NULL;
            """);
        Delete.Column("IsToCustomer").Column("HeldDate").FromTable("MailMessages");
        Delete.Column("CustomerEmail").Column("CustomerLanguage").FromTable("Orders");
    }
}
