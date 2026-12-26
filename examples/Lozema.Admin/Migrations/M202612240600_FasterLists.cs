using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// QA-03.1. Lists stay fast with 200,000 rows. The search returns what it returned before, sooner, so no index has to be built again.
/// The new indexes hold the first hundred rows of a sorted list ready. The number of an order, the code of a product and the dates had theirs.
/// Names get none: PostgreSQL then walks through the names in their order to find a searched word, which took 500 ms instead of 130.
/// </summary>
[Migration(202612240600, "FasterLists")]
public sealed class M202612240600_FasterLists : Migration
{
    private static readonly (string Table, string Name, string Sorted)[] Sorted =
    [
        ("Products", "Price", """ "Price" """),
        // As ProductRow.LastChanged writes it.
        ("Products", "LastChanged", """ (COALESCE("UpdateDate", "InsertDate")) """),
        ("Orders", "Total", """ "Total" """),
    ];

    public override void Up()
    {
        Execute.Sql(ArabicSearch.ReplaceTextFunctionVersion2);
        foreach (var (table, name, sorted) in Sorted)
            Execute.Sql($"""CREATE INDEX "IX_{table}_{name}" ON "{table}" ({sorted})""");
    }

    /// <summary>Version 2 of the search text returns the same as version 1, so it may stay. The first search migration drops the function itself.</summary>
    public override void Down()
    {
        foreach (var (table, name, _) in Sorted)
            Execute.Sql($"""DROP INDEX "IX_{table}_{name}" """);
    }
}
