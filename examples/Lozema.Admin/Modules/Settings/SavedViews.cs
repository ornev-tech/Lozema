using Lozema.Admin.Tasks;
using System.Data;
using System.Security.Claims;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Inventory;
using Lozema.Admin.Sales;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

public sealed class SavedView
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public bool Shared { get; set; }
    /// <summary>This person may open it and not change it.</summary>
    public bool ReadOnly { get; set; }
    /// <summary>Stands first for this person.</summary>
    public bool Favorite { get; set; }
    /// <summary>Who made a shared one.</summary>
    public string? Owner { get; set; }
    /// <summary>What the page of the list wrote. The server only keeps it: the list service checks every filter again when it is used.</summary>
    public string Content { get; set; } = "";
}

/// <summary>The views of one list that this person sees. A page has them from the start, and every service answers with them.</summary>
public sealed class SavedViewsResponse : ServiceResponse
{
    public required IReadOnlyList<SavedView> Views { get; init; }
    /// <summary>The view that the list opens with. Null for the standard one.</summary>
    public int? First { get; init; }
    public bool CanShare { get; init; }
    /// <summary>How this person arranged the list, as its page wrote it. Null for the usual look.</summary>
    public string? Layout { get; init; }
    /// <summary>The view that was just saved.</summary>
    public int? Saved { get; init; }
}

public class SavedViewRequest : ServiceRequest
{
    public string? List { get; set; }
    /// <summary>Null for a new view, and for the standard one in SetFirst.</summary>
    public int? Id { get; set; }
}

/// <summary>What is null stays as it is. A new view needs all of it.</summary>
public sealed class SavedViewSaveRequest : SavedViewRequest
{
    public string? Name { get; set; }
    public bool? Shared { get; set; }
    public string? Content { get; set; }
}

public sealed class SavedViewFavoriteRequest : SavedViewRequest
{
    public bool Favorite { get; set; }
}

public sealed class ListLayoutRequest : ServiceRequest
{
    public string? List { get; set; }
    /// <summary>What the page wrote. Null goes back to the usual look.</summary>
    public string? Content { get; set; }
}

/// <summary>
/// LZ-GRD-12. A person changes only the own views. A shared one is seen by everyone who may open the list, and changed by everyone who
/// may share. When it is no longer shared, it goes back to the person who made it.
/// </summary>
public sealed class SavedViews(ISqlConnections connections, IPermissionService permissions, ITextLocalizer texts)
{
    /// <summary>For each person and list, so that nobody can fill the database.</summary>
    public const int Most = 50;
    private const int LongestName = 80;
    private const int LongestContent = 4000;
    private const int LongestLayout = 4000;
    private const string Seen = """v."List" = @list AND (v."Shared" OR v."UserId" = @userId)""";

    /// <summary>The lists that have views, each with the right that opens it.</summary>
    private static readonly Dictionary<string, string> Lists = new(StringComparer.Ordinal)
    {
        ["orders"] = OrderPermissions.View,
        ["products"] = ProductPermissions.View,
        ["refunds"] = OrderPermissions.View,
        ["movements"] = InventoryPermissions.View,
        ["audit"] = AuditPermissions.Read,
        ["people"] = AdministrationPermissions.Security,
        ["reports"] = OrderPermissions.View,
        ["tasks"] = TaskPermissions.View,
        ["board"] = TaskPermissions.View,
        ["archive"] = TaskPermissions.View,
    };

    private bool CanShare => permissions.HasPermission(SettingsPermissions.ShareViews);

    public static int IdOf(ClaimsPrincipal person) => int.TryParse(person.GetIdentifier(), CultureInfo.InvariantCulture, out var id) ? id
        : throw new ValidationError("NotLoggedIn", "Nobody is signed in.");

    public SavedViewsResponse Read(ClaimsPrincipal person, string? list)
    {
        using var connection = connections.NewByKey("Default");
        return Read(connection, IdOf(person), Checked(list));
    }

