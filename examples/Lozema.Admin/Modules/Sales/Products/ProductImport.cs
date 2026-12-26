using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Sales;

/// <summary>A field that a column of the file can fill.</summary>
/// <param name="Also">Other names of the column, such as the one in the other language.</param>
public sealed record ProductImportField(string Id, string Title, IReadOnlyList<string> Also, bool Required);

public sealed class ProductImportSource : ServiceResponse
{
    /// <summary>Names the file in the next request.</summary>
    public required string Token { get; init; }
    public required IReadOnlyList<string> Columns { get; init; }
    public required IReadOnlyList<IReadOnlyList<string>> Sample { get; init; }
    public int Rows { get; init; }
}

public sealed class ProductImportRequest : ServiceRequest
{
    public string? Token { get; set; }
    /// <summary>The place of the column for each field, from 0. A field that is not here stays as it is.</summary>
    public Dictionary<string, int?>? Mapping { get; set; }
    /// <summary>Checks every row and saves nothing.</summary>
    public bool IsTest { get; set; }
}

public sealed record ProductImportProblem(int Row, string? Field, string Message);

public sealed class ProductImportResponse : ServiceResponse
{
    public int Added { get; set; }
    public int Updated { get; set; }
    /// <summary>Products that are already as the file says. They are not written again.</summary>
    public int Same { get; set; }
    public int Failed { get; set; }
    /// <summary>The first <see cref="ProductImport.MostProblems"/>.</summary>
    public List<ProductImportProblem> Problems { get; } = [];
}

/// <summary>
/// LZ-GRD-19. Adds and changes products from a file. The code of a product says which one a row means. An empty cell changes nothing,
/// so nobody clears a value by mistake. Every row passes through the same rules, rights and audit log as the product page; a row
/// that is refused does not stop the others.
/// </summary>
public sealed class ProductImport(IProductSaveHandler save, ImportFiles files, IUserAccessor users, IPermissionService permissions, ITextLocalizer texts, ILocalTextRegistry registry)
{
    public const int MostProblems = 100;
    private const int SampleRows = 5;
    private static readonly ProductRow.RowFields fields = ProductRow.Fields;

    /// <summary>What this person may fill, in the order of the file that the export writes.</summary>
    public IReadOnlyList<ProductImportField> Fields()
    {
        var (mayPrice, mayStock) = (permissions.HasPermission(ProductPermissions.Price), permissions.HasPermission(ProductPermissions.Stock));
        IEnumerable<(Field Field, bool May)> all =
        [
            (fields.Code, true), (fields.ArabicName, true), (fields.EnglishName, true), (fields.CategoryId, true), (fields.Status, true),
            (fields.Price, mayPrice), (fields.Cost, mayPrice), (fields.TaxRate, mayPrice), (fields.OpeningStock, mayStock), (fields.LowStockLimit, mayStock), (fields.Note, true),
        ];
        return [.. all.Where(one => one.May).Select(one => new ProductImportField(one.Field.PropertyName!, one.Field.GetTitle(texts), NamesOf(one.Field), ReferenceEquals(one.Field, fields.Code)))];
    }

    private static readonly string[] languages = [LozemaCultures.Arabic, LozemaCultures.English];

    /// <summary>In both languages, and as the export writes the tax.</summary>
    private List<string> NamesOf(Field field)
    {
        var names = TitlesOf(field).Distinct().ToList();
        // An exported file has the goods on hand. For a new product that is the first quantity.
        if (ReferenceEquals(field, fields.OpeningStock))
            names.AddRange(TitlesOf(fields.Stock));
        return ReferenceEquals(field, fields.TaxRate) ? [.. names, .. names.Select(name => $"{name} %")] : names;
    }

    private IEnumerable<string> TitlesOf(Field field) => languages.Select(language => registry.TryGet(language, field.AutoTextKey, false)).OfType<string>().Append(field.GetTitle(texts));

    public ProductImportSource Read(byte[] content)
    {
        var file = ImportFile.Read(content, texts);
        return new() { Token = files.Keep(UserId, file), Columns = file.Columns, Sample = [.. file.Rows.Take(SampleRows).Select(row => row.Cells)], Rows = file.Rows.Count };
    }

    private string UserId => users.User!.GetIdentifier()!;

