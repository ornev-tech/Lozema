using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Damaged goods that came back lie in quarantine, for each warehouse. They are no part of "OnHand", so nothing sells or reserves them.
/// Every change of them is a line in the same ledger as the rest of the stock.
/// </summary>
/// <remarks>What was inspected as damaged before this is not brought in: nobody recorded whether those goods still exist.</remarks>
[Migration(202612240700, "Quarantine")]
public sealed class M202612240700_Quarantine : Migration
{
    public override void Up() => Execute.Sql("""
        ALTER TABLE "WarehouseStock" ADD COLUMN "Quarantined" integer NOT NULL DEFAULT 0;
        ALTER TABLE "WarehouseStock" ADD CONSTRAINT "CK_WarehouseStock_Quarantined" CHECK ("Quarantined" >= 0);
        ALTER TABLE "StockMovements" ADD COLUMN "QuarantineChange" integer NOT NULL DEFAULT 0, ADD COLUMN "QuarantineAfter" integer NOT NULL DEFAULT 0;
        ALTER TABLE "StockMovements" DROP CONSTRAINT "CK_StockMovements_Kind", DROP CONSTRAINT "CK_StockMovements_Change";
        ALTER TABLE "StockMovements"
            ADD CONSTRAINT "CK_StockMovements_Kind" CHECK ("Kind" IN ('opening', 'receipt', 'count', 'transfer', 'reserve', 'release', 'shipment', 'return', 'removed', 'quarantine', 'restore', 'scrap')),
            ADD CONSTRAINT "CK_StockMovements_Change" CHECK ("OnHandChange" <> 0 OR "ReservedChange" <> 0 OR "QuarantineChange" <> 0);
        """);

    /// <summary>The ledger keeps every line, so going back is refused once something was in quarantine.</summary>
    public override void Down() => Execute.Sql("""
        ALTER TABLE "StockMovements" DROP CONSTRAINT "CK_StockMovements_Kind", DROP CONSTRAINT "CK_StockMovements_Change";
        ALTER TABLE "StockMovements"
            ADD CONSTRAINT "CK_StockMovements_Kind" CHECK ("Kind" IN ('opening', 'receipt', 'count', 'transfer', 'reserve', 'release', 'shipment', 'return', 'removed')),
            ADD CONSTRAINT "CK_StockMovements_Change" CHECK ("OnHandChange" <> 0 OR "ReservedChange" <> 0);
        ALTER TABLE "StockMovements" DROP COLUMN "QuarantineChange", DROP COLUMN "QuarantineAfter";
        ALTER TABLE "WarehouseStock" DROP COLUMN "Quarantined";
        """);
}