    public SavedViewsResponse Save(IDbConnection connection, int userId, SavedViewSaveRequest? request)
    {
        var list = Checked(request?.List);
        var (id, name, shared, content) = (request!.Id, request.Name?.Trim(), request.Shared, request.Content);
        if (name is { Length: 0 or > LongestName })
            throw new ValidationError("InvalidName", nameof(request.Name), $"A name has 1 to {LongestName} letters.");
        if (content is { Length: > LongestContent })
            throw new ValidationError("InvalidContent", nameof(request.Content), SavedViewTexts.TooLong.ToString(texts));
        if (id is int stored)
        {
            var old = Changeable(connection, userId, list, stored);
            if (shared == true && !CanShare)
                throw Refused();
            CheckName(name ?? old.Name, shared ?? old.Shared, old.Owner, stored);
            connection.Execute("""
                UPDATE "SavedViews" SET "Name" = coalesce(@name, "Name"), "Shared" = coalesce(@shared, "Shared"), "Content" = coalesce(@content, "Content") WHERE "SavedViewId" = @stored
                """, new { stored, name, shared, content });
        }
        else
        {
            if (name is null || shared is null || content is null)
                throw new ValidationError("MissingValue", "A new view needs Name, Shared and Content.");
            if (shared.Value && !CanShare)
                throw Refused();
            // One new view of a person after the other, so that two at once cannot pass the limit.
            connection.Execute("""SELECT 1 FROM "Users" WHERE "UserId" = @userId FOR NO KEY UPDATE""", new { userId });
            if (connection.Query<long>("""SELECT count(*) FROM "SavedViews" WHERE "UserId" = @userId AND "List" = @list""", new { userId, list }).Single() >= Most)
                throw new ValidationError("TooMany", null, string.Format(CultureInfo.CurrentCulture, SavedViewTexts.TooMany.ToString(texts), Most));
            CheckName(name, shared.Value, userId, null);
            id = connection.Query<int>("""
                INSERT INTO "SavedViews" ("List", "UserId", "Name", "Shared", "Content") VALUES (@list, @userId, @name, @shared, @content) RETURNING "SavedViewId"
                """, new { list, userId, name, shared, content }).Single();
        }
        return Read(connection, userId, list, id);

        void CheckName(string wanted, bool isShared, int owner, int? except)
        {
            if (connection.Query<int>("""
                SELECT 1 FROM "SavedViews" WHERE "List" = @list AND lower("Name") = lower(@wanted) AND "Shared" = @isShared AND ("Shared" OR "UserId" = @owner)
                AND "SavedViewId" <> @except
                """, new { list, wanted, isShared, owner, except = except ?? 0 }).Any())
                throw new ValidationError("NameTaken", nameof(request.Name), SavedViewTexts.NameTaken.ToString(texts));
        }
    }

    public SavedViewsResponse Delete(IDbConnection connection, int userId, SavedViewRequest? request)
    {
        var list = Checked(request?.List);
        Changeable(connection, userId, list, request!.Id ?? 0);
        connection.Execute("""DELETE FROM "SavedViews" WHERE "SavedViewId" = @id""", new { id = request.Id });
        return Read(connection, userId, list);
    }

    public SavedViewsResponse SetFirst(IDbConnection connection, int userId, SavedViewRequest? request)
    {
        var list = Checked(request?.List);
        if (request!.Id is int id)
        {
            if (connection.Execute($"""
                INSERT INTO "FirstViews" ("UserId", "List", "SavedViewId") SELECT @userId, @list, v."SavedViewId" FROM "SavedViews" v WHERE v."SavedViewId" = @id AND {Seen}
                ON CONFLICT ("UserId", "List") DO UPDATE SET "SavedViewId" = excluded."SavedViewId"
                """, new { userId, list, id }) == 0)
                throw Gone();
        }
        else
            connection.Execute("""DELETE FROM "FirstViews" WHERE "UserId" = @userId AND "List" = @list""", new { userId, list });
        return Read(connection, userId, list);
    }

