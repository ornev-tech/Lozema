using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The company that uses the application, so that settings can belong to one. It starts with a general name that the owner changes.
/// People and records do not belong to a company: whether several companies share one installation is not decided.
/// </summary>
[Migration(202612240000, "Companies")]
public sealed class M202612240000_Companies : Migration
{
    private const string Arabic = $"\"{ArabicSearch.Collation}\"";

    public override void Up()
    {
        Create.Table("Companies")
            .WithColumn("CompanyId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("ArabicName").AsString(200, Arabic).NotNullable()
            .WithColumn("EnglishName").AsString(200, Arabic).Nullable()
            .WithAuthorAndTime();
        // The identity gives this row the number 1, which CompanyRow.FirstId names.
        Insert.IntoTable("Companies").Row(new { ArabicName = "منشأتي", EnglishName = "My company", InsertDate = SystemMethods.CurrentDateTimeOffset, InsertUserId = 0 });
    }

    public override void Down() => Delete.Table("Companies");
}
