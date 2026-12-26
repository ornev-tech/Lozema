using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>Where people are signed in, so that a session can be ended from the server.</summary>
[Migration(202612230900, "Sessions")]
public sealed class M202612230900_Sessions : Migration
{
    public override void Up()
    {
        Create.Table("Sessions")
            .WithColumn("SessionId").AsString(32).NotNullable().PrimaryKey()
            .WithColumn("UserId").AsInt32().NotNullable().ForeignKey("FK_Sessions_UserId", "Users", "UserId").OnDelete(System.Data.Rule.Cascade).Indexed("IX_Sessions_UserId")
            .WithColumn("CreatedDate").AsDateTimeOffset().NotNullable().Indexed("IX_Sessions_CreatedDate")
            .WithColumn("LastSeenDate").AsDateTimeOffset().NotNullable()
            .WithColumn("EndedDate").AsDateTimeOffset().Nullable()
            .WithColumn("EndReason").AsInt32().Nullable()
            .WithColumn("Method").AsString(50).Nullable()
            .WithColumn("IPAddress").AsString(64).Nullable()
            .WithColumn("UserAgent").AsString(300).Nullable();
    }

    public override void Down() => Delete.Table("Sessions");
}
