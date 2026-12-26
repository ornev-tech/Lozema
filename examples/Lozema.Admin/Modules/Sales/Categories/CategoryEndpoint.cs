using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>Categories are read whole and searched in the page. There is no deleting: products name their category.</summary>
[Route("Services/Sales/Category/[action]")]
[ConnectionKey(typeof(CategoryRow)), ServiceAuthorize(typeof(CategoryRow))]
public sealed class CategoryEndpoint : ServiceEndpoint
{
    [HttpPost, AuthorizeCreate(typeof(CategoryRow))]
    public Task<SaveResponse> Create(IUnitOfWork uow, SaveRequest<CategoryRow> request, [FromServices] ICategorySaveHandler handler,
        CancellationToken cancellationToken) => handler.CreateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeUpdate(typeof(CategoryRow))]
    public Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<CategoryRow> request, [FromServices] ICategorySaveHandler handler,
        CancellationToken cancellationToken) => handler.UpdateAsync(uow, request, cancellationToken);

    [HttpPost, AuthorizeList(typeof(CategoryRow))]
    public Task<ListResponse<CategoryRow>> List(IDbConnection connection, ListRequest request, [FromServices] ICategoryListHandler handler,
        CancellationToken cancellationToken) => handler.ListAsync(connection, request, cancellationToken);
}

public interface ICategorySaveHandler : ISaveHandlerAsync<CategoryRow>;

public sealed class CategorySaveHandler(IRequestContext context) : VersionedSaveHandler<CategoryRow>(context), ICategorySaveHandler
{
    /// <summary>With more a phone has no room left for the name.</summary>
    public const int MostLevels = 5;

    private sealed class Levels
    {
        public int Above { get; init; }
        public int Below { get; init; }
        public bool IsBelowItself { get; init; }
    }

    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        await base.ValidateRequestAsync(cancellationToken);
        Row.EnglishName = Row.EnglishName.TrimToNull();
        var fields = CategoryRow.Fields;
        if (await Connection.ExistsAsync<CategoryRow>(fields.ArabicName == Row.ArabicName! & fields.CategoryId != (Row.CategoryId ?? 0), cancellationToken))
            throw Refuse("UniqueViolation", nameof(CategoryRow.ArabicName), SalesTexts.CategoryTaken);
        if (Row.ParentId is { } parent && (IsCreate || Old!.ParentId != parent))
            CheckPlace(parent);
    }

    /// <summary>One move at a time: two people could otherwise put two categories below each other.</summary>
    private void CheckPlace(int parent)
    {
        Connection.Execute("""LOCK TABLE "Categories" IN SHARE ROW EXCLUSIVE MODE""");
        if (!Connection.Exists<CategoryRow>(CategoryRow.Fields.CategoryId == parent))
            throw Refuse("NoSuchCategory", nameof(CategoryRow.ParentId), SalesTexts.NoSuchCategory);
        var levels = Connection.Query<Levels>("""
            WITH RECURSIVE above AS (
                SELECT "CategoryId", "ParentId", 1 AS level FROM "Categories" WHERE "CategoryId" = @parent
                UNION ALL SELECT c."CategoryId", c."ParentId", a.level + 1 FROM "Categories" c JOIN above a ON c."CategoryId" = a."ParentId"),
            below AS (
                SELECT "CategoryId", 1 AS level FROM "Categories" WHERE "CategoryId" = @id
                UNION ALL SELECT c."CategoryId", b.level + 1 FROM "Categories" c JOIN below b ON c."ParentId" = b."CategoryId")
            SELECT (SELECT max(level) FROM above) AS "Above", COALESCE((SELECT max(level) FROM below), 1) AS "Below",
                EXISTS (SELECT 1 FROM above WHERE "CategoryId" = @id) AS "IsBelowItself"
            """, new { parent, id = Row.CategoryId ?? 0 }).Single();
        if (levels.IsBelowItself)
            throw Refuse("BelowItself", nameof(CategoryRow.ParentId), SalesTexts.CategoryBelowItself);
        if (levels.Above + levels.Below > MostLevels)
            throw Refuse("TooManyLevels", nameof(CategoryRow.ParentId), SalesTexts.TooManyLevels, MostLevels);
    }

    private ValidationError Refuse(string code, string field, LocalText text, params object[] values) =>
        new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(Localizer), values));
}

public interface ICategoryListHandler : IListHandlerAsync<CategoryRow>;

public sealed class CategoryListHandler(IRequestContext context) : SearchListHandler<CategoryRow>(context), ICategoryListHandler;
