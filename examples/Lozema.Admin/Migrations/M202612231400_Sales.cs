using FluentMigrator;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Migrations;

/// <summary>
/// Categories, products and orders, with the fields that the approved product and order pages show today and no others. The fields
/// that the product page marks as proposed wait for the owner, and get a migration of their own.
/// </summary>
[Migration(202612231400, "Sales")]
public sealed class M202612231400_Sales : Migration
{
    // The migration library writes the name as it is, and this one needs quotes.
    private const string Arabic = $"\"{ArabicSearch.Collation}\"";

    private static readonly (string Table, string Column)[] Searched =
        [("Products", "Code"), ("Products", "ArabicName"), ("Products", "EnglishName"), ("Orders", "CustomerName")];

    public override void Up()
    {
        Create.Table("Categories")
            .WithColumn("CategoryId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("ArabicName").AsString(100, Arabic).NotNullable().Unique("UQ_Categories_ArabicName")
            .WithColumn("EnglishName").AsString(100, Arabic).Nullable()
            .WithAuthorAndTime();

        Create.Table("Products")
            .WithColumn("ProductId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("Code").AsString(12).NotNullable().Unique("UQ_Products_Code")
            .WithColumn("ArabicName").AsString(200, Arabic).NotNullable()
            .WithColumn("EnglishName").AsString(200, Arabic).Nullable()
            .WithColumn("CategoryId").AsInt32().NotNullable().ForeignKey("FK_Products_Categories", "Categories", "CategoryId").Indexed("IX_Products_CategoryId")
            .WithColumn("Status").AsString(10).NotNullable().WithDefaultValue("draft")
            .WithColumn("Price").AsDecimal(12, 2).NotNullable()
            .WithColumn("Cost").AsDecimal(12, 2).Nullable()
            .WithColumn("TaxRate").AsInt16().NotNullable().WithDefaultValue(15)
            .WithColumn("Stock").AsInt32().NotNullable().WithDefaultValue(0)
            .WithColumn("LowStockLimit").AsInt32().Nullable()
            .WithColumn("AvailableSince").AsDate().Nullable()
            .WithColumn("Note").AsString(300).Nullable()
            .WithColumn("Version").AsInt32().NotNullable().WithDefaultValue(1)
            .WithAuthorAndTime();
        Check("Products", "Code", """ "Code" ~ '^[A-Z]{2}-[0-9]{3,6}$' """);
        Check("Products", "Status", """ "Status" IN ('draft', 'active', 'stopped') """);
        Check("Products", "Amounts", """ "Price" > 0 AND "Cost" >= 0 AND "TaxRate" IN (0, 15) AND "Stock" >= 0 AND "LowStockLimit" >= 0 """);

        // The number of an order is its key. It starts with five digits, as on the approved page.
        Create.Table("Orders")
            .WithColumn("OrderId").AsInt32().NotNullable().PrimaryKey().Identity()
            .WithColumn("CustomerName").AsString(200, Arabic).NotNullable()
            .WithColumn("OrderDate").AsDateTimeOffset().NotNullable().Indexed("IX_Orders_OrderDate")
            .WithColumn("Status").AsString(10).NotNullable().WithDefaultValue("new").Indexed("IX_Orders_Status")
            .WithColumn("Payment").AsString(10).NotNullable()
            .WithColumn("Total").AsDecimal(14, 2).NotNullable()
            .WithColumn("Version").AsInt32().NotNullable().WithDefaultValue(1)
            .WithAuthorAndTime();
        Execute.Sql("""ALTER TABLE "Orders" ALTER COLUMN "OrderId" RESTART WITH 10241""");
        Check("Orders", "Status", """ "Status" IN ('new', 'packing', 'shipped', 'done', 'cancelled') """);
        Check("Orders", "Payment", """ "Payment" IN ('card', 'transfer', 'cash') """);
        Check("Orders", "Total", """ "Total" >= 0 """);

        // A line stays when its product is deleted: past orders do not change.
        Create.Table("OrderLines")
            .WithColumn("OrderLineId").AsInt64().NotNullable().PrimaryKey().Identity()
            .WithColumn("OrderId").AsInt32().NotNullable().ForeignKey("FK_OrderLines_Orders", "Orders", "OrderId").Indexed("IX_OrderLines_OrderId")
            .WithColumn("ProductId").AsInt32().Nullable().ForeignKey("FK_OrderLines_Products", "Products", "ProductId").OnDelete(System.Data.Rule.SetNull)
                .Indexed("IX_OrderLines_ProductId")
            .WithColumn("Quantity").AsInt32().NotNullable()
            .WithColumn("Price").AsDecimal(12, 2).NotNullable();
        Check("OrderLines", "Amounts", """ "Quantity" > 0 AND "Price" >= 0 """);

        foreach (var (table, column) in Searched)
            Execute.Sql($"""CREATE INDEX "IX_{table}_{column}_Search" ON "{table}" USING gin ({ArabicSearch.TextFunction}("{column}") gin_trgm_ops)""");

        // Counted by the database, so a change that does not come through the services is noticed too.
        Execute.Sql("""
            CREATE FUNCTION lozema_next_version() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN NEW."Version" := OLD."Version" + 1; RETURN NEW; END $$;
            CREATE TRIGGER "TR_Products_Version" BEFORE UPDATE ON "Products" FOR EACH ROW EXECUTE FUNCTION lozema_next_version();
            CREATE TRIGGER "TR_Orders_Version" BEFORE UPDATE ON "Orders" FOR EACH ROW EXECUTE FUNCTION lozema_next_version();
            """);
    }

    public override void Down()
    {
        foreach (var table in new[] { "OrderLines", "Orders", "Products", "Categories" })
            Delete.Table(table);
        Execute.Sql("DROP FUNCTION lozema_next_version()");
    }

    private void Check(string table, string name, string rule) =>
        Execute.Sql($"""ALTER TABLE "{table}" ADD CONSTRAINT "CK_{table}_{name}" CHECK ({rule.Trim()})""");
}
