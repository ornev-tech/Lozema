using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Marks;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

[Route("Services/Sales/Product/[action]")]
[ConnectionKey(typeof(ProductRow)), ServiceAuthorize(typeof(ProductRow))]
public sealed class ProductEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(ProductRow))]
    public Task<SaveResponse> Create(IUnitOfWork uow, SaveRequest<ProductRow> request, [FromServices] IProductSaveHandler handler,
        CancellationToken cancellationToken) => handler.CreateAsync(uow, request, cancellationToken);

    /// <summary>Needs the Version that the product was read with.</summary>
    [HttpPost, AuthorizeUpdate(typeof(ProductRow))]
    public Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<ProductRow> request, [FromServices] IProductSaveHandler handler,
        CancellationToken cancellationToken) => handler.UpdateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeUpdate(typeof(ProductRow))]
    public Task<ProductStatusResponse> SetStatus(IUnitOfWork uow, ProductStatusRequest request, [FromServices] ProductBulk bulk,
        CancellationToken cancellationToken) => bulk.SetStatusAsync(uow, request, cancellationToken);

    /// <summary>Deletes one product or several.</summary>
    [HttpPost, AuthorizeDelete(typeof(ProductRow))]
    public Task<ProductDeleteResponse> Delete(IUnitOfWork uow, ProductDeleteRequest request, [FromServices] ProductBulk bulk,
        CancellationToken cancellationToken) => bulk.DeleteAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeRetrieve(typeof(ProductRow))]
    public Task<RetrieveResponse<ProductRow>> Retrieve(IDbConnection connection, RetrieveRequest request, [FromServices] IProductRetrieveHandler handler,
        CancellationToken cancellationToken) => handler.RetrieveAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(ProductRow))]
    public Task<ListResponse<ProductRow>> List(IDbConnection connection, ListRequest request, [FromServices] IProductListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(ProductRow))]
    public Task<FileContentResult> Export(IUnitOfWork uow, ExportRequest request, [FromServices] IProductListHandler handler, [FromServices] ListExport export,
        [FromServices] ITextLocalizer texts, [FromServices] IPermissionService permissions, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(export);
        return export.WriteAsync(uow, request, handler, "products", Columns(texts, permissions), cancellationToken);
    }

    [HttpPost, AuthorizeList(typeof(ProductRow))]
    public ExportColumnsResponse ExportColumns(ServiceRequest request, [FromServices] ITextLocalizer texts, [FromServices] IPermissionService permissions) => ListExport.Describe(Columns(texts, permissions));

    private static List<ExportColumn<ProductRow>> Columns(ITextLocalizer texts, IPermissionService permissions)
    {
        var fields = ProductRow.Fields;
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        var (statuses, stocks) = (EnumNames.Of(typeof(ProductStatus), texts), EnumNames.Of(typeof(StockStates), texts));
        return
        [
            new(fields.Code, texts, product => product.Code),
            new(fields.ArabicName, texts, product => product.ArabicName),
            new(fields.EnglishName, texts, product => product.EnglishName),
            new(fields.CategoryId, texts, product => (isEnglish ? product.CategoryEnglishName : null) ?? product.CategoryArabicName),
            new(fields.Status, texts, product => statuses[product.Status!]),
            new(fields.Price, texts, product => product.Price),
            .. permissions.HasPermission(ProductPermissions.Cost) ? [new(fields.Cost, texts, product => product.Cost)] : Array.Empty<ExportColumn<ProductRow>>(),
            new($"{fields.TaxRate.GetTitle(texts)} %", product => product.TaxRate) { Id = nameof(ProductRow.TaxRate) },
            new(fields.Stock, texts, product => product.Stock, isSummed: true),
            new(fields.Reserved, texts, product => product.Reserved, isSummed: true),
            new(fields.Available, texts, product => product.Available, isSummed: true),
            new(fields.LowStockLimit, texts, product => product.LowStockLimit),
            new(fields.StockState, texts, product => stocks[product.StockState!]),
            new(fields.LastChanged, texts, product => product.LastChanged),
        ];
    }

    /// <summary>Reads the file and keeps it for the next request. Nothing is saved.</summary>
    [HttpPost, AuthorizeUpdate(typeof(ProductRow)), RequestSizeLimit(ImportFile.Largest + 100_000)]
    public ProductImportSource ReadImport(IFormFile file, [FromServices] ProductImport import)
    {
        ArgumentNullException.ThrowIfNull(file);
        ArgumentNullException.ThrowIfNull(import);
        using var content = new MemoryStream((int)file.Length);
        file.CopyTo(content);
        return import.Read(content.ToArray());
    }

    /// <summary>Checks the rows, or saves the good ones.</summary>
    [HttpPost, AuthorizeUpdate(typeof(ProductRow))]
    public Task<ProductImportResponse> Import(IUnitOfWork uow, ProductImportRequest request, [FromServices] ProductImport import, CancellationToken cancellationToken) =>
        import.RunAsync(uow, request, cancellationToken);
}

public interface IProductRetrieveHandler : IRetrieveHandlerAsync<ProductRow>;

public sealed class ProductRetrieveHandler(IRequestContext context) : RetrieveRequestHandlerAsync<ProductRow>(context), IProductRetrieveHandler
{
    protected override async Task OnReturnAsync(CancellationToken cancellationToken = default)
    {
        await base.OnReturnAsync(cancellationToken);
        await ProductMarks.AddAsync(Connection, Context.User!, [Row], cancellationToken);
    }
}

public interface IProductListHandler : IListHandlerAsync<ProductRow>;

public sealed class ProductListHandler(IRequestContext context) : SearchListHandler<ProductRow>(context), IProductListHandler
{
    protected override bool HasSearchText => true;

    /// <summary>The marks stand in no column of the products.</summary>
    protected override void ApplyFieldEqualityFilter(SqlQuery query, Field field, object? value)
    {
        ArgumentNullException.ThrowIfNull(query);
        if (ReferenceEquals(field, ProductRow.Fields.Marks))
            query.Where($"""T0."ProductId" IN ({RecordMarks.Marked(SavedViews.IdOf(Context.User!), ProductMarks.Subject, value as string ?? "")})""");
        else
            base.ApplyFieldEqualityFilter(query, field, value);
    }

    protected override async Task OnReturnAsync(CancellationToken cancellationToken = default)
    {
        await base.OnReturnAsync(cancellationToken);
        // A file has no column for them.
        if (Request is not WholeListRequest)
            await ProductMarks.AddAsync(Connection, Context.User!, Response.Entities, cancellationToken);
    }

    protected override IReadOnlyList<Together> AllTogether { get; } =
    [
        new("allStock", ProductRow.AllStock, "\"ProductId\"",
            new Dictionary<string, string>
            {
                [nameof(ProductRow.Stock)] = ProductRow.OnHandIn("allStock"),
                [nameof(ProductRow.Reserved)] = ProductRow.ReservedIn("allStock"),
                [nameof(ProductRow.Available)] = ProductRow.AvailableIn("allStock"),
                [nameof(ProductRow.StockState)] = ProductRow.StockStateOf(ProductRow.AvailableIn("allStock")),
            }, HasEveryRow: true),
    ];
}
