using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// CX-05. The views that stand first for a person. A table of their own, because a shared view belongs to everyone and its star to one person.
/// A view now also keeps the columns, so its content may be longer. The views saved before stay as they are.
/// </summary>
[Migration(202612261900, "FavoriteViews")]
public sealed class M202612261900_FavoriteViews : Migration
{
    public override void Up()
    {
        Create.Table("FavoriteViews")
            .WithColumn("UserId").AsInt32().NotNullable().PrimaryKey("PK_FavoriteViews").ForeignKey("FK_FavoriteViews_Users", "Users", "UserId")
            .WithColumn("SavedViewId").AsInt32().NotNullable().PrimaryKey("PK_FavoriteViews")
                .ForeignKey("FK_FavoriteViews_SavedViews", "SavedViews", "SavedViewId").OnDelete(System.Data.Rule.Cascade).Indexed("IX_FavoriteViews_SavedViewId");
        Alter.Column("Content").OnTable("SavedViews").AsString(4000).NotNullable();
    }

    /// <summary>The longer content stays: cutting it would break the views that need it.</summary>
    public override void Down() => Delete.Table("FavoriteViews");
}
