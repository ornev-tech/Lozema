using System.Collections.Concurrent;
using System.Threading.Channels;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Texts;

/// <summary>
/// Notes each text that a page showed in the other language because its own has none. A page never waits for the database: the notes
/// are written behind it, once for each text.
/// </summary>
public sealed partial class MissingTexts(ISqlConnections connections, ILocalTextRegistry registry, ILogger<MissingTexts> log) : BackgroundService
{
    private readonly ConcurrentDictionary<(string Language, string Key), bool> seen = new();
    private readonly Channel<(string Language, string Key)> waiting = Channel.CreateBounded<(string, string)>(1000);

    public void Note(string language, string key)
    {
        if (key.Length > 200 || !seen.TryAdd((language, key), true))
            return;
        if (!waiting.Writer.TryWrite((language, key)))
            seen.TryRemove((language, key), out _);
    }

    /// <summary>When each missing text was first shown.</summary>
    public IReadOnlyDictionary<(string Language, string Key), DateTime> Read(System.Data.IDbConnection connection) =>
        connection.Query<Noted>("""SELECT "LanguageId", "TextKey", "FirstShownDate" FROM "MissingTexts" """)
            .ToDictionary(note => (note.LanguageId, note.TextKey), note => note.FirstShownDate);

    /// <summary>Forgets a text that was written, so that it is noted again if it goes missing again.</summary>
    public void Forget(IUnitOfWork uow, string language, string key)
    {
        ArgumentNullException.ThrowIfNull(uow);
        uow.Connection.Execute("""DELETE FROM "MissingTexts" WHERE "LanguageId" = @language AND "TextKey" = @key""", new { language, key });
        uow.OnCommit += () => seen.TryRemove((language, key), out _);
    }

    /// <summary>Forgets the texts that are there by now, such as those that a new version brought.</summary>
    public int ForgetFound()
    {
        using var connection = connections.NewFor<SavedTextRow>();
        var found = Read(connection).Keys.Where(note => registry.TryGet(note.Language, note.Key, false) is not null
            && (LozemaCultures.Known(note.Language) is null || SavedTexts.Find(registry, note.Language, note.Key) is not null)).ToList();
        foreach (var (language, key) in found)
        {
            connection.Execute("""DELETE FROM "MissingTexts" WHERE "LanguageId" = @language AND "TextKey" = @key""", new { language, key });
            seen.TryRemove((language, key), out _);
        }
        return found.Count;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var (language, key) in waiting.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                using var connection = connections.NewFor<SavedTextRow>();
                connection.Execute("""INSERT INTO "MissingTexts" ("LanguageId", "TextKey") VALUES (@language, @key) ON CONFLICT DO NOTHING""", new { language, key });
                LogMissing(language, key);
            }
            catch (System.Data.Common.DbException exception)
            {
                seen.TryRemove((language, key), out _);
                LogNotWritten(exception, language, key);
            }
        }
    }

    [LoggerMessage(1, LogLevel.Warning, "No text in \"{Language}\" for {Key}; the other language was shown")]
    private partial void LogMissing(string language, string key);

    [LoggerMessage(2, LogLevel.Error, "The missing text {Key} in \"{Language}\" could not be written down")]
    private partial void LogNotWritten(Exception exception, string language, string key);

    private sealed class Noted
    {
        public string LanguageId { get; set; } = "";
        public string TextKey { get; set; } = "";
        public DateTime FirstShownDate { get; set; }
    }
}

/// <summary>
/// Finds texts as the framework does and notes the missing ones. A key without a text in any language is not noted, because the
/// framework asks for optional texts such as hints.
/// </summary>
public sealed class NotingTextLocalizer(ILocalTextRegistry registry, MissingTexts missing) : ITextLocalizer
{
    public string? TryGet(string key)
    {
        var language = CultureInfo.CurrentUICulture.Name;
        var text = registry.TryGet(language, key, false);
        if (text is not null && LozemaCultures.Known(language) is not null && SavedTexts.Find(registry, language, key) is null)
            missing.Note(language, key);
        return text;
    }
}
