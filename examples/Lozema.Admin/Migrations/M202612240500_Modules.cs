using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Modules that somebody installs while the application runs. Their packages are kept here, so that a new build or a backup has them.
/// The tables of a module are not here: each has a schema of its own, mod_&lt;id&gt;, and its own migrations.
/// </summary>
[Migration(202612240500, "Modules")]
public sealed class M202612240500_Modules : Migration
{
    private const int Id = 40;
    private const int Version = 100;

    public override void Up()
    {
        Create.Table("ModulePackages")
            .WithColumn("ModuleId").AsString(Id).NotNullable().PrimaryKey()
            .WithColumn("Version").AsString(Version).NotNullable().PrimaryKey()
            .WithColumn("Checksum").AsString(64).NotNullable()
            .WithColumn("Publisher").AsString(100).Nullable()
            .WithColumn("Content").AsCustom("bytea").NotNullable()
            .WithColumn("AddedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("AddedUserId").AsInt32().Nullable();
        Create.Table("Modules")
            .WithColumn("ModuleId").AsString(Id).NotNullable().PrimaryKey()
            .WithColumn("Version").AsString(Version).NotNullable()
            .WithColumn("IsActive").AsBoolean().NotNullable()
            .WithColumn("Problem").AsCustom("text").Nullable()
            .WithColumn("InstalledDate").AsDateTimeOffset().NotNullable()
            .WithColumn("InstalledUserId").AsInt32().Nullable()
            .WithColumn("UpdatedDate").AsDateTimeOffset().Nullable()
            .WithColumn("UpdatedUserId").AsInt32().Nullable()
            .WithColumn("CoreEvent").AsInt64().NotNullable().WithDefaultValue(0)
            .WithColumn("ModuleEvent").AsInt64().NotNullable().WithDefaultValue(0)
            .WithColumn("EventTries").AsInt32().NotNullable().WithDefaultValue(0);
        // The package of an installed module cannot go away.
        Create.ForeignKey("FK_Modules_ModulePackages").FromTable("Modules").ForeignColumns("ModuleId", "Version").ToTable("ModulePackages").PrimaryColumns("ModuleId", "Version");
        // Without a key to Modules, because the tables of a removed module can stay.
        Create.Table("ModuleMigrations")
            .WithColumn("ModuleId").AsString(Id).NotNullable().PrimaryKey()
            .WithColumn("Number").AsInt32().NotNullable().PrimaryKey()
            .WithColumn("Name").AsString(60).NotNullable()
            .WithColumn("Checksum").AsString(64).NotNullable()
            .WithColumn("AppliedDate").AsDateTimeOffset().NotNullable();
        Create.Table("ModuleSettings")
            .WithColumn("ModuleId").AsString(Id).NotNullable().PrimaryKey()
            .WithColumn("CompanyId").AsInt32().NotNullable().PrimaryKey().ForeignKey("FK_ModuleSettings_Companies", "Companies", "CompanyId")
            .WithColumn("Key").AsString(100).NotNullable().PrimaryKey()
            .WithColumn("Value").AsCustom("jsonb").NotNullable();
        Create.Table("ModuleEvents")
            .WithColumn("ModuleEventId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("ModuleId").AsString(Id).NotNullable()
            .WithColumn("CompanyId").AsInt32().NotNullable()
            .WithColumn("Name").AsString(150).NotNullable()
            .WithColumn("Data").AsCustom("jsonb").NotNullable()
            .WithColumn("Time").AsDateTimeOffset().NotNullable().WithDefaultValue(RawSql.Insert("clock_timestamp()")).Indexed("IX_ModuleEvents_Time");
    }

    public override void Down()
    {
        foreach (var table in new[] { "ModuleEvents", "ModuleSettings", "ModuleMigrations", "Modules", "ModulePackages" })
            Delete.Table(table);
    }
}
