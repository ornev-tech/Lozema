using System.Text.Json;
using Lozema.Admin.Audit;
using Lozema.Admin.Sales;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>What a product costs is behind a right of its own, on every way to it.</summary>
public sealed class ProductCostTests(AdminServer server)
{
    [Fact]
    public async Task The_cost_is_seen_only_with_its_right()
    {
        using var admin = await server.AdministratorAsync();
        using var plain = await server.PersonAsync(ProductPermissions.Edit, AuditPermissions.Read);
        using var trusted = await server.PersonAsync(ProductPermissions.Edit, ProductPermissions.Cost, AuditPermissions.Read);
        using var pricer = await server.PersonAsync(ProductPermissions.Edit, ProductPermissions.Price);
        var category = (await admin.OkAsync("Sales/Category/Create", new { Entity = new { ArabicName = Unique("فئة") } })).Number("EntityId");
        var product = (await admin.OkAsync("Sales/Product/Create", new { Entity = new { Code = "CO-731001", ArabicName = "منتج له تكلفة", CategoryId = category, Price = 90, Cost = 731.25 } })).Number("EntityId");
        await admin.OkAsync("Sales/Product/Update", new { EntityId = product, Entity = new { Cost = 732.25, Version = 1 } });

        foreach (var (who, sees) in new[] { (plain, false), (trusted, true), (pricer, true) })
        {
            Assert.Equal(sees, (await who.OkAsync("Sales/Product/Retrieve", new { EntityId = product })).GetProperty("Entity").TryGetProperty("Cost", out _));
            var row = Assert.Single((await who.OkAsync("Sales/Product/List", new { ContainsText = "CO-731001", IncludeColumns = (string[])["Cost"] })).List("Entities"));
            Assert.Equal(sees, row.TryGetProperty("Cost", out _));
            using var export = await AdminServer.CallAsync(who.Browser, "/Services/Sales/Product/Export", JsonSerializer.Serialize(new { Format = "csv", TimeZone = "Asia/Riyadh", ContainsText = "CO-731001" }));
            Assert.Equal(sees, (await export.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Contains("732.25", StringComparison.Ordinal));
            var page = await who.Browser.GetStringAsync(new Uri($"/products/{product}", UriKind.Relative), TestContext.Current.CancellationToken);
            Assert.Contains($"\"MaySeeCost\":{(sees ? "true" : "false")}", page, StringComparison.Ordinal);
            Assert.DoesNotContain("732.25", sees ? "" : page, StringComparison.Ordinal);
        }

        // Nobody finds it out by asking which products cost more than a number, or in which order they stand.
        using (var asked = await AdminServer.CallAsync(plain.Browser, "/Services/Sales/Product/List", """{"Criteria":[["Cost"],">",700]}"""))
            Assert.False(asked.IsSuccessStatusCode && (await asked.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Contains("CO-731001", StringComparison.Ordinal));
        using (var equal = await AdminServer.CallAsync(plain.Browser, "/Services/Sales/Product/List", """{"EqualityFilter":{"Cost":732.25}}"""))
            Assert.False(equal.IsSuccessStatusCode && JsonDocument.Parse(await equal.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement.List("Entities").Count == 1);

        // The audit log says that it changed, and from what to what only to those who may know.
        foreach (var (who, sees) in new[] { (plain, false), (trusted, true) })
        {
            var entries = (await who.OkAsync("Audit/AuditEntry/List", new { EqualityFilter = new { RecordType = "Sales.Product", RecordId = $"{product}" } })).ToString();
            Assert.Contains("Cost", entries, StringComparison.Ordinal);
            Assert.Equal(sees, entries.Contains("732.25", StringComparison.Ordinal));
            Assert.Contains("90", entries, StringComparison.Ordinal);
            Assert.Equal(sees ? 1 : 0, (await who.OkAsync("Audit/AuditEntry/List", new { ContainsText = "731.25", EqualityFilter = new { RecordId = $"{product}", Action = "Update" } })).List("Entities").Count);
        }
    }
}
