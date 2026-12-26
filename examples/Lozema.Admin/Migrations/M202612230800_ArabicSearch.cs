using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>Arabic search and Arabic order for the names of people and roles.</summary>
[Migration(202612230800, "ArabicSearch")]
public sealed class M202612230800_ArabicSearch : Migration
{
    private static readonly string[] SearchedColumns = ["DisplayName", "Username", "Email"];

    public override void Up()
    {
        // The owner of a database may add this extension; no superuser is needed.
        Execute.Sql("CREATE EXTENSION IF NOT EXISTS pg_trgm");
        Execute.Sql(ArabicSearch.CreateFunctionsVersion1);
        SetOrder(ArabicSearch.Collation);
        foreach (var column in SearchedColumns)
            Execute.Sql($"""CREATE INDEX "IX_Users_{column}_Search" ON "Users" USING gin (lozema_search_text("{column}") gin_trgm_ops)""");
    }

    /// <summary>The extension stays, because it may have been there before.</summary>
    public override void Down()
    {
        foreach (var column in SearchedColumns)
            Execute.Sql($"""DROP INDEX "IX_Users_{column}_Search" """);
        SetOrder("default");
        Execute.Sql(ArabicSearch.DropFunctionsVersion1);
    }

    private void SetOrder(string collation)
    {
        Execute.Sql($"""ALTER TABLE "Users" ALTER COLUMN "DisplayName" TYPE varchar(100) COLLATE "{collation}" """);
        Execute.Sql($"""ALTER TABLE "Roles" ALTER COLUMN "RoleName" TYPE varchar(100) COLLATE "{collation}" """);
    }
}
