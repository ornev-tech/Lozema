using System.Data;
using System.Text.Json;
using Lozema.AspNetCore.Culture;
using Lozema.AspNetCore.Search;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Texts;

/// <summary>One text of the interface in both languages. A language that has none is null.</summary>
public sealed class TextItem
{
    public string? Key { get; set; }
    public string? Arabic { get; set; }
    public string? English { get; set; }

    /// <summary>The texts that come with the application. They return when the saved one is emptied.</summary>
    public string? ShippedArabic { get; set; }
    public string? ShippedEnglish { get; set; }
    public bool ArabicSaved { get; set; }
    public bool EnglishSaved { get; set; }

    /// <summary>When a page first showed the other language in its place. Null when that has not happened.</summary>
    public DateTime? MissingSince { get; set; }
}

public sealed class TextListRequest : ListRequest
{
    public const string Either = "any";

    /// <summary>Only texts that are missing in this language, or in either one with "any".</summary>
    public string? Missing { get; set; }

    /// <summary>Only texts that people saved.</summary>
    public bool Saved { get; set; }
}

public sealed class TextListResponse : ListResponse<TextItem>
{
    /// <summary>Counts of the whole application, whatever is filtered: they are the progress of each language.</summary>
    public int AllTexts { get; set; }
    public int MissingArabic { get; set; }
    public int MissingEnglish { get; set; }
}

/// <summary>Reads and changes the texts of the interface. Only texts that the application uses can be changed; none are added.</summary>
[Route("Services/Texts/Text/[action]")]
[ConnectionKey(typeof(SavedTextRow)), ServiceAuthorize(typeof(SavedTextRow))]
public sealed class TextEndpoint(SavedTexts saved, MissingTexts missing) : ServiceEndpoint
{
    [HttpPost, AuthorizeList(typeof(SavedTextRow))]
    public TextListResponse List(IDbConnection connection, TextListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var shown = missing.Read(connection);
        var all = saved.Keys().Select(key => Item(key, shown)).ToList();
        var found = Search(connection, all.Where(item => IsAsked(item, request)).ToList(), request.ContainsText);
        var sorted = Sort(found, request.Sort is [var by, ..] ? by : null).ToList();
        return new()
        {
            Entities = [.. sorted.Skip(request.Skip).Take(request.Take > 0 ? request.Take : int.MaxValue)],
            TotalCount = sorted.Count,
            Skip = request.Skip,
            Take = request.Take,
            AllTexts = all.Count,
            MissingArabic = all.Count(item => item.Arabic is null),
            MissingEnglish = all.Count(item => item.English is null),
        };
    }

    [HttpPost, AuthorizeRetrieve(typeof(SavedTextRow))]
    public RetrieveResponse<TextItem> Retrieve(IDbConnection connection, RetrieveRequest request) =>
        new() { Entity = Item(KnownKey(request?.EntityId), missing.Read(connection)) };

    /// <summary>A language that is not sent stays as it is. An empty one goes back to the text that comes with the application.</summary>
    [HttpPost, AuthorizeUpdate(typeof(SavedTextRow))]
    public async Task<SaveResponse> Update(IUnitOfWork uow, SaveRequest<TextItem> request, [FromServices] ISavedTextSaveHandler save,
        [FromServices] ISavedTextDeleteHandler delete, [FromServices] ITextLocalizer texts, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(uow);
        var key = KnownKey(request?.EntityId);
        var item = request!.Entity ?? throw new ValidationError("Required", nameof(request.Entity), "Entity is required.");
        // Two people who save the same text take turns.
        uow.Connection.Execute("SELECT pg_advisory_xact_lock(hashtext(@key))", new { key });
        await SaveAsync(LozemaCultures.Arabic, nameof(TextItem.Arabic), item.Arabic);
        await SaveAsync(LozemaCultures.English, nameof(TextItem.English), item.English);
        uow.OnCommit += () => saved.Refresh(key);
        return new() { EntityId = key };

        async Task SaveAsync(string language, string field, string? text)
        {
            if (text is null)
                return;
            var shipped = saved.Shipped(language, key);
            text = text.Trim();
            if (text.Length > 0 && TextRules.Refuse(text, shipped ?? saved.Shipped(Other(language), key)!, texts) is { } reason)
                throw new ValidationError("InvalidText", field, reason);

            var fields = SavedTextRow.Fields;
            var row = uow.Connection.TryFirst<SavedTextRow>(q => q.Select(fields.SavedTextId).Where(fields.LanguageId == language & fields.TextKey == key));
            if (text.Length == 0 || text == shipped)
            {
                if (row is not null)
                    await delete.DeleteAsync(uow, new() { EntityId = row.SavedTextId }, cancellationToken);
            }
            else if (row is not null)
            {
                await save.UpdateAsync(uow, new() { EntityId = row.SavedTextId, Entity = new() { Text = text } }, cancellationToken);
            }
            else
            {
                await save.CreateAsync(uow, new() { Entity = new() { LanguageId = language, TextKey = key, Text = text } }, cancellationToken);
            }
            if (text.Length > 0)
                missing.Forget(uow, language, key);
        }
    }

