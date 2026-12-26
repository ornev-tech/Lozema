using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>AD-05.4. Invitations to make an account. The link itself is not stored, only its hash, so a copy of the database opens nothing.</summary>
[Migration(202612240310, "Invitations")]
public sealed class M202612240310_Invitations : Migration
{
    public override void Up()
    {
        Create.Table("Invitations")
            .WithColumn("InvitationId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Email").AsString(100).NotNullable()
            .WithColumn("NormalizedEmail").AsString(100).NotNullable()
            .WithColumn("DisplayName").AsString(100, $"\"{ArabicSearch.Collation}\"").NotNullable()
            .WithColumn("Language").AsString(5).NotNullable()
            .WithColumn("TokenHash").AsString(64).NotNullable().Unique("UQ_Invitations_TokenHash")
            .WithColumn("ExpiresDate").AsDateTimeOffset().NotNullable()
            .WithColumn("AcceptedDate").AsDateTimeOffset().Nullable()
            .WithColumn("AcceptedUserId").AsInt32().Nullable().ForeignKey("FK_Invitations_Users", "Users", "UserId")
            .WithColumn("WithdrawnDate").AsDateTimeOffset().Nullable()
            .WithAuthorAndTime();
        // One open invitation for an address. A second one would leave a link that nobody remembers.
        Execute.Sql("""
            CREATE UNIQUE INDEX "UQ_Invitations_Open" ON "Invitations" ("NormalizedEmail") WHERE "AcceptedDate" IS NULL AND "WithdrawnDate" IS NULL
            """);

        // Deleting a role takes it out of open invitations, which then give less and never more.
        Create.Table("InvitationRoles")
            .WithColumn("InvitationId").AsInt32().NotNullable().PrimaryKey("PK_InvitationRoles").ForeignKey("FK_InvitationRoles_Invitations", "Invitations", "InvitationId").OnDelete(System.Data.Rule.Cascade)
            .WithColumn("RoleId").AsInt32().NotNullable().PrimaryKey("PK_InvitationRoles").ForeignKey("FK_InvitationRoles_Roles", "Roles", "RoleId").OnDelete(System.Data.Rule.Cascade)
                .Indexed("IX_InvitationRoles_RoleId");
    }

    public override void Down()
    {
        Delete.Table("InvitationRoles");
        Delete.Table("Invitations");
    }
}
