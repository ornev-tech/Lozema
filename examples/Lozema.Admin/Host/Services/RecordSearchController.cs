using System.Text.Json;
using System.Text.Json.Serialization;
using Lozema.Admin.Administration;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Host.Services;

/// <param name="Other">The name in the other language, which people also know it by.</param>
public sealed record FoundRecord(string Title, string? Other, string? Detail, string Url, string Icon);
public sealed record FoundGroup(string Name, IReadOnlyList<FoundRecord> Items);

/// <summary>
/// The records of the search in the header. The form of the answer is in src/Lozema.Core/components/shell/shell.md. Every group is
/// the ordinary list of its module, so it finds the same, and a group that the person may not open is not even asked for.
/// </summary>
[Authorize]
public sealed class RecordSearchController(ISqlConnections connections, IPermissionService permissions, ITextLocalizer texts) : Controller
{
    public const string Address = "~/search";
    private const int MostOfEach = 5;
    private const int LongestQuery = 100;
    private static readonly JsonSerializerOptions Form = new(JsonSerializerDefaults.Web) { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };

    [HttpGet(Address), ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Find(string? q, [FromServices] IProductListHandler products, [FromServices] IOrderListHandler orders,
        [FromServices] IUserListHandler people, CancellationToken cancellationToken)
    {
        var asked = (q?.Length > LongestQuery ? q[..LongestQuery] : q ?? "").Trim();
        var found = new List<FoundGroup>();
        if (asked.Length > 0)
        {
            var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
            var mayEdit = permissions.HasPermission(ProductPermissions.Edit);
            await AddAsync(ProductPermissions.View, ProductTexts.Title, products, product => new(
                (isEnglish ? product.EnglishName : null) ?? product.ArabicName!, isEnglish ? product.ArabicName : product.EnglishName, product.Code,
                mayEdit ? Url.Content($"~/products/{product.ProductId}") : ListOf("products", product.Code!), "box"));
            var statuses = EnumNames.Of(typeof(OrderStatus), texts);
            await AddAsync(OrderPermissions.View, OrderTexts.Title, orders, order => new(
                $"{OrderTexts.Order.ToString(texts)} {order.OrderId}", null, $"{order.CustomerName} · {statuses[order.Status!]}", Url.Content($"~/orders/{order.OrderId}"), "cart"));
            await AddAsync(AdministrationPermissions.Security, PeopleTexts.People, people, person => new(
                person.DisplayName!, null, person.Username, ListOf("people", person.Username!), "user"));
        }
        return Json(found, Form);

        async Task AddAsync<TRow>(string permission, LocalText name, IListHandlerAsync<TRow> list, Func<TRow, FoundRecord> show) where TRow : class, IRow, new()
        {
            if (!permissions.HasPermission(permission))
                return;
            using var connection = connections.NewFor<TRow>();
            var answer = await list.ListAsync(connection, new ListRequest { ContainsText = asked, Take = MostOfEach, ExcludeTotalCount = true }, cancellationToken);
            if (answer.Entities.Count > 0)
                found.Add(new(name.ToString(texts), [.. answer.Entities.Select(show)]));
        }
    }

    /// <summary>The list with only this record in it, for a record without a page of its own.</summary>
    private string ListOf(string page, string name) => $"{Url.Content("~/" + page)}?q={Uri.EscapeDataString(name)}";
}