    private static string Other(string language) => language == LozemaCultures.Arabic ? LozemaCultures.English : LozemaCultures.Arabic;

    private string KnownKey(object? id) => id?.ToString() is { } key && saved.Exists(key)
        ? key
        : throw new ValidationError("NoSuchText", "EntityId", TextManagerTexts.NoSuchText.ToString(Context.Localizer));

    private TextItem Item(string key, IReadOnlyDictionary<(string Language, string Key), DateTime> shown)
    {
        var (arabic, english) = (saved.Own(LozemaCultures.Arabic, key), saved.Own(LozemaCultures.English, key));
        return new()
        {
            Key = key,
            Arabic = arabic,
            English = english,
            ShippedArabic = saved.Shipped(LozemaCultures.Arabic, key),
            ShippedEnglish = saved.Shipped(LozemaCultures.English, key),
            ArabicSaved = saved.IsSaved(LozemaCultures.Arabic, key),
            EnglishSaved = saved.IsSaved(LozemaCultures.English, key),
            MissingSince = arabic is not null && english is not null ? null
                : shown.TryGetValue((arabic is null ? LozemaCultures.Arabic : LozemaCultures.English, key), out var since) ? since : null,
        };
    }

    private static bool IsAsked(TextItem item, TextListRequest request) =>
        (!request.Saved || item.ArabicSaved || item.EnglishSaved) && request.Missing switch
        {
            null or "" => true,
            LozemaCultures.Arabic => item.Arabic is null,
            LozemaCultures.English => item.English is null,
            TextListRequest.Either => item.Arabic is null || item.English is null,
            _ => throw new ValidationError("InvalidMissing", nameof(request.Missing), "Missing is ar, en or any."),
        };

    /// <summary>The texts are in memory and the rules of Arabic search are in the database, so the texts go there to be searched.</summary>
    private static List<TextItem> Search(IDbConnection connection, List<TextItem> items, string? typed)
    {
        var words = ArabicSearch.Words(typed);
        if (words.Count == 0)
            return items;
        var found = connection.Query<int>($"""
            SELECT t."Id" FROM jsonb_to_recordset(@items::jsonb) AS t("Id" int, "Text" text)
            WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(@words::jsonb) AS w(word)
                WHERE {ArabicSearch.TextFunction}(t."Text") NOT LIKE {ArabicSearch.PatternFunction}(w.word))
            """, new
        {
            items = JsonSerializer.Serialize(items.Select((item, i) => new { Id = i, Text = $"{item.Key} {item.Arabic} {item.English}" })),
            words = JsonSerializer.Serialize(words),
        }).ToHashSet();
        return [.. items.Where((_, i) => found.Contains(i))];
    }

    private static IEnumerable<TextItem> Sort(IEnumerable<TextItem> items, SortBy? by)
    {
        Func<TextItem, string?> field = by?.Field switch
        {
            nameof(TextItem.Arabic) => item => item.Arabic,
            nameof(TextItem.English) => item => item.English,
            _ => item => item.Key,
        };
        var order = field(new() { Key = "k" }) is null ? StringComparer.CurrentCultureIgnoreCase : StringComparer.Ordinal;
        return by?.Descending == true ? items.OrderByDescending(field, order) : items.OrderBy(field, order);
    }
}
