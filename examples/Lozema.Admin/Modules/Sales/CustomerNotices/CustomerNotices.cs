using System.Data;
using System.Text.RegularExpressions;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Sales;

/// <summary>Tells the customer of an order what happened to it, in the transaction of that step and in the language of the customer.</summary>
public sealed partial class CustomerNotices(IEnumerable<ICustomerChannel> channels, CustomerReach reach, ILocalTextRegistry registry, ITextLocalizer texts)
{
    private sealed class Known
    {
        public string CustomerName { get; set; } = "";
        public string CustomerLanguage { get; set; } = "";
        public string? CustomerEmail { get; set; }
        public string Company { get; set; } = "";
    }

    private sealed class NamedPart
    {
        public string? Name { get; set; }
        public int Quantity { get; set; }
    }

    private sealed class Choice
    {
        public string Kind { get; set; } = "";
        public string Channel { get; set; } = "";
        public string? Subject { get; set; }
        public string? Text { get; set; }
    }

    /// <summary>Writes to the customer, if there is an address and this kind is turned on.</summary>
    /// <param name="goods">The goods that it is about.</param>
    /// <param name="amount">The money that it is about.</param>
    public void Tell(IDbConnection connection, CustomerNoticeKind kind, int orderId, IReadOnlyList<OrderPart>? goods = null, decimal? amount = null)
    {
        ArgumentNullException.ThrowIfNull(kind);
        if (kind == CustomerNoticeKinds.Cancelled)
            // Whoever reads "cancelled" must not read "confirmed" a few minutes later.
            TakeBack(connection, CustomerNoticeKinds.Confirmed, orderId);
        else
            // What was told earlier arrives earlier.
            MailOutbox.Hurry(connection, CustomerNoticeKinds.Confirmed.Key, orderId);

        var known = connection.Query<Known>("""
            SELECT o."CustomerName", o."CustomerEmail", o."CustomerLanguage",
                CASE WHEN o."CustomerLanguage" = 'en' THEN COALESCE(c."EnglishName", c."ArabicName") ELSE c."ArabicName" END AS "Company"
            FROM "Orders" o CROSS JOIN "Companies" c WHERE o."OrderId" = @orderId AND c."CompanyId" = @company
            """, new { orderId, company = CompanyRow.FirstId }).Single();
        var contact = new CustomerContact(known.CustomerName, known.CustomerLanguage, known.CustomerEmail);
        var ways = channels.Where(channel => (reach.IsOpen || channel.IsHeldWhenClosed) && channel.ReachedAt(contact) is not null).ToDictionary(channel => channel.Key);
        if (ways.Count == 0)
            return;
        var isEnglish = contact.Language == CustomerLanguage.English;
        var chosen = connection.Query<Choice>($"""
            SELECT "Kind", "Channel", {(isEnglish ? "\"EnglishSubject\"" : "\"ArabicSubject\"")} AS "Subject", {(isEnglish ? "\"EnglishText\"" : "\"ArabicText\"")} AS "Text"
            FROM "CustomerNotices" WHERE "Kind" = @kind AND "Channel" = ANY(@channels) AND "IsOn"
            """, new { kind = kind.Key, channels = ways.Keys.ToArray() }).ToList();
        if (chosen.Count == 0)
            return;

        var values = new Dictionary<string, string>
        {
            [CustomerNoticeKinds.Customer] = known.CustomerName,
            [CustomerNoticeKinds.Order] = orderId.ToString(CultureInfo.InvariantCulture),
            [CustomerNoticeKinds.Company] = known.Company,
            [CustomerNoticeKinds.Goods] = GoodsText(connection, goods ?? [], contact.Language),
            [CustomerNoticeKinds.Total] = Money(OrderMoney.TotalNow(connection, orderId), contact.Language),
            [CustomerNoticeKinds.Amount] = amount is decimal money ? Money(money, contact.Language) : "",
        };
        foreach (var choice in chosen)
        {
            var (subject, text) = (choice.Subject ?? DefaultSubject(kind, contact.Language), choice.Text ?? DefaultText(kind, contact.Language));
            ways[choice.Channel].Put(connection, new(kind, orderId, contact, FillSubject(subject, values), FillText(text, values), values));
        }
    }

