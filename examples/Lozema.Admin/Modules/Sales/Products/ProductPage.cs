using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Inventory;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>What the script of the page needs to know of the server, in the language of the reader.</summary>
public sealed class ProductPageModel
{
    /// <summary>Null in the list and for a new product.</summary>
    public int? ProductId { get; init; }
    public string? Name { get; init; }
    public required IReadOnlyDictionary<string, string> Statuses { get; init; }
    public required IReadOnlyDictionary<string, string> StockStates { get; init; }
    /// <summary>The page hides what the reader may not do. The service refuses it in any case.</summary>
    public bool MayEdit { get; init; }
    public bool MayPrice { get; init; }
    public bool MaySeeCost { get; init; }
    public bool MayStock { get; init; }
    public bool MaySeeMovements { get; init; }
    public bool MayDelete { get; init; }
    /// <summary>Only for the list.</summary>
    public SavedViewsResponse? Views { get; init; }
    /// <summary>What a column of an imported file can fill. Only for the list, and null for those who may not edit.</summary>
    public IReadOnlyList<ProductImportField>? ImportFields { get; init; }
    /// <summary>What the history needs to name its entries. Null for a new product, and for those who may not read the audit log.</summary>
    public AuditNames? History { get; init; }
}

[PageAuthorize(ProductPermissions.View)]
public sealed class ProductPage(ITextLocalizer texts, IPermissionService permissions, ISqlConnections connections, AuditNamesReader names, SavedViews views, ProductImport import) : Controller
{
    private const string EditorView = "~/Modules/Sales/Products/ProductPage.cshtml";

    [HttpGet("~/products")]
    public IActionResult Index() => View("~/Modules/Sales/Products/ProductsPage.cshtml", Model(views: views.Read(User, "products")));

    /// <summary>For those who may add one: a product has a price from the start.</summary>
    [HttpGet("~/products/new"), PageAuthorize(ProductPermissions.Edit + "&" + ProductPermissions.Price)]
    public IActionResult Add() => View(EditorView, Model());

    /// <summary>For those who may change it. Others see the product in the list.</summary>
    [HttpGet("~/products/{id:int}"), PageAuthorize(ProductPermissions.Edit)]
    public IActionResult Edit(int id)
    {
        using var connection = connections.NewFor<ProductRow>();
        var product = connection.TryById<ProductRow>(id, query => query.Select(ProductRow.Fields.ProductId, ProductRow.Fields.ArabicName, ProductRow.Fields.EnglishName));
        return product is null ? NotFound() : View(EditorView, Model(product));
    }

    /// <summary>What an import file looks like.</summary>
    [HttpGet("~/products/import-sample"), PageAuthorize(ProductPermissions.Edit)]
    public IActionResult Sample()
    {
        using var connection = connections.NewFor<ProductRow>();
        return File(import.Sample(connection), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "products-sample.xlsx");
    }

    private ProductPageModel Model(ProductRow? product = null, SavedViewsResponse? views = null) => new()
    {
        ProductId = product?.ProductId,
        Name = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? product?.EnglishName ?? product?.ArabicName : product?.ArabicName,
        Statuses = EnumNames.Of(typeof(ProductStatus), texts),
        StockStates = EnumNames.Of(typeof(StockStates), texts),
        Views = views,
        ImportFields = views is not null && permissions.HasPermission(ProductPermissions.Edit) ? import.Fields() : null,
        MayEdit = permissions.HasPermission(ProductPermissions.Edit),
        MayPrice = permissions.HasPermission(ProductPermissions.Price),
        MaySeeCost = permissions.HasPermission(ProductPermissions.Cost),
        MayStock = permissions.HasPermission(ProductPermissions.Stock),
        MaySeeMovements = permissions.HasPermission(InventoryPermissions.View),
        MayDelete = permissions.HasPermission(ProductPermissions.Delete),
        History = product is not null && permissions.HasPermission(AuditPermissions.Read) ? names.Read() : null,
    };
}
