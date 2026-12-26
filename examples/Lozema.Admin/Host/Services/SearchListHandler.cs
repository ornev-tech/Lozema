using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Host.Services;

/// <summary>
/// A list whose search box follows the Arabic rules. Every typed word must be in one of the quick search fields, in any order.
/// Fields that are not texts, such as numbers, are compared with everything that was typed, as usual.
/// A condition that a text contains something follows the same rules.
/// No list is without end: a request gets at most <see cref="Most"/> rows, and one that takes longer than <see cref="LongestWait"/> is stopped.
/// </summary>
public abstract class SearchListHandler<TRow>(IRequestContext context) : ListRequestHandlerAsync<TRow>(context)
    where TRow : class, IRow, new()
{
    /// <summary>Also for a request that names no number. The total count tells that there are more. Only the server itself may ask for more, with <see cref="WholeListRequest"/>.</summary>
    public const int Most = 1000;

    /// <summary>The database stops the query then, and does not go on for somebody who no longer waits.</summary>
    protected virtual TimeSpan LongestWait => TimeSpan.FromSeconds(Request is WholeListRequest ? 30 : 15);

    /// <summary>The request named no number of rows, so it means all of them, which are usually few. Two steps would only be slower.</summary>
    private bool wantsAll;

    protected override async Task ValidateRequestAsync(CancellationToken cancellationToken = default)
    {
        await base.ValidateRequestAsync(cancellationToken);
        if (ExecutionMode == ListExecutionMode.QueryCapture || Request is WholeListRequest)
            return;
        wantsAll = Request.Take <= 0;
        if (wantsAll || Request.Take > Most)
            Request.Take = Most;
    }

    /// <summary>Texts to search besides the quick search fields, in SQL as their index is written, unless the request names one field.</summary>
    protected virtual IEnumerable<string> OtherTexts => [];

    /// <summary>The database keeps the searching copies of all quick search fields and other texts together, see <see cref="IsInSearchText"/>.</summary>
    protected virtual bool HasSearchText => false;

    /// <summary>Whether that text holds a word, in SQL. Usually it is a column of the table.</summary>
    protected virtual string IsInSearchText(string pattern) => $"T0.\"SearchText\" LIKE {pattern}";

    /// <summary>
    /// Values that a row asks from another table. One by one that is quick for the rows of a page. To sort or filter by them, and for
    /// an export, every row of the table is needed, so they are taken from this instead, all at once.
    /// </summary>
    protected virtual IReadOnlyList<Together> AllTogether => [];

    /// <summary>A page is read in two steps: which rows stand on it, with nothing but what decides that, and then those rows with all they show.</summary>
    private bool IsPage => !wantsAll && Request.Take is > 0 and <= Most && ExecutionMode != ListExecutionMode.QueryCapture && DistinctFields is null && Row.IdField is not null;

    /// <summary>The second step of a page.</summary>
    private bool isShowing;
    private bool isSelecting;
    private bool isSorting;
    /// <summary>A filter needed every row of another table.</summary>
    private bool filtersByTogether;

    protected override string? MapFieldExpression(IField field, SqlQuery query)
    {
        ArgumentNullException.ThrowIfNull(query);
        if (field is Field own && !(isSelecting && IsPage))
            foreach (var values in AllTogether)
            {
                if (!values.Fields.TryGetValue(own.PublicName, out var expression))
                    continue;
                filtersByTogether |= !isSorting;
                var (table, on) = ($"({values.Query})", new Criteria($"{values.Alias}.{values.Key} = T0.{values.Key}"));
                query.EnsureJoin(values.HasEveryRow ? new InnerJoin(table, values.Alias, on) : new LeftJoin(table, values.Alias, on));
                return expression;
            }

        return base.MapFieldExpression(field, query);
    }

    protected override void SelectFields(SqlQuery query)
    {
        // Nothing more, or the tables of the other fields would be joined to every row only to choose some.
        if (IsPage && !isShowing)
            query.Select(Row.IdField!);
        else
            base.SelectFields(query);
    }

    protected override void SelectField(SqlQuery query, Field field)
    {
        isSelecting = true;
        base.SelectField(query, field);
        isSelecting = false;
    }

    /// <summary>A page is sorted last, so that the rows are counted without the tables that only their order needs.</summary>
    protected override void ApplySort(SqlQuery query)
    {
        if (!IsPage)
            base.ApplySort(query);
    }

    protected override void ApplySortBy(SqlQuery query, SortBy sortBy)
    {
        ArgumentNullException.ThrowIfNull(query);
        ArgumentNullException.ThrowIfNull(sortBy);
        isSorting = true;
        if (Row.FindFieldByPublicName(sortBy.Field) is { } field && AllowSortField(field) && MapFieldExpression(field, query) is { } expression)
            query.OrderByFirst(expression, sortBy.Descending);
        else
            base.ApplySortBy(query, sortBy);
        isSorting = false;
    }

    protected override void ApplyFieldEqualityFilter(SqlQuery query, Field field, object? value)
    {
        ArgumentNullException.ThrowIfNull(query);
        // The framework would compare what the field says of itself.
        if (value is string text && AllowFilterField(field) && MapFieldExpression(field, query) is not null)
            query.Where(ToCriteria(field) == text);
        else
            base.ApplyFieldEqualityFilter(query, field, value);
    }

    protected override async Task ExecuteQueryAsync(CancellationToken cancellationToken = default)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(LongestWait);
        try
        {
            await ReadRowsAsync(limit.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new ValidationError("TooSlow", null, ListTexts.TooSlow.ToString(Localizer));
        }
    }

    private async Task ReadRowsAsync(CancellationToken cancellationToken)
    {
        if (!IsPage || Row.IdField is not { } id)
        {
            await base.ExecuteQueryAsync(cancellationToken);
            return;
        }

        var keys = await FindPageAsync(id, cancellationToken);
        if (keys.Count == 0)
            return;
        isShowing = true;
        var rows = CreateQuery();
        await PrepareQueryAsync(rows, cancellationToken);
        var found = new Dictionary<long, TRow>();
        await rows.Where(id.In(keys)).ForEachAsync(Connection, () => found[KeyOf(Row)] = Row.Clone(), null, cancellationToken);
        // A row that somebody deleted between the two steps is left out.
        foreach (var key in keys)
            if (found.TryGetValue(key, out var row) && ProcessEntity(row) is { } shown)
                Response.Entities.Add(shown);

        long KeyOf(TRow row) => Convert.ToInt64(id.AsObject(row), System.Globalization.CultureInfo.InvariantCulture);
    }

    /// <summary>The keys of the page in their order. Sets the total count too.</summary>
    private async Task<List<long>> FindPageAsync(Field id, CancellationToken cancellationToken)
    {
        var all = Query.Clone().ClearSelect().ClearOrderBy().Skip(0).Take(0).Select("count(*)");
        base.ApplySort(Query);
        var page = Query.Clone().ClearSelect().Select(id.Expression, nameof(Place.Key));
        // When a filter needed every row anyway, the count comes from the same reading.
        if (filtersByTogether)
            page.Select("count(*) OVER ()", nameof(Place.Total));
        page.CountRecords = all.CountRecords = false;

        var places = (await Connection.QueryAsync<Place>(page.ToString(), page.Params, cancellationToken: cancellationToken)).ToList();
        if (Query.CountRecords)
            // An empty page tells no count: it may lie behind the last one.
            Response.TotalCount = filtersByTogether && places.Count > 0
                ? places[0].Total
                : (await Connection.QueryAsync<int>(all.ToString(), all.Params, cancellationToken: cancellationToken)).Single();
        return [.. places.Select(place => place.Key)];
    }

    /// <summary>A row on the page, and how many there are on all pages.</summary>
    private sealed class Place
    {
        public long Key { get; set; }
        public int Total { get; set; }
    }

    protected override BaseCriteria ReplaceFieldExpressions(BaseCriteria criteria) =>
        new SearchedConditions(Row, Permissions, Connection.GetDialect(), lookupAccessMode, ToCriteria, AllowFilterField).Process(criteria);

    protected override void ApplyContainsText(SqlQuery query, string? containsText)
    {
        ArgumentNullException.ThrowIfNull(query);
        var fields = GetQuickSearchFields(Request.ContainsField.TrimToNull()).ToList();
        var texts = fields.OfType<StringField>().ToList<Field>();
        var searched = texts.Select(field => ToCriteria(field).ToStringIgnoreParams()).Concat(Request.ContainsField.IsEmptyOrNull() ? OtherTexts : []).ToList();
        var words = ArabicSearch.Words(containsText);
        var isCopied = HasSearchText && Request.ContainsField.IsEmptyOrNull();
        if (searched.Count == 0 || words.Count == 0)
        {
            base.ApplyContainsText(query, containsText);
            return;
        }

        BaseCriteria everyWord = Criteria.Empty;
        foreach (var word in words)
        {
            var name = query.AddParam(word).Name;
            BaseCriteria anyField = isCopied ? new Criteria(IsInSearchText($"{ArabicSearch.PatternFunction}({name})")) : Criteria.Empty;
            // The indexes hold groups of three letters. For less they return every row, one after the other, so the text is written in a
            // way that no index has, and PostgreSQL reads the table with several processes instead.
            var withoutIndex = word.Length < 3 ? " || ''" : "";
            foreach (var text in isCopied ? [] : searched)
                anyField |= new Criteria($"({ArabicSearch.TextFunction}({text}){withoutIndex}) LIKE {ArabicSearch.PatternFunction}({name})");
            everyWord &= ~anyField;
        }

        var found = ~everyWord;
        // Numbers are typed with ٠-٩ as well.
        containsText = string.Concat(containsText!.Trim().Select(sign => char.IsDigit(sign) ? (char)('0' + (int)char.GetNumericValue(sign)) : sign));
        var id = long.TryParse(containsText, System.Globalization.CultureInfo.InvariantCulture, out var number) ? number : (long?)null;
        var orFalse = false;
        foreach (var field in fields.Except(texts))
            ApplyFieldContainsText(field, containsText, id, ref found, ref orFalse);
        query.Where(~found);
    }
}

/// <summary>For the server itself, such as a file. A request from outside never becomes one, so it says how many rows it takes and nothing cuts them.</summary>
public sealed class WholeListRequest : ListRequest;

[NestedLocalTexts(Prefix = "Site.Lists.")]
public static class ListTexts
{
    public static readonly LocalText TooSlow = "القائمة احتاجت وقتًا أطول من المسموح. ضيّق البحث أو الفترة ثم حاول مرة أخرى.";
}

/// <param name="Alias">Its name in the query.</param>
/// <param name="Query">One row for each <paramref name="Key"/> that has any value.</param>
/// <param name="Key">The column that both tables share, quoted.</param>
/// <param name="Fields">The field of the row, and its value here.</param>
/// <param name="HasEveryRow">There is one for every row of the list. Then PostgreSQL can begin here, and find a page in the order of an index.</param>
public sealed record Together(string Alias, string Query, string Key, IReadOnlyDictionary<string, string> Fields, bool HasEveryRow = false);
