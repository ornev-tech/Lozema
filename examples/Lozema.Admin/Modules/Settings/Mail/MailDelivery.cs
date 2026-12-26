using System.Globalization;
using System.Net;
using Lozema.Admin.Notices;
using Lozema.AspNetCore.Culture;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using MimeKit.Text;

namespace Lozema.Admin.Settings;

/// <summary>
/// Sends the letters of <see cref="MailOutbox"/>. Several servers can run it: each letter is taken by one. A server that stops
/// in the middle leaves its letter to be taken again after a while, so in that rare case a person gets it twice and never not at all.
/// Both then carry the same mark, by which many mail programs show only one.
/// </summary>
public sealed partial class MailDelivery(ISqlConnections connections, MailSettings settings, MailOutbox outbox, CustomerReach reach, NoticeStore notices, ILogger<MailDelivery> log) : BackgroundService
{
    private static readonly TimeSpan Pause = TimeSpan.FromSeconds(15);
    /// <summary>How many minutes to wait after each failure. After the last one the letter counts as failed.</summary>
    private static readonly int[] Waits = [1, 5, 30, 120, 480];
    private static readonly TimeSpan LongestGreeting = TimeSpan.FromSeconds(20), LongestGoodbye = TimeSpan.FromSeconds(5);
    /// <summary>A mail server may look at a letter before it says that it took it. Whoever hangs up in the meantime sends it twice. Shorter than the time after which another server takes the letter.</summary>
    private static readonly TimeSpan LongestSend = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Pause);
        var lastAll = DateTime.MinValue;
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    // Once an hour in any case, so that the content of failed letters goes too.
                    if (DateTime.UtcNow - lastAll < TimeSpan.FromHours(1) && !HasWork())
                        continue;
                    await SendDueAsync(stoppingToken);
                    lastAll = DateTime.UtcNow;
                }
                // The database may be away for a moment. The next round tries again.
                catch (Exception error) when (error is not OperationCanceledException)
                {
                    LogRound(error);
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The server stops.
        }
    }

    /// <summary>Whether a waiting letter is due or too old. An index holds just the waiting ones.</summary>
    public bool HasWork()
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        return connection.Query<bool>("""
            SELECT EXISTS (SELECT 1 FROM "MailMessages" WHERE "SentDate" IS NULL AND "FailedDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL
                AND "ProtectedContent" IS NOT NULL AND ("NextTryDate" <= now() OR "NotAfterDate" <= now()))
            """).Single();
    }

    /// <summary>Sends everything that is due and returns how many letters left.</summary>
    public async Task<int> SendDueAsync(CancellationToken cancellationToken)
    {
        using (var connection = connections.NewFor<MailSettingsRow>())
            connection.Execute("""UPDATE "MailMessages" SET "ProtectedContent" = NULL WHERE "NotAfterDate" <= now() AND "ProtectedContent" IS NOT NULL""");
        if (!reach.IsOpen)
            HoldCustomerLetters();
        if (settings.Server() is not MailServer server)
            return 0;
        var sent = 0;
        while (!cancellationToken.IsCancellationRequested && Take() is Taken letter)
        {
            var (error, isFinal) = await TrySendAsync(server, letter, cancellationToken);
            Finish(letter, error, isFinal);
            if (error is null)
                sent++;
        }
        return sent;
    }

    /// <summary>Sends a letter at once, without the outbox. Returns what went wrong, or null.</summary>
    /// <param name="mark">The same each time that this letter is sent, and different from every other letter.</param>
    /// <param name="cancellationToken">Stops it only until the letter itself is on its way.</param>
    public static async Task<string?> SendNowAsync(MailServer server, string toAddress, string? toName, string subject, MailContent content, CancellationToken cancellationToken, string? mark = null)
    {
        ArgumentNullException.ThrowIfNull(server);
        ArgumentNullException.ThrowIfNull(content);
        using var message = Write(server, toAddress, toName, subject, content);
        message.MessageId = $"{mark ?? Guid.NewGuid().ToString("N")}@{new System.Net.Mail.MailAddress(server.FromAddress).Host}";
        try
        {
            using var client = new SmtpClient { Timeout = (int)LongestSend.TotalMilliseconds };
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            limit.CancelAfter(LongestGreeting);
            await client.ConnectAsync(server.Host, server.Port, server.Security switch
            {
                MailSecurity.Tls => SecureSocketOptions.SslOnConnect,
                MailSecurity.None => SecureSocketOptions.None,
                _ => SecureSocketOptions.StartTls,
            }, limit.Token);
            // Never a password over an open connection.
            if (server.Username is not null && server.Password is not null && client.IsSecure)
                await client.AuthenticateAsync(server.Username, server.Password, limit.Token);
            using var answer = new CancellationTokenSource(LongestSend);
            await client.SendAsync(new SmtpSendRequest(message), answer.Token);
            // The letter is taken, so nothing that happens now makes it a failure.
            using var goodbye = new CancellationTokenSource(LongestGoodbye);
            await client.DisconnectAsync(true, goodbye.Token);
            return null;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return "The mail server did not answer in time.";
        }
    }

    private async Task<(string? Error, bool IsFinal)> TrySendAsync(MailServer server, Taken letter, CancellationToken cancellationToken)
    {
        // The last door before the mail server. Such a letter is held before it gets here.
        if (letter.IsToCustomer && !reach.IsOpen)
            return ("This server does not write to customers.", true);
        if (outbox.Open(letter.ProtectedContent) is not MailContent content)
            return ("The letter cannot be read, because the keys of the server changed.", true);
        try
        {
            return (await SendNowAsync(server, letter.ToAddress, letter.ToName, letter.Subject, content, cancellationToken,
                string.Create(CultureInfo.InvariantCulture, $"{letter.MailMessageId}.{letter.CreatedDate.Ticks}")), false);
        }
        // The address does not exist, so trying again does not help.
        catch (SmtpCommandException error) when (error.ErrorCode == SmtpErrorCode.RecipientNotAccepted && (int)error.StatusCode >= 500)
        {
            return (error.Message, true);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            return (error.Message, false);
        }
    }

    /// <summary>Also a letter that the live server wrote, when its database was copied here. It stays held if the copy goes live one day.</summary>
    private void HoldCustomerLetters()
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        connection.Execute("""
            UPDATE "MailMessages" SET "HeldDate" = now(), "ProtectedContent" = NULL
            WHERE "IsToCustomer" AND "SentDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL
            """);
    }

    private Taken? Take()
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        return connection.Query<Taken>("""
            UPDATE "MailMessages" SET "Tries" = "Tries" + 1, "NextTryDate" = now() + interval '10 minutes'
            WHERE "MailMessageId" = (
                SELECT "MailMessageId" FROM "MailMessages"
                WHERE "SentDate" IS NULL AND "FailedDate" IS NULL AND "CancelledDate" IS NULL AND "HeldDate" IS NULL AND "NextTryDate" <= now()
                    AND "ProtectedContent" IS NOT NULL AND ("NotAfterDate" IS NULL OR "NotAfterDate" > now())
                ORDER BY "NextTryDate", "MailMessageId" LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING "MailMessageId", "ToAddress", "ToName", "Subject", "ProtectedContent", "Tries", "IsToCustomer", "CreatedDate"
            """).FirstOrDefault();
    }

    private void Finish(Taken letter, string? error, bool isFinal)
    {
        using var connection = connections.NewFor<MailSettingsRow>();
        if (error is null)
        {
            // Where it went, also when the address was changed in the meantime.
            connection.Execute("""UPDATE "MailMessages" SET "SentDate" = now(), "ToAddress" = @ToAddress, "ProtectedContent" = NULL, "LastError" = NULL WHERE "MailMessageId" = @MailMessageId""", new { letter.MailMessageId, letter.ToAddress });
            return;
        }
        LogFailure(letter.MailMessageId, letter.Tries, error);
        var gaveUp = isFinal || letter.Tries > Waits.Length;
        connection.Execute("""
            UPDATE "MailMessages" SET "LastError" = left(@error, 500), "FailedDate" = CASE WHEN @gaveUp THEN now() END, "NextTryDate" = now() + make_interval(mins => @wait)
            WHERE "MailMessageId" = @MailMessageId
            """, new { letter.MailMessageId, error, gaveUp, wait = gaveUp ? 0 : Waits[letter.Tries - 1] });
        if (gaveUp)
            notices.TellEveryoneWith(connection, NoticeKinds.MailFailed, null, "/settings/mail", letter.ToAddress);
    }

    private static MimeMessage Write(MailServer server, string toAddress, string? toName, string subject, MailContent content)
    {
        var message = new MimeMessage { Subject = subject };
        message.From.Add(new MailboxAddress(server.FromName ?? "", server.FromAddress));
        if (server.ReplyTo is not null)
            message.ReplyTo.Add(new MailboxAddress("", server.ReplyTo));
        message.To.Add(new MailboxAddress(toName ?? "", toAddress));
        var text = string.Join("\n\n", [.. content.Paragraphs, .. content.Link is null ? [] : new[] { content.Link }, .. content.After ?? []]);
        message.Body = new MultipartAlternative { new TextPart(TextFormat.Plain) { Text = text }, new TextPart(TextFormat.Html) { Text = Html(content) } };
        return message;
    }

    /// <summary>Mail programs know no style sheets and no variables, so the look is written on each part.</summary>
    private static string Html(MailContent content)
    {
        var direction = LozemaCultures.Direction(CultureInfo.GetCultureInfo(content.Language));
        static string Lines(IEnumerable<string> all, string style) => string.Concat(all.Select(line => $"<p style=\"margin:0 0 16px;{style}\">{WebUtility.HtmlEncode(line)}</p>"));
        var link = content.Link is null ? "" : $"<p style=\"margin:0 0 16px\"><a href=\"{WebUtility.HtmlEncode(content.Link)}\" style=\"font-weight:600;text-decoration:none\">{WebUtility.HtmlEncode(content.LinkText ?? content.Link)}</a></p>";
        return $"<!DOCTYPE html><html lang=\"{content.Language}\" dir=\"{direction}\"><body style=\"margin:0;padding:24px;font-family:Tahoma,Arial,sans-serif;font-size:16px;line-height:1.6\" dir=\"{direction}\">"
            + Lines(content.Paragraphs, "") + link + Lines(content.After ?? [], "font-size:14px") + "</body></html>";
    }

    [LoggerMessage(1, LogLevel.Warning, "Letter {Letter} was not sent, try {Try}: {Reason}")]
    private partial void LogFailure(long letter, int @try, string reason);

    [LoggerMessage(2, LogLevel.Error, "The outbox could not be read")]
    private partial void LogRound(Exception error);

    private sealed class Taken
    {
        public long MailMessageId { get; set; }
        public string ToAddress { get; set; } = "";
        public string? ToName { get; set; }
        public string Subject { get; set; } = "";
        public string ProtectedContent { get; set; } = "";
        public int Tries { get; set; }
        public bool IsToCustomer { get; set; }
        public DateTime CreatedDate { get; set; }
    }
}
