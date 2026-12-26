using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;

namespace Lozema.Admin.Settings;

/// <summary>What a letter says. The first paragraphs, then the link as a button, then the rest in small letters.</summary>
public sealed record MailContent(string Language, IReadOnlyList<string> Paragraphs, string? Link = null, string? LinkText = null, IReadOnlyList<string>? After = null);

/// <param name="Kind">Together with <paramref name="RecordId"/> it says what the letter is about, so that it can be cancelled.</param>
/// <param name="NotAfter">After this moment the letter is of no use and is not sent.</param>
/// <param name="IsToCustomer">It leaves only from the live server, see <see cref="CustomerReach"/>.</param>
/// <param name="Wait">How long it stays here before it is sent, so that it can still be cancelled.</param>
public sealed record MailLetter(string Kind, int? RecordId, string ToAddress, string? ToName, string Subject, MailContent Content, DateTime? NotAfter = null, bool IsToCustomer = false, TimeSpan Wait = default);

/// <summary>One line of the list on the page of the mail server.</summary>
public sealed class MailLine
{
    public long MailMessageId { get; set; }
    public string ToAddress { get; set; } = "";
    public string Subject { get; set; } = "";
    public DateTime CreatedDate { get; set; }
    public string State { get; set; } = "";
    public string? LastError { get; set; }
}

/// <summary>
/// Letters are written into the database in the transaction of what they are about, and <see cref="MailDelivery"/> sends them. So nothing
/// waits for a mail server, no letter leaves for a change that was undone, and what a server refuses is tried again.
/// </summary>
public sealed class MailOutbox(ISqlConnections connections, IDataProtectionProvider protection, CustomerReach reach)
{
    public const string Waiting = "waiting", Sent = "sent", Failed = "failed", Cancelled = "cancelled", Expired = "expired", Held = "held";

    /// <summary>The state of a letter, for a query on "MailMessages".</summary>
    public const string StateOf = """
        CASE WHEN "SentDate" IS NOT NULL THEN 'sent' WHEN "CancelledDate" IS NOT NULL THEN 'cancelled' WHEN "HeldDate" IS NOT NULL THEN 'held' WHEN "FailedDate" IS NOT NULL THEN 'failed'
        WHEN "NotAfterDate" <= now() THEN 'expired' ELSE 'waiting' END
        """;

    private readonly IDataProtector protector = protection.CreateProtector("Lozema.Admin.MailMessage.v1");

    public void Add(IDbConnection connection, MailLetter letter)
    {
        ArgumentNullException.ThrowIfNull(letter);
        var isHeld = letter.IsToCustomer && !reach.IsOpen;
        connection.Execute("""
            INSERT INTO "MailMessages" ("Kind", "RecordId", "ToAddress", "ToName", "Subject", "ProtectedContent", "NotAfterDate", "IsToCustomer", "HeldDate", "NextTryDate")
            VALUES (@Kind, @RecordId, @ToAddress, @ToName, @Subject, @content, @NotAfter, @IsToCustomer, CASE WHEN @isHeld THEN now() END, now() + @Wait)
            """, new
        {
            letter.Kind, letter.RecordId, letter.ToAddress, letter.ToName, letter.Subject, letter.NotAfter, letter.IsToCustomer, letter.Wait, isHeld,
            content = isHeld ? null : protector.Protect(JsonSerializer.Serialize(letter.Content)),
        });
    }

    /// <summary>What has not left yet stays here. A letter that is being sent at this moment may still arrive.</summary>
    public static void Cancel(IDbConnection connection, string kind, int recordId) => connection.Execute("""
        UPDATE "MailMessages" SET "CancelledDate" = now(), "ProtectedContent" = NULL
        WHERE "Kind" = @kind AND "RecordId" = @recordId AND "SentDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL
        """, new { kind, recordId });

    /// <summary>Ends the wait of a letter, before a later one about the same record.</summary>
    public static void Hurry(IDbConnection connection, string kind, int recordId) => connection.Execute("""
        UPDATE "MailMessages" SET "NextTryDate" = now()
        WHERE "Kind" = @kind AND "RecordId" = @recordId AND "Tries" = 0 AND "NextTryDate" > now() AND "SentDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL
        """, new { kind, recordId });

    /// <summary>What has not left yet about one record goes to another address, or nowhere.</summary>
    /// <param name="kinds">What the kinds of the letters begin with.</param>
    public static void Redirect(IDbConnection connection, string kinds, int recordId, string? address) => connection.Execute("""
        UPDATE "MailMessages" SET "ToAddress" = COALESCE(@address, "ToAddress"), "CancelledDate" = CASE WHEN @address IS NULL THEN now() END,
            "ProtectedContent" = CASE WHEN @address IS NULL THEN NULL ELSE "ProtectedContent" END
        WHERE starts_with("Kind", @kinds) AND "RecordId" = @recordId AND "SentDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL
        """, new { kinds, recordId, address });

    /// <summary>Null when the keys of the server were lost.</summary>
    public MailContent? Open(string content)
    {
        try
        {
            return JsonSerializer.Deserialize<MailContent>(protector.Unprotect(content));
        }
        catch (CryptographicException)
        {
            return null;
        }
    }

    public IReadOnlyList<MailLine> Latest(int count)
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        return [.. connection.Query<MailLine>($"""{Lines} ORDER BY "MailMessageId" DESC LIMIT @count""", new { count })];
    }

    /// <summary>The letters about one record, the latest first.</summary>
    /// <param name="kinds">What their kinds begin with.</param>
    public static IReadOnlyList<MailLine> About(IDbConnection connection, string kinds, int recordId) =>
        [.. connection.Query<MailLine>($"""{Lines} WHERE starts_with("Kind", @kinds) AND "RecordId" = @recordId ORDER BY "MailMessageId" DESC""", new { kinds, recordId })];

    private const string Lines = $"""SELECT "MailMessageId", "ToAddress", "Subject", "CreatedDate", "LastError", {StateOf} AS "State" FROM "MailMessages" """;

    /// <summary>Tries a failed letter again. False when it is not a failed one, or came to be of no use.</summary>
    public bool TryAgain(long id)
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        return connection.Execute("""
            UPDATE "MailMessages" SET "FailedDate" = NULL, "Tries" = 0, "NextTryDate" = now()
            WHERE "MailMessageId" = @id AND "FailedDate" IS NOT NULL AND "CancelledDate" IS NULL AND "ProtectedContent" IS NOT NULL
            """, new { id }) == 1;
    }
}
