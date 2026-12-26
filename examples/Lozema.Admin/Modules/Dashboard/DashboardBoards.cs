using System.Data;
using System.Security.Claims;
using System.Text.Json;
using Lozema.Admin.Audit;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Dashboard;

public sealed class PlacedPart
{
    public string Key { get; set; } = "";
    /// <summary>The width, in quarters of the page.</summary>
    public int Size { get; set; }
}

public sealed class BoardRequest : ServiceRequest
{
    /// <summary>In their order. Null for the standard dashboard.</summary>
    public List<PlacedPart>? Parts { get; set; }
}

/// <summary>LZ-ADM-14. Which parts of the dashboard a person sees, in which order and how wide.</summary>
public sealed class DashboardBoards(ISqlConnections connections, IPermissionService permissions)
{
    /// <summary>Every part, with the right that its services ask for. <c>board.ts</c> knows how each one looks.</summary>
    private static readonly Dictionary<string, string> Parts = new(StringComparer.Ordinal)
    {
        ["sales"] = OrderPermissions.View,
        ["orders"] = OrderPermissions.View,
        ["average"] = OrderPermissions.View,
        ["chart"] = OrderPermissions.View,
        ["latest"] = OrderPermissions.View,
        ["status"] = OrderPermissions.View,
        ["progress"] = OrderPermissions.View,
        ["categories"] = OrderPermissions.View + "&" + ProductPermissions.View,
        ["restock"] = ProductPermissions.View,
        ["enough"] = ProductPermissions.View,
        ["activity"] = AuditPermissions.Read,
    };

    public IReadOnlyList<string> Allowed() => [.. Parts.Where(part => permissions.HasPermission(part.Value)).Select(part => part.Key)];

    /// <summary>Null when the person has arranged nothing. A part whose right is gone is left out, and is there again with the right.</summary>
    public IReadOnlyList<PlacedPart>? Read(ClaimsPrincipal person)
    {
        using var connection = connections.NewByKey("Default");
        var stored = connection.Query<string>("""SELECT "Parts" FROM "DashboardBoards" WHERE "UserId" = @id""", new { id = SavedViews.IdOf(person) }).FirstOrDefault();
        if (stored is null)
            return null;
        var allowed = Allowed();
        return [.. JsonSerializer.Deserialize<List<PlacedPart>>(stored)!.Where(part => allowed.Contains(part.Key))];
    }

    public void Save(IDbConnection connection, ClaimsPrincipal person, IReadOnlyList<PlacedPart>? parts)
    {
        var id = SavedViews.IdOf(person);
        if (parts is null)
        {
            connection.Execute("""DELETE FROM "DashboardBoards" WHERE "UserId" = @id""", new { id });
            return;
        }
        var allowed = Allowed();
        if (parts.Any(part => part is null || part.Size is < 1 or > 4 || !allowed.Contains(part.Key)) || parts.DistinctBy(part => part.Key).Count() != parts.Count)
            throw new ValidationError("InvalidParts", nameof(BoardRequest.Parts), "Each part stands once, is one that this person may see, and is 1 to 4 quarters wide.");
        connection.Execute("""
            INSERT INTO "DashboardBoards" ("UserId", "Parts") VALUES (@id, @stored) ON CONFLICT ("UserId") DO UPDATE SET "Parts" = excluded."Parts"
            """, new { id, stored = JsonSerializer.Serialize(parts) });
    }
}
