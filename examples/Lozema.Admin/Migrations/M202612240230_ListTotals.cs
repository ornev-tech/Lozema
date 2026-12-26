using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The stock of a product over all warehouses and the number of lines of an order, ready to sort and filter by. "WarehouseStock" and
/// "OrderLines" stay the only places where these are written: the database itself carries every change over, in the same transaction,
/// so they cannot differ. Every product and every order has its row from the start. Before, a list in the order of these values added
/// up all rows of the other table each time.
/// </summary>
[Migration(202612240230, "List totals")]
public sealed class M202612240230_ListTotals : Migration
{
    public override void Up() => Execute.Sql("""
        LOCK TABLE "Products", "WarehouseStock", "Orders", "OrderLines" IN SHARE ROW EXCLUSIVE MODE;

        CREATE TABLE "ProductStock" (
            "ProductId" integer NOT NULL CONSTRAINT "PK_ProductStock" PRIMARY KEY CONSTRAINT "FK_ProductStock_Products" REFERENCES "Products" ("ProductId") ON DELETE CASCADE,
            "OnHand" bigint NOT NULL DEFAULT 0,
            "Reserved" bigint NOT NULL DEFAULT 0);
        INSERT INTO "ProductStock" SELECT "ProductId", COALESCE(sum(s."OnHand"), 0), COALESCE(sum(s."Reserved"), 0)
            FROM "Products" LEFT JOIN "WarehouseStock" s USING ("ProductId") GROUP BY "ProductId";
        CREATE INDEX "IX_ProductStock_Available" ON "ProductStock" (("OnHand" - "Reserved"), "ProductId");

        CREATE TABLE "OrderSizes" (
            "OrderId" integer NOT NULL CONSTRAINT "PK_OrderSizes" PRIMARY KEY CONSTRAINT "FK_OrderSizes_Orders" REFERENCES "Orders" ("OrderId") ON DELETE CASCADE,
            "Lines" integer NOT NULL DEFAULT 0);
        INSERT INTO "OrderSizes" SELECT "OrderId", count(l."OrderLineId") FROM "Orders" LEFT JOIN "OrderLines" l USING ("OrderId") GROUP BY "OrderId";
        CREATE INDEX "IX_OrderSizes_Lines" ON "OrderSizes" ("Lines", "OrderId");

        CREATE FUNCTION lozema_product_begins() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            INSERT INTO "ProductStock" ("ProductId") VALUES (NEW."ProductId");
            RETURN NULL;
        END $$;
        CREATE FUNCTION lozema_order_begins() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            INSERT INTO "OrderSizes" ("OrderId") VALUES (NEW."OrderId");
            RETURN NULL;
        END $$;

        -- A product or an order that is deleted takes both of its tables with it, so there may be nothing left to change.
        CREATE FUNCTION lozema_add_up_stock() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP <> 'INSERT' THEN
                UPDATE "ProductStock" SET "OnHand" = "OnHand" - OLD."OnHand", "Reserved" = "Reserved" - OLD."Reserved" WHERE "ProductId" = OLD."ProductId";
            END IF;
            IF TG_OP <> 'DELETE' THEN
                UPDATE "ProductStock" SET "OnHand" = "OnHand" + NEW."OnHand", "Reserved" = "Reserved" + NEW."Reserved" WHERE "ProductId" = NEW."ProductId";
            END IF;
            RETURN NULL;
        END $$;
        CREATE FUNCTION lozema_count_lines() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP <> 'INSERT' THEN
                UPDATE "OrderSizes" SET "Lines" = "Lines" - 1 WHERE "OrderId" = OLD."OrderId";
            END IF;
            IF TG_OP <> 'DELETE' THEN
                UPDATE "OrderSizes" SET "Lines" = "Lines" + 1 WHERE "OrderId" = NEW."OrderId";
            END IF;
            RETURN NULL;
        END $$;

        CREATE TRIGGER "TR_Products_Begin" AFTER INSERT ON "Products" FOR EACH ROW EXECUTE FUNCTION lozema_product_begins();
        CREATE TRIGGER "TR_Orders_Begin" AFTER INSERT ON "Orders" FOR EACH ROW EXECUTE FUNCTION lozema_order_begins();
        CREATE TRIGGER "TR_WarehouseStock_Total" AFTER INSERT OR UPDATE OR DELETE ON "WarehouseStock" FOR EACH ROW EXECUTE FUNCTION lozema_add_up_stock();
        CREATE TRIGGER "TR_OrderLines_Total" AFTER INSERT OR DELETE OR UPDATE OF "OrderId" ON "OrderLines" FOR EACH ROW EXECUTE FUNCTION lozema_count_lines();
        """);

    public override void Down() => Execute.Sql("""
        DROP TRIGGER "TR_OrderLines_Total" ON "OrderLines";
        DROP TRIGGER "TR_WarehouseStock_Total" ON "WarehouseStock";
        DROP TRIGGER "TR_Orders_Begin" ON "Orders";
        DROP TRIGGER "TR_Products_Begin" ON "Products";
        DROP FUNCTION lozema_count_lines();
        DROP FUNCTION lozema_add_up_stock();
        DROP FUNCTION lozema_order_begins();
        DROP FUNCTION lozema_product_begins();
        DROP TABLE "OrderSizes";
        DROP TABLE "ProductStock";
        """);
}