    public async Task<ProductImportResponse> RunAsync(IUnitOfWork uow, ProductImportRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        var file = files.Find(UserId, request.Token);
        var mapping = Checked(request.Mapping, file.Columns.Count);
        var connection = uow.Connection;
        string CellOf(ImportRow row, Field field) => row.Cell(mapping.TryGetValue(field.PropertyName!, out var column) ? column : null);

        var codes = file.Rows.Select(row => ImportCells.Plain(CellOf(row, fields.Code)).ToUpperInvariant()).ToList();
        // All at once and in one order, so that two imports, or an import and a change of several products, cannot wait for each other.
        connection.Execute("""SELECT 1 FROM "Products" WHERE "Code" = ANY(@codes) ORDER BY "ProductId" FOR UPDATE""", new { codes = codes.Distinct().ToArray() });
        var categories = Categories(connection, file.Rows.Select(row => CellOf(row, fields.CategoryId)));
        var statuses = Statuses(connection, file.Rows.Select(row => CellOf(row, fields.Status)));

        var answer = new ProductImportResponse();
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        connection.Execute("SAVEPOINT whole_import");
        foreach (var (row, code) in file.Rows.Zip(codes))
        {
            connection.Execute("SAVEPOINT one_row");
            try
            {
                if (code.Length == 0)
                    throw Refuse(fields.Code, ImportTexts.Needed);
                if (!seen.TryAdd(code, row.Number))
                    throw Refuse(fields.Code, ImportTexts.TwiceInFile, seen[code]);
                var old = connection.TryFirst<ProductRow>(query => query.SelectTableFields().Select(fields.Stock).Where(new Criteria(fields.Code) == code));
                var entity = new ProductRow();
                foreach (var field in mapping.Keys.Select(name => fields.FindFieldByPropertyName(name)!))
                {
                    var value = ReferenceEquals(field, fields.Code) ? code : ValueOf(field, CellOf(row, field), categories, statuses);
                    if (value is not null && old is not null && ReferenceEquals(field, fields.OpeningStock))
                    {
                        // The goods of a product change only by a movement with a reason, never by a file that may be older than the last sale.
                        if (!Equals(value, old.Stock))
                            throw Refuse(field, SalesTexts.StockNotImported, old.Stock ?? 0);
                        continue;
                    }
                    if (value is not null && (old is null || !Equals(field.AsObject(old), value)))
                        field.AsObject(entity, value);
                }
                if (old is null)
                {
                    await save.CreateAsync(uow, new SaveRequest<ProductRow> { Entity = entity }, cancellationToken);
                    answer.Added++;
                }
                else if (((IRow)entity).IsAnyFieldAssigned)
                {
                    // The product is locked, and only what the file changes is written.
                    await save.UpdateAsync(uow, new SaveRequest<ProductRow> { EntityId = old.ProductId, Entity = entity, IgnoreConcurrencyVersion = true }, cancellationToken);
                    answer.Updated++;
                }
                else
                {
                    answer.Same++;
                }
                connection.Execute("RELEASE SAVEPOINT one_row");
            }
            catch (ValidationError error)
            {
                connection.Execute("ROLLBACK TO SAVEPOINT one_row");
                answer.Failed++;
                if (answer.Problems.Count < MostProblems)
                    answer.Problems.Add(new(row.Number, error.Arguments, error.Message));
            }
        }
        // A check does everything that saving does, so it cannot promise what saving would refuse.
        if (request.IsTest)
            connection.Execute("ROLLBACK TO SAVEPOINT whole_import");
        else
            files.Forget(UserId);
        return answer;
    }

    private Dictionary<string, int> Checked(Dictionary<string, int?>? mapping, int columns)
    {
        var chosen = (mapping ?? []).Where(one => one.Value is not null).ToDictionary(one => one.Key, one => one.Value!.Value);
        var allowed = Fields();
        if (chosen.Keys.Any(name => allowed.All(field => field.Id != name)))
            throw new ValidationError("AccessDenied", "Mapping", ProductTexts.NoRight.ToString(texts));
        if (allowed.Any(field => field.Required && !chosen.ContainsKey(field.Id)) || chosen.Values.Any(at => at < 0 || at >= columns) || chosen.Values.Distinct().Count() != chosen.Count)
            throw new ValidationError("InvalidMapping", "Mapping", "Each field takes one column of its own, and the code needs one.");
        return chosen;
    }