    /// <summary>Takes back what was not sent yet, because it is not so any more.</summary>
    public static void TakeBack(IDbConnection connection, CustomerNoticeKind kind, int orderId)
    {
        ArgumentNullException.ThrowIfNull(kind);
        MailOutbox.Cancel(connection, kind.Key, orderId);
    }

    public string DefaultSubject(CustomerNoticeKind kind, string language)
    {
        ArgumentNullException.ThrowIfNull(kind);
        return Say(kind.Subject, language);
    }

    /// <summary>One paragraph on each line.</summary>
    public string DefaultText(CustomerNoticeKind kind, string language)
    {
        ArgumentNullException.ThrowIfNull(kind);
        return string.Join('\n', new[]
        {
            Say(CustomerNoticeTexts.Greeting, language),
            Say(kind.Text, language),
            kind.Marks.Contains(CustomerNoticeKinds.Goods) ? Mark(CustomerNoticeKinds.Goods) : null,
            kind.After is null ? null : Say(kind.After, language),
            Mark(CustomerNoticeKinds.Company),
        }.OfType<string>());
    }

    public static string Mark(string name) => $"{{{name}}}";

    /// <summary>What a text names in braces.</summary>
    public static IEnumerable<string> MarksIn(string text) => MarkPattern().Matches(text).Select(match => match.Groups[1].Value);

    /// <summary>One line, whatever the values hold.</summary>
    public static string FillSubject(string subject, IReadOnlyDictionary<string, string> values) => Fill(subject, values).ReplaceLineEndings(" ").Trim();

    public static IReadOnlyList<string> FillText(string text, IReadOnlyDictionary<string, string> values) =>
        [.. Fill(text, values).ReplaceLineEndings("\n").Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)];

    /// <summary>In one pass, so that braces in the name of a customer stay what they are.</summary>
    private static string Fill(string text, IReadOnlyDictionary<string, string> values) => MarkPattern().Replace(text, match => values.GetValueOrDefault(match.Groups[1].Value, match.Value));

    /// <summary>As the pages show money. The marks keep the number and the currency in their places on a line that is read from the right.</summary>
    public static string Money(decimal amount, string language)
    {
        var number = amount.ToString("N2", CultureInfo.InvariantCulture);
        return language == CustomerLanguage.English ? $"{number} SAR" : $"\u200F\u2068{number}\u2069 \u2068ر.س\u2069";
    }

    public static string GoodsLine(string name, int quantity) => $"• \u2068{name}\u2069 × {quantity.ToString("N0", CultureInfo.InvariantCulture)}";

    private string GoodsText(IDbConnection connection, IReadOnlyList<OrderPart> goods, string language)
    {
        if (goods.Count == 0)
            return "";
        var name = language == CustomerLanguage.English ? """COALESCE(p."EnglishName", p."ArabicName")""" : "p.\"ArabicName\"";
        return string.Join('\n', connection.Query<NamedPart>($"""
            SELECT {name} AS "Name", part."Quantity" FROM unnest(@lines, @quantities) AS part("OrderLineId", "Quantity")
            JOIN "OrderLines" l USING ("OrderLineId") LEFT JOIN "Products" p USING ("ProductId") ORDER BY l."OrderLineId"
            """, new { lines = goods.Select(part => part.OrderLineId).ToArray(), quantities = goods.Select(part => part.Quantity).ToArray() })
            .Select(part => GoodsLine(part.Name ?? Say(OrderTexts.DeletedProduct, language), part.Quantity)));
    }

    /// <summary>In the language of the customer, not of the person who takes the step.</summary>
    private string Say(LocalText text, string language) => registry.TryGet(language, text.Key, false) ?? text.ToString(texts);

    [GeneratedRegex(@"\{(\w+)\}")]
    private static partial Regex MarkPattern();
}
