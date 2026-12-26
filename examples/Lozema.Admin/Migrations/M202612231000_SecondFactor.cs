using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>The second step of signing in: one encrypted secret for each person, and recovery codes of which only a hash is kept.</summary>
[Migration(202612231000, "SecondFactor")]
public sealed class M202612231000_SecondFactor : Migration
{
    public override void Up()
    {
        Create.Table("SecondFactors")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey().ForeignKey("FK_SecondFactors_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("ProtectedSecret").AsString(1000).NotNullable()
            .WithColumn("CreatedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("ConfirmedDate").AsDateTimeOffset().Nullable()
            .WithColumn("LastUsedStep").AsInt64().NotNullable().WithDefaultValue(0);

        Create.Table("RecoveryCodes")
            .WithColumn("RecoveryCodeId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_RecoveryCodes_UserId", "SecondFactors", "UserId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("CodeHash").AsString(64).NotNullable()
            .WithColumn("UsedDate").AsDateTimeOffset().Nullable();
        Create.UniqueConstraint("UQ_RecoveryCodes_UserId_CodeHash").OnTable("RecoveryCodes").Columns("UserId", "CodeHash");
    }

    public override void Down()
    {
        Delete.Table("RecoveryCodes");
        Delete.Table("SecondFactors");
    }
}