    /// <summary>Null for an empty cell.</summary>
    private object? ValueOf(Field field, string cell, Dictionary<string, int> categories, Dictionary<string, string> statuses)
    {
        if (cell.Length == 0)
            return null;
        if (ReferenceEquals(field, fields.CategoryId))
            return categories.TryGetValue(cell, out var category) ? category : throw Refuse(field, SalesTexts.NoSuchCategory);
        if (ReferenceEquals(field, fields.Status))
            return statuses.TryGetValue(cell, out var status) ? status : throw Refuse(field, ImportTexts.UnknownStatus, string.Join(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar" ? "، " : ", ", EnumNames.Of(typeof(ProductStatus), texts).Values));
        if (field is StringField)
            return cell.Length <= field.Size ? cell : throw Refuse(field, ImportTexts.TooLong, field.Size);
        if (ReferenceEquals(field, fields.TaxRate) && languages.Any(language => registry.TryGet(language, ProductTexts.Exempt.Key, false) == cell))
            return (short)0;
        var number = ImportCells.Number(cell) ?? throw Refuse(field, ImportTexts.NotANumber);
        if (field is DecimalField)
            return number;
        if (number != decimal.Truncate(number) || Math.Abs(number) > (field is Int16Field ? short.MaxValue : int.MaxValue))
            throw Refuse(field, ImportTexts.NotWhole);
        return field is Int16Field ? (object)(short)number : (int)number;
    }

    private ValidationError Refuse(Field field, LocalText text, params object[] parts) =>
        new("InvalidCell", field.PropertyName, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));

    public sealed class Match<T>
    {
        public required string Cell { get; set; }
        public required T Value { get; set; }
    }

    /// <summary>By the name in either language, with the rules of the search: إلكترونيات and الكترونيات are the same.</summary>
    private static Dictionary<string, int> Categories(IDbConnection connection, IEnumerable<string> cells) => connection.Query<Match<int>>("""
        SELECT c."Cell", MIN(g."CategoryId") AS "Value" FROM unnest(@cells) AS c("Cell")
        JOIN "Categories" g ON lozema_search_text(c."Cell") IN (lozema_search_text(g."ArabicName"), lozema_search_text(g."EnglishName"))
        GROUP BY c."Cell"
        """, new { cells = cells.Where(cell => cell.Length > 0).Distinct().ToArray() }).ToDictionary(one => one.Cell, one => one.Value, StringComparer.Ordinal);

    private Dictionary<string, string> Statuses(IDbConnection connection, IEnumerable<string> cells)
    {
        var key = typeof(ProductStatus).GetCustomAttributes(typeof(EnumKeyAttribute), false).Cast<EnumKeyAttribute>().Single().Value;
        var names = typeof(ProductStatus).GetFields().Where(value => value.IsLiteral).SelectMany(value =>
        {
            var stored = (string)value.GetRawConstantValue()!;
            return languages.Select(language => registry.TryGet(language, $"Enums.{key}.{value.Name}", false)).OfType<string>().Append(stored).Select(name => (Name: name, Stored: stored));
        }).ToList();
        return connection.Query<Match<string>>("""
            SELECT DISTINCT c."Cell", s."Value" FROM unnest(@cells) AS c("Cell")
            JOIN unnest(@names, @stored) AS s("Name", "Value") ON lozema_search_text(c."Cell") = lozema_search_text(s."Name")
            """, new { cells = cells.Where(cell => cell.Length > 0).Distinct().ToArray(), names = names.Select(one => one.Name).ToArray(), stored = names.Select(one => one.Stored).ToArray() })
            .ToDictionary(one => one.Cell, one => one.Value, StringComparer.Ordinal);
    }

    /// <summary>A file with the right columns and one product as an example, in the language of the reader.</summary>
    public byte[] Sample(IDbConnection connection)
    {
        var category = connection.TryFirst<CategoryRow>(query => query.SelectTableFields().OrderBy(CategoryRow.Fields.CategoryId));
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        var example = new Dictionary<string, object?>
        {
            [nameof(ProductRow.Code)] = "AB-1001",
            [nameof(ProductRow.ArabicName)] = "كرسي مكتب",
            [nameof(ProductRow.EnglishName)] = "Office chair",
            [nameof(ProductRow.CategoryId)] = (isEnglish ? category?.EnglishName : null) ?? category?.ArabicName,
            [nameof(ProductRow.Status)] = EnumNames.Of(typeof(ProductStatus), texts)[ProductStatus.Draft],
            [nameof(ProductRow.Price)] = 1250.00m,
            [nameof(ProductRow.Cost)] = 800.00m,
            [nameof(ProductRow.TaxRate)] = 15,
            [nameof(ProductRow.OpeningStock)] = 10,
            [nameof(ProductRow.LowStockLimit)] = 3,
        };
        var columns = Fields();
        return ListExport.ExcelOf([.. columns.Select(field => field.Title)], [[.. columns.Select(field => example.GetValueOrDefault(field.Id))]]);
    }
}
