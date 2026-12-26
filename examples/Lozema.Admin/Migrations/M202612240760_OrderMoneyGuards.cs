using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Closes three gaps in the guards of M202612240710_OrderMoney. Adjustments that add up to more than the order let more go back than was
/// paid. A unit of a line could be adjusted twice. And a line could still be added to an order whose money had begun, which spreads the
/// tax of an order from before anew.
/// </summary>
/// <remarks>Changes no stored row. Only what is written from now on is checked.</remarks>
[Migration(202612240760, "Order money guards")]
public sealed class M202612240760_OrderMoneyGuards : Migration
{
    public override void Up()
    {
        Execute.Sql(Fit("GREATEST(0, paid - GREATEST(0, agreed))"));
        Execute.Sql("""
            CREATE FUNCTION lozema_adjusted_once() RETURNS trigger LANGUAGE plpgsql AS $$
            DECLARE ordered integer; belongs integer;
            BEGIN
                SELECT "OrderId" INTO belongs FROM "OrderAdjustments" WHERE "AdjustmentId" = NEW."AdjustmentId";
                -- Two at once wait for each other here.
                PERFORM 1 FROM "Orders" WHERE "OrderId" = belongs FOR UPDATE;
                SELECT "Quantity" INTO ordered FROM "OrderLines" WHERE "OrderLineId" = NEW."OrderLineId" AND "OrderId" = belongs;
                IF ordered IS NULL OR (SELECT sum("Quantity") FROM "OrderAdjustmentLines" WHERE "OrderLineId" = NEW."OrderLineId") > ordered THEN
                    RAISE EXCEPTION 'The line % would be adjusted for more than was ordered.', NEW."OrderLineId" USING ERRCODE = 'check_violation';
                END IF;
                RETURN NULL;
            END $$;
            CREATE TRIGGER "TR_OrderAdjustmentLines_Once" AFTER INSERT ON "OrderAdjustmentLines" FOR EACH ROW EXECUTE FUNCTION lozema_adjusted_once();

            CREATE FUNCTION lozema_order_line_joins() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                IF EXISTS (SELECT 1 FROM "Orders" WHERE "OrderId" = NEW."OrderId" AND "Status" <> 'new')
                    AND (TG_OP = 'UPDATE' OR EXISTS (SELECT 1 FROM "OrderPayments" WHERE "OrderId" = NEW."OrderId") OR EXISTS (SELECT 1 FROM "OrderAdjustments" WHERE "OrderId" = NEW."OrderId")) THEN
                    RAISE EXCEPTION 'No line joins a confirmed order.' USING ERRCODE = 'insufficient_privilege';
                END IF;
                RETURN NEW;
            END $$;
            CREATE TRIGGER "TR_OrderLines_Joins" BEFORE INSERT OR UPDATE OF "OrderId" ON "OrderLines" FOR EACH ROW EXECUTE FUNCTION lozema_order_line_joins();
            """);
    }

    public override void Down()
    {
        Execute.Sql("""
            DROP TRIGGER "TR_OrderLines_Joins" ON "OrderLines";
            DROP TRIGGER "TR_OrderAdjustmentLines_Once" ON "OrderAdjustmentLines";
            DROP FUNCTION lozema_order_line_joins();
            DROP FUNCTION lozema_adjusted_once();
            """);
        Execute.Sql(Fit("GREATEST(0, paid - agreed)"));
    }

    /// <summary>The function of M202612240710_OrderMoney, with the most that may go back.</summary>
    private static string Fit(string most) => $"""
        CREATE OR REPLACE FUNCTION lozema_refunds_fit() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE agreed numeric; paid numeric; back numeric;
        BEGIN
            SELECT "Total" INTO agreed FROM "Orders" WHERE "OrderId" = NEW."OrderId" FOR UPDATE;
            agreed := agreed - (SELECT COALESCE(sum("Amount"), 0) FROM "OrderAdjustments" WHERE "OrderId" = NEW."OrderId");
            paid := (SELECT COALESCE(sum("Amount"), 0) FROM "OrderPayments" WHERE "OrderId" = NEW."OrderId");
            back := (SELECT COALESCE(sum("Amount"), 0) FROM "OrderRefunds" WHERE "OrderId" = NEW."OrderId" AND "Status" <> 'refused');
            IF paid < 0 OR back > {most} THEN
                RAISE EXCEPTION 'The refunds of order % would be more than the customer is owed.', NEW."OrderId" USING ERRCODE = 'check_violation';
            END IF;
            RETURN NULL;
        END $$;
        """;
}
