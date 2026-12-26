using System.Data;
using System.Net.Mail;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Sales;

/// <summary>How a customer can be reached.</summary>
/// <param name="Language">One of <see cref="CustomerLanguage"/>.</param>
/// <param name="Phone">For WhatsApp and SMS. No order has one yet, so it is empty until the first of the two is built.</param>
public sealed record CustomerContact(string Name, string Language, string? Email, string? Phone = null)
{
    public const int LongestEmail = 100;

    /// <summary>Also true for none, because a customer need not have one.</summary>
    public static bool IsAddress(string? email) => email is null || (email.Length <= LongestEmail && MailAddress.TryCreate(email, out var read) && read.Address == email);
}

/// <summary>What a customer is told, ready in their language.</summary>
/// <param name="Lines">One paragraph each.</param>
/// <param name="Values">The parts of it by their names, for a service that keeps the texts itself and wants only what to fill in, as WhatsApp does.</param>
public sealed record CustomerMessage(CustomerNoticeKind Kind, int OrderId, CustomerContact To, string Subject, IReadOnlyList<string> Lines, IReadOnlyDictionary<string, string> Values);

/// <summary>
/// A way to reach customers. Email is one. WhatsApp and SMS can follow: a class that implements this, one line in the setup of the server, and
/// a migration with a row for each kind in "CustomerNotices". The page of the settings then shows it beside email by itself.
/// </summary>
public interface ICustomerChannel
{
    /// <summary>As in "CustomerNotices".</summary>
    string Key { get; }

    LocalText Name { get; }

    /// <summary>
    /// Whether what it writes stays in the database on a server that is not live. A channel that does not say so is never called there,
    /// see <see cref="CustomerReach"/>.
    /// </summary>
    bool IsHeldWhenClosed => false;

    /// <summary>Null when this customer cannot be reached this way.</summary>
    string? ReachedAt(CustomerContact contact);

    /// <summary>
    /// Writes the message into an outbox, with the connection of the step of the order. It never sends: the step may still be undone, and
    /// must not wait for a service outside.
    /// </summary>
    void Put(IDbConnection connection, CustomerMessage message);
}

/// <summary>Letters, through the outbox of the application.</summary>
public sealed class CustomerEmail(MailOutbox outbox) : ICustomerChannel
{
    public const string Channel = "email";
    private const int LongestName = 100, LongestSubject = 200;

    public string Key => Channel;

    public LocalText Name => CustomerNoticeTexts.Email;

    public bool IsHeldWhenClosed => true;

    public string? ReachedAt(CustomerContact contact) => contact?.Email;

    public void Put(IDbConnection connection, CustomerMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);
        outbox.Add(connection, new(message.Kind.Key, message.OrderId, message.To.Email!, Cut(message.To.Name, LongestName), Cut(message.Subject, LongestSubject),
            new(message.To.Language, message.Lines), IsToCustomer: true, Wait: TimeSpan.FromMinutes(message.Kind.Wait)));
    }

    private static string Cut(string text, int most) => text.Length <= most ? text : text[..(char.IsHighSurrogate(text[most - 1]) ? most - 1 : most)];
}
