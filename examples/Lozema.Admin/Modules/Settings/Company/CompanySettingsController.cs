using System.Globalization;
using System.Net.Mail;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

/// <summary>AD-05.1. The names and the contact address of the company, for everyone who uses the application.</summary>
[Route("settings/company"), PageAuthorize(SettingsPermissions.System)]
public sealed class CompanySettingsController(ISqlConnections connections, AuditLog log, ITextLocalizer texts) : Controller
{
    [HttpGet]
    public IActionResult Index()
    {
        using var connection = connections.NewFor<CompanyRow>();
        var row = connection.ById<CompanyRow>(CompanyRow.FirstId);
        return Show(new(row.ArabicName, row.EnglishName, row.ContactEmail));
    }

    [HttpPost, ValidateAntiForgeryToken]
    public IActionResult Save([FromForm] string? arabicName, [FromForm] string? englishName, [FromForm] string? contactEmail)
    {
        var (arabic, english, email) = (arabicName.TrimToNull(), englishName.TrimToNull(), contactEmail.TrimToNull());
        var typed = new CompanyForm(arabic, english, email);
        if (arabic is null)
            return Wrong(typed, nameof(CompanyForm.ArabicName), CompanyTexts.NameNeeded);
        if (arabic.Length > CompanyForm.LongestName)
            return Wrong(typed, nameof(CompanyForm.ArabicName), CompanyTexts.NameTooLong);
        if (english?.Length > CompanyForm.LongestName)
            return Wrong(typed, nameof(CompanyForm.EnglishName), CompanyTexts.NameTooLong);
        if (email is not null && (email.Length > CompanyForm.LongestEmail || !MailAddress.TryCreate(email, out var read) || read.Address != email))
            return Wrong(typed, nameof(CompanyForm.ContactEmail), AccountTexts.WrongEmail);

        using var connection = connections.NewFor<CompanyRow>();
        using var work = new UnitOfWork(connection);
        var before = AuditLog.Read(connection, new CompanyRow(), CompanyRow.FirstId);
        connection.UpdateById(new CompanyRow
        {
            CompanyId = CompanyRow.FirstId,
            ArabicName = arabic,
            EnglishName = english,
            ContactEmail = email,
            UpdateDate = DateTime.UtcNow,
            UpdateUserId = int.Parse(User.GetIdentifier()!, CultureInfo.InvariantCulture),
        });
        var after = AuditLog.Read(connection, new CompanyRow(), CompanyRow.FirstId)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(before, after));
        work.Commit();
        return Show(typed, new("success", SystemSettingsTexts.Saved.ToString(texts)));
    }

    /// <summary>The fields keep what was typed.</summary>
    private ViewResult Wrong(CompanyForm typed, string field, LocalText problem)
    {
        Response.StatusCode = StatusCodes.Status400BadRequest;
        return Show(typed, new("danger", problem.ToString(texts)), field);
    }

    private ViewResult Show(CompanyForm form, AccountMessage? message = null, string? wrongField = null) =>
        View("~/Modules/Settings/Company/Company.cshtml", new CompanyModel(form, message, wrongField));
}

public sealed record CompanyForm(string? ArabicName, string? EnglishName, string? ContactEmail)
{
    public const int LongestName = 200, LongestEmail = 100;
}

public sealed record CompanyModel(CompanyForm Form, AccountMessage? Message, string? WrongField);

[NestedLocalTexts(Prefix = "Site.Company.")]
public static class CompanyTexts
{
    public static readonly LocalText Title = "بيانات المنشأة";
    public static readonly LocalText Help = "تؤثر في كل المستخدمين.";
    public static readonly LocalText ArabicName = "اسم المنشأة بالعربية";
    public static readonly LocalText ArabicNameHint = "يظهر في رسائل البريد العربية.";
    public static readonly LocalText EnglishName = "اسم المنشأة بالإنجليزية";
    public static readonly LocalText EnglishNameHint = "يظهر في رسائل البريد الإنجليزية. إذا تركته فارغًا يظهر الاسم العربي.";
    public static readonly LocalText ContactEmail = "بريد التواصل";
    public static readonly LocalText ContactEmailHint = "تصل إليه الردود على رسائل النظام. إذا تركته فارغًا تصل الردود إلى بريد المرسل.";
    public static readonly LocalText Currency = "العملة";
    public static readonly LocalText CurrencyValue = "ريال سعودي (SAR)";
    public static readonly LocalText CurrencyHint = "ثابتة، لأن الأسعار والطلبات محفوظة بها.";
    public static readonly LocalText NameNeeded = "أدخل اسم المنشأة بالعربية.";
    public static readonly LocalText NameTooLong = "اسم المنشأة أطول من 200 حرف.";
}
