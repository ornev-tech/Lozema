using System.Data;
using Lozema.Admin.Marks;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Sales;

/// <summary>Everybody who may see products sees all of them.</summary>
public sealed class ProductMarks : IMarkSubject
{
    public const string Subject = "product";

    public string Key => Subject;
    public string ViewRight => ProductPermissions.View;

    public bool Sees(IDbConnection connection, int userId, int id) => connection.Query<int>("""SELECT 1 FROM "Products" WHERE "ProductId" = @id""", new { id }).Any();

    /// <summary>Writes the marks of the signed-in person into the rows.</summary>
    internal static async Task AddAsync(IDbConnection connection, System.Security.Claims.ClaimsPrincipal person, IReadOnlyCollection<ProductRow> rows, CancellationToken cancellationToken)
    {
        var marks = await RecordMarks.OfAsync(connection, SavedViews.IdOf(person), Subject, [.. rows.Select(row => row.ProductId).OfType<int>()], cancellationToken);
        foreach (var row in rows)
            if (row.ProductId is int id && marks.Contains(id))
                row.Marks = string.Join(',', marks[id]);
    }
}
