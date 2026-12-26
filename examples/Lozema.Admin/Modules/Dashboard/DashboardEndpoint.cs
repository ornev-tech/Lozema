using System.Data;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Dashboard;

/// <summary>
/// One service for each part of the dashboard, so that a part fails, or is refused, without the others. The latest orders and the
/// products low in stock are the ordinary lists of <see cref="OrderEndpoint"/> and <see cref="ProductEndpoint"/>.
/// </summary>
[Route("Services/Dashboard/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(OrderPermissions.View + "|" + ProductPermissions.View)]
public sealed class DashboardEndpoint : ServiceEndpoint
{
    [HttpPost, ServiceAuthorize(OrderPermissions.View)]
    public SalesResponse Sales(IDbConnection connection, FiguresRequest request, [FromServices] DashboardFigures figures, [FromServices] OrderAccess access)
    {
        ArgumentNullException.ThrowIfNull(figures);
        ArgumentNullException.ThrowIfNull(access);
        return figures.Sales(connection, request, access.Sees("o"));
    }

    [HttpPost, ServiceAuthorize(OrderPermissions.View + "&" + ProductPermissions.View)]
    public TopCategoriesResponse TopCategories(IDbConnection connection, FiguresRequest request, [FromServices] DashboardFigures figures, [FromServices] OrderAccess access)
    {
        ArgumentNullException.ThrowIfNull(figures);
        ArgumentNullException.ThrowIfNull(access);
        return figures.TopCategories(connection, request, access.Sees("o"));
    }

    [HttpPost, ServiceAuthorize(OrderPermissions.View)]
    public ProgressResponse Progress(IDbConnection connection, FiguresRequest request, [FromServices] DashboardFigures figures, [FromServices] OrderAccess access)
    {
        ArgumentNullException.ThrowIfNull(figures);
        ArgumentNullException.ThrowIfNull(access);
        return figures.Progress(connection, request, access.Sees("o"));
    }

    [HttpPost, ServiceAuthorize(ProductPermissions.View)]
    public RestockResponse Restock(IDbConnection connection) => DashboardFigures.Restock(connection);

    /// <summary>Only the own dashboard.</summary>
    [HttpPost]
    public ServiceResponse SaveBoard(IUnitOfWork uow, BoardRequest request, [FromServices] DashboardBoards boards)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(boards);
        boards.Save(uow.Connection, User, request?.Parts);
        return new();
    }
}