    /// <summary>A mark of this person alone, so it needs no right to change the view.</summary>
    public SavedViewsResponse SetFavorite(IDbConnection connection, int userId, SavedViewFavoriteRequest? request)
    {
        var list = Checked(request?.List);
        var id = request!.Id ?? 0;
        if (!connection.Query<int>($"""SELECT 1 FROM "SavedViews" v WHERE v."SavedViewId" = @id AND {Seen}""", new { id, list, userId }).Any())
            throw Gone();
        connection.Execute(request.Favorite
            ? """INSERT INTO "FavoriteViews" ("UserId", "SavedViewId") VALUES (@userId, @id) ON CONFLICT DO NOTHING"""
            : """DELETE FROM "FavoriteViews" WHERE "UserId" = @userId AND "SavedViewId" = @id""", new { userId, id });
        return Read(connection, userId, list);
    }

    /// <summary>Only for this person. It decides nothing but the look: the list service sends the same rows and fields.</summary>
    public void SetLayout(IDbConnection connection, int userId, ListLayoutRequest? request)
    {
        var (list, content) = (Checked(request?.List), request!.Content);
        if (content is { Length: > LongestLayout })
            throw new ValidationError("InvalidContent", nameof(request.Content), "The layout is too long.");
        if (content is null)
            connection.Execute("""DELETE FROM "ListLayouts" WHERE "UserId" = @userId AND "List" = @list""", new { userId, list });
        else
            connection.Execute("""
                INSERT INTO "ListLayouts" ("UserId", "List", "Content") VALUES (@userId, @list, @content) ON CONFLICT ("UserId", "List") DO UPDATE SET "Content" = excluded."Content"
                """, new { userId, list, content });
    }

    private SavedViewsResponse Read(IDbConnection connection, int userId, string list, int? saved = null)
    {
        var canShare = CanShare;
        // One row for each view, and one without a view when there is none: the layout stands in all of them.
        var rows = connection.Query<ViewRow>($"""
            SELECT coalesce(v."SavedViewId", 0) AS "Id", coalesce(v."Name", '') AS "Name", coalesce(v."Shared", false) AS "Shared", coalesce(v."Shared" AND NOT @canShare, false) AS "ReadOnly",
                coalesce(v."Content", '') AS "Content", f."SavedViewId" IS NOT NULL AS "IsFirst", l."Content" AS "Layout",
                s."SavedViewId" IS NOT NULL AS "Favorite", CASE WHEN v."Shared" THEN u."DisplayName" END AS "Owner"
            FROM (SELECT 1) one LEFT JOIN "ListLayouts" l ON l."UserId" = @userId AND l."List" = @list LEFT JOIN "SavedViews" v ON {Seen}
                LEFT JOIN "FirstViews" f ON f."SavedViewId" = v."SavedViewId" AND f."UserId" = @userId AND f."List" = @list
                LEFT JOIN "FavoriteViews" s ON s."SavedViewId" = v."SavedViewId" AND s."UserId" = @userId LEFT JOIN "Users" u ON u."UserId" = v."UserId"
            ORDER BY v."Name", v."SavedViewId"
            """, new { list, userId, canShare }).ToList();
        var views = rows.Where(row => row.Id > 0).ToList();
        return new()
        {
            Views = [.. views.Select(row => new SavedView { Id = row.Id, Name = row.Name, Shared = row.Shared, ReadOnly = row.ReadOnly, Favorite = row.Favorite, Owner = row.Owner, Content = row.Content })],
            // A view that is no longer shared is not the first one of somebody else any more.
            First = views.Find(row => row.IsFirst)?.Id,
            CanShare = canShare,
            Layout = rows[0].Layout,
            Saved = saved,
        };
    }

