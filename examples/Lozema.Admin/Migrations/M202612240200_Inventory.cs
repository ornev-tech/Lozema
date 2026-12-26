using System.Data;
using FluentMigrator;
using FluentMigrator.Builders.Create.Table;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The stock rules that the owner decided on 2026-12-23: a confirmed order reserves, a shipment takes from the stock, a return gives
/// back only after it was approved, all of it for each warehouse, and with a ledger of every movement.
/// </summary>
/// <remarks>
/// Nothing is removed. <c>Products.Stock</c> stays as it was and is not read any more; going back writes the quantities into it.
/// An order that was "new" is a draft now: it reserves nothing until somebody confirms it.
/// </remarks>
[Migration(202612240200, "Inventory")]
public sealed class M202612240200_Inventory : Migration
{
    private const string Arabic = $"\"{ArabicSearch.Collation}\"";

    public override void Up()
    {
        Create.Table("Warehouses")
            .WithColumn("WarehouseId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Code").AsString(12).NotNullable().Unique("UQ_Warehouses_Code")
            .WithColumn("ArabicName").AsString(100, Arabic).NotNullable().Unique("UQ_Warehouses_ArabicName")
            .WithColumn("EnglishName").AsString(100, Arabic).Nullable()
            .WithColumn("IsDefault").AsBoolean().NotNullable().WithDefaultValue(false)
            .WithColumn("IsActive").AsInt16().NotNullable().WithDefaultValue(1)
            .WithColumn("Version").AsInt32().NotNullable().WithDefaultValue(1)
            .WithAuthorAndTime();
        Check("Warehouses", "Code", """ "Code" ~ '^[A-Z0-9][A-Z0-9-]{1,11}$' """);
        Check("Warehouses", "Default", """ NOT "IsDefault" OR "IsActive" = 1 """);
        Execute.Sql("""
            CREATE UNIQUE INDEX "UQ_Warehouses_Default" ON "Warehouses" ("IsDefault") WHERE "IsDefault";
            CREATE TRIGGER "TR_Warehouses_Version" BEFORE UPDATE ON "Warehouses" FOR EACH ROW EXECUTE FUNCTION lozema_next_version();
            INSERT INTO "Warehouses" ("Code", "ArabicName", "EnglishName", "IsDefault", "InsertDate", "InsertUserId")
            VALUES ('MAIN', 'المستودع الرئيسي', 'Main warehouse', true, now(), 0);
            """);

        // Available is OnHand - Reserved. The rule below is the last guard against overselling, whatever a program does.
        Create.Table("WarehouseStock")
            .WithColumn("ProductId").AsInt32().NotNullable().PrimaryKey("PK_WarehouseStock").ForeignKey("FK_WarehouseStock_Products", "Products", "ProductId").OnDelete(Rule.Cascade)
            .WithColumn("WarehouseId").AsInt32().NotNullable().PrimaryKey("PK_WarehouseStock").ForeignKey("FK_WarehouseStock_Warehouses", "Warehouses", "WarehouseId").Indexed("IX_WarehouseStock_WarehouseId")
            .WithColumn("OnHand").AsInt32().NotNullable().WithDefaultValue(0)
            .WithColumn("Reserved").AsInt32().NotNullable().WithDefaultValue(0);
        Check("WarehouseStock", "Quantities", """ "Reserved" >= 0 AND "OnHand" >= "Reserved" """);

        // The names are copies from that moment and there is no key to the product, so a movement reads the same after its product is gone.
        Create.Table("StockMovements")
            .WithColumn("MovementId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("Time").AsDateTimeOffset().NotNullable().WithDefaultValue(RawSql.Insert("clock_timestamp()")).Indexed("IX_StockMovements_Time")
            .WithColumn("Kind").AsString(12).NotNullable()
            .WithColumn("ProductId").AsInt32().NotNullable().Indexed("IX_StockMovements_ProductId")
            .WithColumn("ProductCode").AsString(12).NotNullable()
            .WithColumn("ProductName").AsString(200, Arabic).NotNullable()
            .WithColumn("WarehouseId").AsInt32().NotNullable().ForeignKey("FK_StockMovements_Warehouses", "Warehouses", "WarehouseId").Indexed("IX_StockMovements_WarehouseId")
            .WithColumn("OnHandChange").AsInt32().NotNullable()
            .WithColumn("ReservedChange").AsInt32().NotNullable()
            .WithColumn("OnHandAfter").AsInt32().NotNullable()
            .WithColumn("ReservedAfter").AsInt32().NotNullable()
            .WithColumn("OrderId").AsInt32().Nullable().Indexed("IX_StockMovements_OrderId")
            .WithColumn("OrderLineId").AsInt64().Nullable()
            .WithColumn("ShipmentId").AsInt32().Nullable()
            .WithColumn("ReturnId").AsInt32().Nullable()
            .WithColumn("Reason").AsString(300).Nullable()
            .WithColumn("UserId").AsInt32().Nullable()
            .WithColumn("Username").AsString(100).Nullable()
            .WithColumn("RequestId").AsGuid().Nullable();
        Check("StockMovements", "Kind", """ "Kind" IN ('opening', 'receipt', 'count', 'transfer', 'reserve', 'release', 'shipment', 'return', 'removed') """);
        Check("StockMovements", "Change", """ "OnHandChange" <> 0 OR "ReservedChange" <> 0 """);
        foreach (var column in new[] { "ProductCode", "ProductName" })
            Execute.Sql($"""CREATE INDEX "IX_StockMovements_{column}_Search" ON "StockMovements" USING gin ({ArabicSearch.TextFunction}("{column}") gin_trgm_ops)""");
        Execute.Sql("""
            CREATE FUNCTION lozema_stock_movements_stay() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'Stock movements are never changed or removed.' USING ERRCODE = 'insufficient_privilege'; END $$;
            CREATE TRIGGER "TR_StockMovements_Stay" BEFORE UPDATE OR DELETE OR TRUNCATE ON "StockMovements"
            FOR EACH STATEMENT EXECUTE FUNCTION lozema_stock_movements_stay();
            """);

        Execute.Sql("""
            ALTER TABLE "OrderLines" ADD COLUMN "Shipped" int NOT NULL DEFAULT 0, ADD COLUMN "Cancelled" int NOT NULL DEFAULT 0;
            ALTER TABLE "OrderLines" ADD CONSTRAINT "CK_OrderLines_Parts" CHECK ("Shipped" >= 0 AND "Cancelled" >= 0 AND "Shipped" + "Cancelled" <= "Quantity");
            ALTER TABLE "Orders" DROP CONSTRAINT "CK_Orders_Status";
            """);
        Check("Orders", "Status", """ "Status" IN ('new', 'confirmed', 'packing', 'shipped', 'done', 'cancelled') """);

        // What each line holds in each warehouse. WarehouseStock.Reserved is the sum of these.
        Create.Table("Reservations")
            .WithColumn("OrderLineId").AsInt64().NotNullable().PrimaryKey("PK_Reservations").ForeignKey("FK_Reservations_OrderLines", "OrderLines", "OrderLineId")
            .WithColumn("WarehouseId").AsInt32().NotNullable().PrimaryKey("PK_Reservations").ForeignKey("FK_Reservations_Warehouses", "Warehouses", "WarehouseId")
            .WithColumn("Quantity").AsInt32().NotNullable();
        Check("Reservations", "Quantity", """ "Quantity" > 0 """);

        Create.Table("Shipments")
            .WithColumn("ShipmentId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("OrderId").AsInt32().NotNullable().ForeignKey("FK_Shipments_Orders", "Orders", "OrderId").Indexed("IX_Shipments_OrderId")
            .WithColumn("WarehouseId").AsInt32().NotNullable().ForeignKey("FK_Shipments_Warehouses", "Warehouses", "WarehouseId")
            .WithColumn("ShippedDate").AsDateTimeOffset().NotNullable()
            .WithColumn("ShippedUserId").AsInt32().NotNullable()
            .WithColumn("DeliveredDate").AsDateTimeOffset().Nullable()
            .WithColumn("DeliveredUserId").AsInt32().Nullable();
        Parts("ShipmentLines", "ShipmentId", "Shipments");

        Create.Table("Returns")
            .WithColumn("ReturnId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("OrderId").AsInt32().NotNullable().ForeignKey("FK_Returns_Orders", "Orders", "OrderId").Indexed("IX_Returns_OrderId")
            .WithColumn("WarehouseId").AsInt32().NotNullable().ForeignKey("FK_Returns_Warehouses", "Warehouses", "WarehouseId")
            .WithColumn("Status").AsString(10).NotNullable().WithDefaultValue("expected")
            .WithColumn("Reason").AsString(300).Nullable()
            .WithColumn("InsertDate").AsDateTimeOffset().NotNullable()
            .WithColumn("InsertUserId").AsInt32().NotNullable()
            .WithColumn("ReceivedDate").AsDateTimeOffset().Nullable()
            .WithColumn("ReceivedUserId").AsInt32().Nullable()
            .WithColumn("InspectedDate").AsDateTimeOffset().Nullable()
            .WithColumn("InspectedUserId").AsInt32().Nullable()
            // Approved or refused.
            .WithColumn("DecidedDate").AsDateTimeOffset().Nullable()
            .WithColumn("DecidedUserId").AsInt32().Nullable();
        Check("Returns", "Status", """ "Status" IN ('expected', 'received', 'inspected', 'approved', 'refused') """);
        Parts("ReturnLines", "ReturnId", "Returns", table => table.WithColumn("Sellable").AsInt32().Nullable());
        Check("ReturnLines", "Sellable", """ "Sellable" BETWEEN 0 AND "Quantity" """);

        // A request that arrives twice, after a lost answer or a double click, is carried out once.
        Create.Table("HandledRequests")
            .WithColumn("RequestId").AsGuid().NotNullable().PrimaryKey()
            .WithColumn("Action").AsString(50).NotNullable()
            .WithColumn("Content").AsBinary(32).NotNullable()
            .WithColumn("UserId").AsInt32().NotNullable()
            .WithColumn("Time").AsDateTimeOffset().NotNullable().WithDefaultValue(SystemMethods.CurrentDateTimeOffset);

        Execute.Sql(CarryOver);
    }

    /// <summary>
    /// Takes the products and orders from before into the new tables. The stock of a product goes to the default warehouse. Orders in
    /// preparation reserve in the order in which they came, as far as the stock reaches. What was shipped had never been taken from the
    /// stock, so it gets a shipment without a movement. The invented data uses it too.
    /// </summary>
    public const string CarryOver = """
        DO $$
        DECLARE main int := (SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault"); line record; part int;
        BEGIN
            INSERT INTO "WarehouseStock" ("ProductId", "WarehouseId", "OnHand") SELECT "ProductId", main, "Stock" FROM "Products";
            INSERT INTO "StockMovements" ("Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter")
            SELECT 'opening', "ProductId", "Code", "ArabicName", main, "Stock", 0, "Stock", 0 FROM "Products" WHERE "Stock" > 0 ORDER BY "ProductId";

            UPDATE "OrderLines" l SET "Shipped" = CASE o."Status" WHEN 'cancelled' THEN 0 ELSE l."Quantity" END, "Cancelled" = CASE o."Status" WHEN 'cancelled' THEN l."Quantity" ELSE 0 END
            FROM "Orders" o WHERE o."OrderId" = l."OrderId" AND o."Status" IN ('shipped', 'done', 'cancelled');
            INSERT INTO "Shipments" ("OrderId", "WarehouseId", "ShippedDate", "ShippedUserId", "DeliveredDate", "DeliveredUserId")
            SELECT "OrderId", main, COALESCE("UpdateDate", "OrderDate"), COALESCE("UpdateUserId", "InsertUserId"),
                CASE "Status" WHEN 'done' THEN COALESCE("UpdateDate", "OrderDate") END, CASE "Status" WHEN 'done' THEN COALESCE("UpdateUserId", "InsertUserId") END
            FROM "Orders" WHERE "Status" IN ('shipped', 'done') ORDER BY "OrderId";
            INSERT INTO "ShipmentLines" ("ShipmentId", "OrderLineId", "Quantity")
            SELECT s."ShipmentId", l."OrderLineId", l."Quantity" FROM "Shipments" s JOIN "OrderLines" l USING ("OrderId");

            FOR line IN
                SELECT l."OrderLineId", l."OrderId", l."Quantity", p."ProductId", p."Code", p."ArabicName" FROM "OrderLines" l
                JOIN "Orders" o USING ("OrderId") JOIN "Products" p USING ("ProductId")
                WHERE o."Status" IN ('confirmed', 'packing') ORDER BY o."OrderDate", o."OrderId", l."OrderLineId"
            LOOP
                SELECT LEAST(line."Quantity", "OnHand" - "Reserved") INTO part FROM "WarehouseStock" WHERE "ProductId" = line."ProductId" AND "WarehouseId" = main;
                CONTINUE WHEN part <= 0;
                UPDATE "WarehouseStock" SET "Reserved" = "Reserved" + part WHERE "ProductId" = line."ProductId" AND "WarehouseId" = main;
                INSERT INTO "Reservations" ("OrderLineId", "WarehouseId", "Quantity") VALUES (line."OrderLineId", main, part);
                INSERT INTO "StockMovements" ("Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter", "OrderId", "OrderLineId")
                SELECT 'reserve', line."ProductId", line."Code", line."ArabicName", main, 0, part, "OnHand", "Reserved", line."OrderId", line."OrderLineId"
                FROM "WarehouseStock" WHERE "ProductId" = line."ProductId" AND "WarehouseId" = main;
            END LOOP;
        END $$;
        """;

    public override void Down()
    {
        Execute.Sql("""
            UPDATE "Products" p SET "Stock" = COALESCE((SELECT sum(s."OnHand") FROM "WarehouseStock" s WHERE s."ProductId" = p."ProductId"), 0);
            UPDATE "Orders" SET "Status" = 'new' WHERE "Status" = 'confirmed';
            ALTER TABLE "Orders" DROP CONSTRAINT "CK_Orders_Status";
            """);
        Check("Orders", "Status", """ "Status" IN ('new', 'packing', 'shipped', 'done', 'cancelled') """);
        foreach (var table in new[] { "HandledRequests", "ReturnLines", "Returns", "ShipmentLines", "Shipments", "Reservations", "StockMovements", "WarehouseStock", "Warehouses" })
            Delete.Table(table);
        Execute.Sql("""
            DROP FUNCTION lozema_stock_movements_stay();
            ALTER TABLE "OrderLines" DROP COLUMN "Shipped", DROP COLUMN "Cancelled";
            """);
    }

    private void Parts(string name, string key, string parent, Action<ICreateTableWithColumnSyntax>? more = null)
    {
        var table = Create.Table(name)
            .WithColumn(key).AsInt32().NotNullable().PrimaryKey($"PK_{name}").ForeignKey($"FK_{name}_{parent}", parent, key)
            .WithColumn("OrderLineId").AsInt64().NotNullable().PrimaryKey($"PK_{name}").ForeignKey($"FK_{name}_OrderLines", "OrderLines", "OrderLineId").Indexed($"IX_{name}_OrderLineId")
            .WithColumn("Quantity").AsInt32().NotNullable();
        more?.Invoke(table);
        Check(name, "Quantity", """ "Quantity" > 0 """);
    }

    private void Check(string table, string name, string rule) =>
        Execute.Sql($"""ALTER TABLE "{table}" ADD CONSTRAINT "CK_{table}_{name}" CHECK ({rule.Trim()})""");
}
