using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

/// <summary>What the scripts of the pages need to know of the server, in the language of the reader.</summary>
public sealed class OrderPageModel
{
    public int? OrderId { get; init; }
    public required IReadOnlyDictionary<string, string> Statuses { get; init; }
    public required IReadOnlyDictionary<string, string> Payments { get; init; }
    /// <summary>In which a customer can be written to.</summary>
    public required IReadOnlyDictionary<string, string> Languages { get; init; }
    /// <summary>The page hides what the reader may not do. The service refuses it in any case.</summary>
    public bool MayChange { get; init; }
    public bool MayEdit { get; init; }
    public bool MayCancel { get; init; }
    public bool MayReturn { get; init; }
    public bool MayApproveReturns { get; init; }
    public bool MayRecordPayments { get; init; }
    public bool MayApproveRefunds { get; init; }
    public bool MayCompleteRefunds { get; init; }
    public required IReadOnlyDictionary<string, string> RefundStatuses { get; init; }
    public required IReadOnlyDictionary<string, string> MoneyKinds { get; init; }
    public required IReadOnlyDictionary<string, string> ReturnStatuses { get; init; }
    /// <summary>Only for the list.</summary>
    public SavedViewsResponse? Views { get; init; }
}

[PageAuthorize(OrderPermissions.View)]
public sealed class OrderPage(ITextLocalizer texts, IPermissionService permissions, ISqlConnections connections, OrderAccess access, SavedViews views) : Controller
{
    [HttpGet("~/orders")]
    public IActionResult Index() => View("~/Modules/Sales/Orders/OrdersPage.cshtml", Model(null));

    [HttpGet("~/orders/{id:int}")]
    public IActionResult Details(int id)
    {
        using var connection = connections.NewFor<OrderRow>();
        return access.MaySee(connection, id) ? View("~/Modules/Sales/Orders/OrderPage.cshtml", Model(id)) : NotFound();
    }

    [HttpGet("~/orders/new"), PageAuthorize(OrderPermissions.Edit)]
    public IActionResult Add() => View("~/Modules/Sales/Orders/OrderDraftPage.cshtml", Model(null));

    /// <summary>Only a draft. Any other order opens as it is.</summary>
    [HttpGet("~/orders/{id:int}/edit"), PageAuthorize(OrderPermissions.Edit)]
    public IActionResult Edit(int id)
    {
        using var connection = connections.NewFor<OrderRow>();
        return access.MaySee(connection, id) && connection.Exists<OrderRow>(OrderRow.Fields.OrderId == id & OrderRow.Fields.Status == OrderStatus.New)
            ? View("~/Modules/Sales/Orders/OrderDraftPage.cshtml", Model(id)) : RedirectToAction(nameof(Details), new { id });
    }

    private OrderPageModel Model(int? id) => new()
    {
        OrderId = id,
        Statuses = EnumNames.Of(typeof(OrderStatus), texts),
        Payments = EnumNames.Of(typeof(Payment), texts),
        Languages = EnumNames.Of(typeof(CustomerLanguage), texts),
        ReturnStatuses = EnumNames.Of(typeof(ReturnStatus), texts),
        MayEdit = permissions.HasPermission(OrderPermissions.Edit),
        MayChange = permissions.HasPermission(OrderPermissions.ChangeStatus),
        Views = id is null ? views.Read(User, "orders") : null,
        MayCancel = permissions.HasPermission(OrderPermissions.Cancel),
        MayReturn = permissions.HasPermission(OrderPermissions.Returns),
        MayApproveReturns = permissions.HasPermission(OrderPermissions.ApproveReturns),
        MayRecordPayments = permissions.HasPermission(OrderPermissions.Payments),
        MayApproveRefunds = permissions.HasPermission(OrderPermissions.ApproveRefunds),
        MayCompleteRefunds = permissions.HasPermission(OrderPermissions.CompleteRefunds),
        RefundStatuses = EnumNames.Of(typeof(RefundStatus), texts),
        MoneyKinds = EnumNames.Of(typeof(MoneyKind), texts),
    };
}
