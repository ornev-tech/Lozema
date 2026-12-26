using System.Data;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

public sealed record OrderMessagesModel(int OrderId, string? Email, string Language, IReadOnlyDictionary<string, string> Languages, IReadOnlyList<MailLine> Messages, bool MayEdit, bool IsLive, AccountMessage? Message);

/// <summary>Where the customer of one order is written to, and every letter that was written.</summary>
[Route("orders/{id:int}/messages"), PageAuthorize(OrderPermissions.View)]
public sealed class OrderMessagesController(ISqlConnections connections, AuditLog log, CustomerReach reach, OrderAccess access, IPermissionService permissions, ITextLocalizer texts) : Controller
{
    [HttpGet, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Index(int id) => Show(id);

    /// <summary>Also after the draft, because an address can be wrong. What has not left yet goes to the new one.</summary>
    [HttpPost, ValidateAntiForgeryToken, PageAuthorize(OrderPermissions.Edit)]
    public IActionResult Save(int id, [FromForm] string? email, [FromForm] string? language)
    {
        var address = email.TrimToNull();
        var problem = !CustomerContact.IsAddress(address) ? SalesTexts.WrongCustomerEmail
            : language is null || !StringEnum.GetValues<CustomerLanguage>().Contains(language) ? SalesTexts.WrongCustomerLanguage : null;
        if (problem is not null)
        {
            Response.StatusCode = StatusCodes.Status400BadRequest;
            return Show(id, new("danger", problem.ToString(texts)), address);
        }
        using var connection = connections.NewFor<OrderRow>();
        using var work = new UnitOfWork(connection);
        if (!access.MaySee(connection, id) || AuditLog.Read(connection, new OrderRow(), id) is not OrderRow before)
            return NotFound();
        var after = before.Clone();
        (after.CustomerEmail, after.CustomerLanguage) = (address, language);
        var changes = AuditLog.Compare(before, after).ToList();
        if (changes.Count > 0)
        {
            connection.Execute("""UPDATE "Orders" SET "CustomerEmail" = @address, "CustomerLanguage" = @language, "UpdateDate" = now(), "UpdateUserId" = @user WHERE "OrderId" = @id""",
                new { address, language, user = int.Parse(User.GetIdentifier()!, CultureInfo.InvariantCulture), id });
            MailOutbox.Redirect(connection, CustomerNoticeKinds.Prefix, id, address);
            log.Write(connection, AuditActions.Update, after, changes);
        }
        work.Commit();
        return Show(id, new("success", SystemSettingsTexts.Saved.ToString(texts)));
    }

    /// <param name="typed">A wrong address stays in its field.</param>
    private IActionResult Show(int id, AccountMessage? message = null, string? typed = null)
    {
        using var connection = connections.NewFor<OrderRow>();
        return access.MaySee(connection, id) && connection.TryById<OrderRow>(id, query => query.Select(OrderRow.Fields.CustomerEmail).Select(OrderRow.Fields.CustomerLanguage)) is OrderRow order
            ? View("~/Modules/Sales/CustomerNotices/OrderMessages.cshtml", new OrderMessagesModel(id, typed ?? order.CustomerEmail, order.CustomerLanguage!,
                EnumNames.Of(typeof(CustomerLanguage), texts), MailOutbox.About(connection, CustomerNoticeKinds.Prefix, id), permissions.HasPermission(OrderPermissions.Edit), reach.IsOpen, message))
            : NotFound();
    }
}
