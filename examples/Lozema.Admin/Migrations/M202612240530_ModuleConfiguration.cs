using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>The signed values that a publisher gives the features of its modules. Empty where no publisher manages the installation.</summary>
[Migration(202612240530, "Module configuration")]
public sealed class M202612240530_ModuleConfiguration : Migration
{
    private const int Name = 100;

    public override void Up()
    {
        // Every version stays, as the history. The key and the installation belong to it: under a new key the versions begin again.
        Create.Table("ModuleConfigurations")
            .WithColumn("Publisher").AsString(Name).NotNullable().PrimaryKey()
            .WithColumn("KeyId").AsString(16).NotNullable().PrimaryKey()
            .WithColumn("Installation").AsString(Name).NotNullable().PrimaryKey()
            .WithColumn("Version").AsInt64().NotNullable().PrimaryKey()
            .WithColumn("Content").AsCustom("bytea").NotNullable()
            .WithColumn("ReceivedDate").AsDateTimeOffset().NotNullable();
        Create.Table("ModuleManagement")
            .WithColumn("Publisher").AsString(Name).NotNullable().PrimaryKey()
            .WithColumn("CheckedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("Problem").AsCustom("text").Nullable();
    }

    public override void Down()
    {
        Delete.Table("ModuleManagement");
        Delete.Table("ModuleConfigurations");
    }
}
