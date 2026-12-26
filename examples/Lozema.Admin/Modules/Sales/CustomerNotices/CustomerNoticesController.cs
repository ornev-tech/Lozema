using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

public sealed record CustomerNoticeLine(CustomerNoticeKind Kind, IReadOnlyDictionary<string, CustomerNoticeRow> ByChannel);

public sealed record CustomerNoticesModel(IReadOnlyList<ICustomerChannel> Channels, IReadOnlyList<CustomerNoticeLine> Lines, bool IsLive, bool IsMailOn, AccountMessage? Message);

/// <summary>What was typed for one language, and how it reads with the data of an example.</summary>
public sealed record CustomerText(string Language, LocalText Name, string Subject, string Text, string ShownSubject, IReadOnlyList<string> ShownLines);

public sealed record CustomerNoticeModel(CustomerNoticeKind Kind, ICustomerChannel Channel, IReadOnlyList<CustomerText> Texts, AccountMessage? Message);

/// <summary>Which steps of an order customers are told about, and with which words.</summary>
[Route("settings/customer-notices"), PageAuthorize(SettingsPermissions.System)]
public sealed class CustomerNoticesController(ISqlConnections connections, IEnumerable<ICustomerChannel> channels, CustomerNotices notices, CustomerReach reach,
    MailSettings mail, AuditLog log, ILocalTextRegistry registry, ITextLocalizer texts) : Controller
{
    private const decimal SampleAmount = 1250;
    private const int SampleOrder = 10241;

    [HttpGet]
    public IActionResult Index() => ShowAll();

    /// <param name="on">Each as the kind, a space and the channel.</param>
    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] string[] on)
    {
        var chosen = (on ?? []).ToHashSet(StringComparer.Ordinal);
        Change(row => row.IsOn = chosen.Contains($"{row.Kind} {row.Channel}"), Rows());
        return ShowAll(new("success", SystemSettingsTexts.Saved.ToString(texts)));
    }

    [HttpGet("{kind}/{channel}")]
    public IActionResult Edit(string kind, string channel) =>
        Find(kind, channel) is var (row, what, way) ? ShowOne(what, way, Typed(row.ArabicSubject, row.ArabicText, row.EnglishSubject, row.EnglishText)) : NotFound();

    /// <param name="preview">Shows how it reads and saves nothing.</param>
    [HttpPost("{kind}/{channel}"), ValidateAntiForgeryToken]
    public IActionResult SaveTexts(string kind, string channel, [FromForm] CustomerTextsForm form, [FromForm] bool preview)
    {
        ArgumentNullException.ThrowIfNull(form);
        if (Find(kind, channel) is not var (row, what, way))
            return NotFound();
        var typed = Typed(form.ArabicSubject, form.ArabicText, form.EnglishSubject, form.EnglishText);
        if (ProblemOf(what, typed) is string problem)
        {
            Response.StatusCode = StatusCodes.Status400BadRequest;
            return ShowOne(what, way, typed, new("danger", problem));
        }
        if (preview)
            return ShowOne(what, way, typed);
        Change(changed =>
        {
            (changed.ArabicSubject, changed.ArabicText) = OwnOf(what, CustomerLanguage.Arabic, typed);
            (changed.EnglishSubject, changed.EnglishText) = OwnOf(what, CustomerLanguage.English, typed);
        }, [row]);
        return ShowOne(what, way, typed, new("success", SystemSettingsTexts.Saved.ToString(texts)));
    }

    private static Dictionary<string, (string? Subject, string? Text)> Typed(string? arabicSubject, string? arabicText, string? englishSubject, string? englishText) => new()
    {
        [CustomerLanguage.Arabic] = (arabicSubject.TrimToNull(), arabicText.TrimToNull()?.ReplaceLineEndings("\n")),
        [CustomerLanguage.English] = (englishSubject.TrimToNull(), englishText.TrimToNull()?.ReplaceLineEndings("\n")),
    };

    /// <summary>What differs from the text of the application. The rest stays empty, so that it follows a better text of a later version.</summary>
    private (string? Subject, string? Text) OwnOf(CustomerNoticeKind kind, string language, Dictionary<string, (string? Subject, string? Text)> typed)
    {
        var (subject, text) = typed[language];
        return (subject == notices.DefaultSubject(kind, language) ? null : subject, text == notices.DefaultText(kind, language) ? null : text);
    }

    private string? ProblemOf(CustomerNoticeKind kind, Dictionary<string, (string? Subject, string? Text)> typed)
    {
        foreach (var (subject, text) in typed.Values)
        {
            if (subject?.Length > CustomerNoticeRow.LongestSubject || text?.Length > CustomerNoticeRow.LongestText)
                return string.Format(CultureInfo.CurrentCulture, CustomerNoticeTexts.TooLong.ToString(texts), CustomerNoticeRow.LongestSubject, CustomerNoticeRow.LongestText);
            // The goods take several lines, and a subject has one.
            if (CustomerNotices.MarksIn(text ?? "").Except(kind.AllMarks).Concat(CustomerNotices.MarksIn(subject ?? "").Except(kind.AllMarks.Where(mark => mark != CustomerNoticeKinds.Goods))).FirstOrDefault() is string unknown)
                return string.Format(CultureInfo.CurrentCulture, CustomerNoticeTexts.UnknownMark.ToString(texts), CustomerNotices.Mark(unknown));
        }
        return null;
    }

    private List<CustomerNoticeRow> Rows()
    {
        using var connection = connections.NewFor<CustomerNoticeRow>();
        return connection.List<CustomerNoticeRow>();
    }

    private (CustomerNoticeRow Row, CustomerNoticeKind Kind, ICustomerChannel Channel)? Find(string kind, string channel) =>
        CustomerNoticeKinds.All.FirstOrDefault(one => one.Key == kind) is CustomerNoticeKind what && channels.FirstOrDefault(one => one.Key == channel) is ICustomerChannel way
            && Rows().Find(row => row.Kind == kind && row.Channel == channel) is CustomerNoticeRow row ? (row, what, way) : null;

    private void Change(Action<CustomerNoticeRow> change, IEnumerable<CustomerNoticeRow> rows)
    {
        using var connection = connections.NewFor<CustomerNoticeRow>();
        using var work = new UnitOfWork(connection);
        foreach (var id in rows.Select(row => row.CustomerNoticeId!.Value).Order())
        {
            // Reading for the log locks the row until the end.
            var before = (CustomerNoticeRow)AuditLog.Read(connection, new CustomerNoticeRow(), id)!;
            var after = before.Clone();
            change(after);
            var changes = AuditLog.Compare(before, after).ToList();
            if (changes.Count == 0)
                continue;
            connection.UpdateById(new CustomerNoticeRow
            {
                CustomerNoticeId = id,
                IsOn = after.IsOn,
                ArabicSubject = after.ArabicSubject,
                ArabicText = after.ArabicText,
                EnglishSubject = after.EnglishSubject,
                EnglishText = after.EnglishText,
                UpdateDate = DateTime.UtcNow,
                UpdateUserId = int.Parse(User.GetIdentifier()!, CultureInfo.InvariantCulture),
            });
            log.Write(connection, AuditActions.Update, after, changes);
        }
        work.Commit();
    }

    private ViewResult ShowAll(AccountMessage? message = null)
    {
        var rows = Rows().ToLookup(row => row.Kind);
        return View("~/Modules/Sales/CustomerNotices/CustomerNotices.cshtml", new CustomerNoticesModel([.. channels],
            [.. CustomerNoticeKinds.All.Select(kind => new CustomerNoticeLine(kind, rows[kind.Key].ToDictionary(row => row.Channel!)))], reach.IsOpen, mail.Server() is not null, message));
    }

    private ViewResult ShowOne(CustomerNoticeKind kind, ICustomerChannel channel, Dictionary<string, (string? Subject, string? Text)> typed, AccountMessage? message = null)
    {
        CustomerText Show(string language, LocalText name)
        {
            var (subject, text) = (typed[language].Subject ?? notices.DefaultSubject(kind, language), typed[language].Text ?? notices.DefaultText(kind, language));
            var values = Sample(language);
            return new(language, name, subject, text, CustomerNotices.FillSubject(subject, values), CustomerNotices.FillText(text, values));
        }
        return View("~/Modules/Sales/CustomerNotices/CustomerNotice.cshtml",
            new CustomerNoticeModel(kind, channel, [Show(CustomerLanguage.Arabic, CustomerNoticeTexts.InArabic), Show(CustomerLanguage.English, CustomerNoticeTexts.InEnglish)], message));
    }

    private Dictionary<string, string> Sample(string language)
    {
        string Say(LocalText text) => registry.TryGet(language, text.Key, false) ?? text.ToString(texts);
        using var connection = connections.NewFor<CompanyRow>();
        var company = connection.ById<CompanyRow>(CompanyRow.FirstId);
        return new()
        {
            [CustomerNoticeKinds.Customer] = Say(CustomerNoticeTexts.SampleCustomer),
            [CustomerNoticeKinds.Order] = SampleOrder.ToString(CultureInfo.InvariantCulture),
            [CustomerNoticeKinds.Company] = (language == CustomerLanguage.English ? company.EnglishName : null) ?? company.ArabicName!,
            [CustomerNoticeKinds.Goods] = $"{CustomerNotices.GoodsLine(Say(CustomerNoticeTexts.SampleProduct), 2)}\n{CustomerNotices.GoodsLine(Say(CustomerNoticeTexts.SampleOther), 1)}",
            [CustomerNoticeKinds.Total] = CustomerNotices.Money(SampleAmount, language),
            [CustomerNoticeKinds.Amount] = CustomerNotices.Money(SampleAmount, language),
        };
    }
}

public sealed record CustomerTextsForm(string? ArabicSubject, string? ArabicText, string? EnglishSubject, string? EnglishText);
