using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>LZ-ADM-15. When each background job ran, and what came of it. A run without an end is running, or its server stopped.</summary>
[Migration(202612240400, "JobRuns")]
public sealed class M202612240400_JobRuns : Migration
{
    public override void Up()
    {
        Create.Table("JobRuns")
            .WithColumn("JobRunId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("JobKey").AsString(50).NotNullable()
            .WithColumn("StartedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("EndedDate").AsDateTimeOffset().Nullable()
            .WithColumn("Failed").AsBoolean().NotNullable().WithDefaultValue(false)
            .WithColumn("Handled").AsInt32().Nullable()
            .WithColumn("Error").AsString(500).Nullable()
            .WithColumn("UserId").AsInt32().Nullable().ForeignKey("FK_JobRuns_Users", "Users", "UserId");
        Create.Index("IX_JobRuns_JobKey").OnTable("JobRuns").OnColumn("JobKey").Ascending().OnColumn("JobRunId").Descending();
    }

    public override void Down() => Delete.Table("JobRuns");
}
