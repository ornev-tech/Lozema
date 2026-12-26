using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>New versions of modules and of the application itself: what is known about them, and everything that was changed.</summary>
[Migration(202612240510, "Updates")]
public sealed class M202612240510_Updates : Migration
{
    public override void Up()
    {
        Alter.Table("Modules")
            // The change of its version that runs now. The module stands still until that has ended.
            .AddColumn("UpdateId").AsInt32().Nullable()
            .AddColumn("Channel").AsString(20).NotNullable().WithDefaultValue("Stable")
            .AddColumn("IsAutomatic").AsBoolean().NotNullable().WithDefaultValue(false);
        // Without a key to Modules, because the history stays when a module is removed.
        Create.Table("Updates")
            .WithColumn("UpdateId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Target").AsString(40).NotNullable().Indexed("IX_Updates_Target")
            .WithColumn("Kind").AsString(20).NotNullable()
            .WithColumn("FromVersion").AsString(100).Nullable()
            .WithColumn("ToVersion").AsString(100).NotNullable()
            .WithColumn("Status").AsString(20).NotNullable()
            .WithColumn("Step").AsString(20).NotNullable()
            .WithColumn("Problem").AsCustom("text").Nullable()
            .WithColumn("IsAutomatic").AsBoolean().NotNullable()
            .WithColumn("StartedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("EndedDate").AsDateTimeOffset().Nullable()
            .WithColumn("UserId").AsInt32().Nullable()
            .WithColumn("HasCopy").AsBoolean().NotNullable().WithDefaultValue(false)
            .WithColumn("Fingerprint").AsCustom("text").Nullable();
        Create.Table("ReleaseLists")
            .WithColumn("Source").AsString(100).NotNullable().PrimaryKey()
            .WithColumn("Created").AsDateTimeOffset().Nullable()
            .WithColumn("Content").AsCustom("bytea").Nullable()
            .WithColumn("CheckedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("Problem").AsCustom("text").Nullable();
    }

    public override void Down()
    {
        Delete.Table("ReleaseLists");
        Delete.Table("Updates");
        foreach (var column in new[] { "UpdateId", "Channel", "IsAutomatic" })
            Delete.Column(column).FromTable("Modules");
    }
}