    private sealed class ViewRow
    {
        public int Id { get; set; }
        public string Name { get; set; } = "";
        public bool Shared { get; set; }
        public bool ReadOnly { get; set; }
        public bool Favorite { get; set; }
        public string? Owner { get; set; }
        public string Content { get; set; } = "";
        public bool IsFirst { get; set; }
        public string? Layout { get; set; }
    }

    private string Checked(string? list)
    {
        // A list that nobody knows is refused in the same way as one without the right.
        if (list is null || !Lists.TryGetValue(list, out var right))
            throw new ValidationError("AccessDenied", "List", "The list has no views.");
        permissions.ValidatePermission(right, texts);
        return list;
    }

    /// <summary>Locks the view. One that this person does not see counts as gone, so nobody learns what others keep.</summary>
    private (int Owner, string Name, bool Shared) Changeable(IDbConnection connection, int userId, string list, int id)
    {
        var view = connection.Query<SavedView>($"""
            SELECT v."UserId" AS "Id", v."Name", v."Shared" FROM "SavedViews" v WHERE v."SavedViewId" = @id AND {Seen} FOR UPDATE
            """, new { id, list, userId }).FirstOrDefault() ?? throw Gone();
        // The number read here is that of the person who made it.
        return view.Shared && !CanShare ? throw Refused() : (view.Id, view.Name, view.Shared);
    }

    private ValidationError Gone() => new("EntityNotFound", null, SavedViewTexts.Gone.ToString(texts));

    private ValidationError Refused() => new("AccessDenied", null, SavedViewTexts.MayNotShare.ToString(texts));
}

[Route("Services/Settings/SavedView/[action]")]
[ConnectionKey("Default"), ServiceAuthorize]
public sealed class SavedViewEndpoint(SavedViews views) : ServiceEndpoint
{
    [HttpPost]
    public SavedViewsResponse List(SavedViewRequest request) => views.Read(User, request?.List);

    [HttpPost]
    public SavedViewsResponse Save(IUnitOfWork uow, SavedViewSaveRequest request) => views.Save(Of(uow), UserId, request);

    [HttpPost]
    public SavedViewsResponse Delete(IUnitOfWork uow, SavedViewRequest request) => views.Delete(Of(uow), UserId, request);

    [HttpPost]
    public SavedViewsResponse SetFirst(IUnitOfWork uow, SavedViewRequest request) => views.SetFirst(Of(uow), UserId, request);

    [HttpPost]
    public SavedViewsResponse SetFavorite(IUnitOfWork uow, SavedViewFavoriteRequest request) => views.SetFavorite(Of(uow), UserId, request);

    [HttpPost]
    public ServiceResponse SetLayout(IUnitOfWork uow, ListLayoutRequest request)
    {
        views.SetLayout(Of(uow), UserId, request);
        return new();
    }

    private int UserId => SavedViews.IdOf(User);

    private static IDbConnection Of(IUnitOfWork uow) => (uow ?? throw new ArgumentNullException(nameof(uow))).Connection;
}

[NestedLocalTexts(Prefix = "Site.SavedViews.")]
public static class SavedViewTexts
{
    public static readonly LocalText NameTaken = "يوجد عرض بهذا الاسم.";
    public static readonly LocalText TooMany = "لكل قائمة {0} عرضًا على الأكثر. احذف عرضًا لا تحتاجه.";
    public static readonly LocalText TooLong = "شروط هذا العرض أطول من أن تُحفظ.";
    public static readonly LocalText Gone = "لم يعد هذا العرض موجودًا.";
    public static readonly LocalText Partial = "لم يُفتح العرض كاملًا، لأن جزءًا من شروطه لم يعد متاحًا لك.";
    public static readonly LocalText NotKept = "لم يُحفظ شكل القائمة للمرة القادمة.";
    public static readonly LocalText MayNotShare = "ليست لديك صلاحية مشاركة طرق العرض.";
}
