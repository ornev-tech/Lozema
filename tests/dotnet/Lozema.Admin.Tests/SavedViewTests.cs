using System.Net;
using System.Text.Json;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>LZ-GRD-12: saved views of a list, for one person and for everyone.</summary>
public sealed class SavedViewTests(AdminServer server)
{
    [Fact]
    public async Task A_person_keeps_views_that_nobody_else_sees()
    {
        using var one = await server.WithRightsAsync("test-views-one", OrderPermissions.View);
        using var two = await server.WithRightsAsync("test-views-two", OrderPermissions.View);
        var saved = await AskAsync(one, "Save", new { List = "orders", Name = " الكبيرة ", Shared = false, Content = "q=total%3E100" });
        var id = saved.GetProperty("Saved").GetInt32();
        Assert.Equal("الكبيرة|q=total%3E100", Show(Assert.Single(Views(saved))));
        Assert.Empty(Views(await AskAsync(two, "List", new { List = "orders" })));

        // For somebody else it does not exist, whatever is tried.
        foreach (var service in new[] { "Save", "Delete", "SetFirst" })
            Assert.Equal("EntityNotFound", await ErrorAsync(two, service, new { List = "orders", Id = id }));
        // Two people may use the same name, and one person may not, also with other letters.
        await AskAsync(two, "Save", new { List = "orders", Name = "الكبيرة", Shared = false, Content = "" });
        await AskAsync(one, "Save", new { List = "orders", Name = "Large", Shared = false, Content = "" });
        Assert.Equal("NameTaken", await ErrorAsync(one, "Save", new { List = "orders", Name = "LARGE", Shared = false, Content = "" }));
        Assert.Equal("NameTaken", await ErrorAsync(one, "Save", new { List = "orders", Id = id, Name = "large" }));

        // Only what is sent changes.
        Assert.Contains("الكبيرة|status=new", Views(await AskAsync(one, "Save", new { List = "orders", Id = id, Content = "status=new" })).Select(Show));
        Assert.Contains("الجديدة|status=new", Views(await AskAsync(one, "Save", new { List = "orders", Id = id, Name = "الجديدة", Shared = false })).Select(Show));

        // The page has the views and the first of them from the start. Deleting it brings the standard view back.
        Assert.Equal(id, (await AskAsync(one, "SetFirst", new { List = "orders", Id = id })).GetProperty("First").GetInt32());
        Assert.Contains($"\"First\":{id}", await one.GetStringAsync(new Uri("/orders", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
        Assert.False((await AskAsync(one, "Delete", new { List = "orders", Id = id })).TryGetProperty("First", out _));
    }

    [Fact]
    public async Task Each_person_arranges_a_list_alone_and_finds_it_so_on_the_page()
    {
        using var one = await server.WithRightsAsync("test-layout-one", ProductPermissions.View);
        using var two = await server.WithRightsAsync("test-layout-two", ProductPermissions.View);
        const string layout = """{"cards":true}""";
        await AskAsync(one, "SetLayout", new { List = "products", Content = """{"cards":false}""" });
        await AskAsync(one, "SetLayout", new { List = "products", Content = layout });
        Assert.Equal(layout, (await AskAsync(one, "List", new { List = "products" })).GetProperty("Layout").GetString());
        Assert.False((await AskAsync(two, "List", new { List = "products" })).TryGetProperty("Layout", out _));
        Assert.Contains("\"Layout\":", await one.GetStringAsync(new Uri("/products", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);

        // The list needs its right, and nobody can fill the database.
        Assert.Equal("AccessDenied", await ErrorAsync(one, "SetLayout", new { List = "orders", Content = layout }));
        Assert.Equal("AccessDenied", await ErrorAsync(one, "SetLayout", new { List = "none", Content = layout }));
        Assert.Equal("InvalidContent", await ErrorAsync(one, "SetLayout", new { List = "products", Content = new string('x', 4001) }));
        await AskAsync(one, "SetLayout", new { List = "products" });
        Assert.False((await AskAsync(one, "List", new { List = "products" })).TryGetProperty("Layout", out _));
    }

    [Fact]
    public async Task A_shared_view_is_for_everyone_who_may_open_the_list_and_changed_only_with_the_right()
    {
        using var maker = await server.WithRightsAsync("test-views-maker", ProductPermissions.View, SettingsPermissions.ShareViews);
        using var other = await server.WithRightsAsync("test-views-other", ProductPermissions.View, SettingsPermissions.ShareViews);
        using var reader = await server.WithRightsAsync("test-views-reader", ProductPermissions.View);
        Assert.Equal("AccessDenied", await ErrorAsync(reader, "Save", new { List = "products", Name = "للجميع", Shared = true, Content = "" }));

        var id = (await AskAsync(maker, "Save", new { List = "products", Name = "للجميع", Shared = true, Content = "stock=low" })).GetProperty("Saved").GetInt32();
        var seen = await AskAsync(reader, "SetFirst", new { List = "products", Id = id });
        Assert.True(Assert.Single(Views(seen)).GetProperty("ReadOnly").GetBoolean());
        Assert.False(seen.TryGetProperty("CanShare", out var canShare) && canShare.GetBoolean());
        foreach (var service in new[] { "Save", "Delete" })
            Assert.Equal("AccessDenied", await ErrorAsync(reader, service, new { List = "products", Id = id }));
        Assert.Equal("NameTaken", await ErrorAsync(other, "Save", new { List = "products", Name = "للجميع", Shared = true, Content = "" }));

        // An own view cannot be shared without the right either.
        var own = (await AskAsync(reader, "Save", new { List = "products", Name = "لي", Shared = false, Content = "" })).GetProperty("Saved").GetInt32();
        Assert.Equal("AccessDenied", await ErrorAsync(reader, "Save", new { List = "products", Id = own, Shared = true }));

        // No longer shared: it goes back to its maker, and is nobody else's first view any more.
        Assert.Empty(Views(await AskAsync(other, "Save", new { List = "products", Id = id, Shared = false })));
        Assert.False((await AskAsync(reader, "List", new { List = "products" })).TryGetProperty("First", out _));
        Assert.Equal("للجميع|stock=low", Show(Assert.Single(Views(await AskAsync(maker, "List", new { List = "products" })))));
    }

    [Fact]
    public async Task A_favorite_belongs_to_one_person_also_on_a_shared_view()
    {
        using var maker = await server.WithRightsAsync("test-favorite-maker", ProductPermissions.View, SettingsPermissions.ShareViews);
        using var reader = await server.WithRightsAsync("test-favorite-reader", ProductPermissions.View);
        var id = (await AskAsync(maker, "Save", new { List = "products", Name = "المفضل", Shared = true, Content = "" })).GetProperty("Saved").GetInt32();
        var own = (await AskAsync(maker, "Save", new { List = "products", Name = "خاص", Shared = false, Content = "" })).GetProperty("Saved").GetInt32();

        // The reader may not change the view, and may still mark it. Twice is as good as once.
        await AskAsync(reader, "SetFavorite", new { List = "products", Id = id, Favorite = true });
        var marked = Of(await AskAsync(reader, "SetFavorite", new { List = "products", Id = id, Favorite = true }), id);
        Assert.True(IsFavorite(marked));
        Assert.False(string.IsNullOrEmpty(marked.GetProperty("Owner").GetString()));
        var forMaker = await AskAsync(maker, "List", new { List = "products" });
        Assert.False(IsFavorite(Of(forMaker, id)));
        // Who made an own view needs no word.
        Assert.False(Of(forMaker, own).TryGetProperty("Owner", out _));

        // What a person does not see cannot be marked, and a view of another list neither.
        Assert.Equal("EntityNotFound", await ErrorAsync(reader, "SetFavorite", new { List = "products", Id = own, Favorite = true }));
        Assert.Equal("AccessDenied", await ErrorAsync(reader, "SetFavorite", new { List = "orders", Id = id, Favorite = true }));
        Assert.False(IsFavorite(Of(await AskAsync(reader, "SetFavorite", new { List = "products", Id = id, Favorite = false }), id)));

        // A star does not hold back the view.
        await AskAsync(reader, "SetFavorite", new { List = "products", Id = id, Favorite = true });
        Assert.DoesNotContain(Views(await AskAsync(maker, "Delete", new { List = "products", Id = id })), view => view.GetProperty("Id").GetInt32() == id);

        static JsonElement Of(JsonElement answer, int id) => Assert.Single(Views(answer), view => view.GetProperty("Id").GetInt32() == id);
        static bool IsFavorite(JsonElement view) => view.TryGetProperty("Favorite", out var favorite) && favorite.GetBoolean();
    }

    [Fact]
    public async Task The_views_of_a_list_need_the_right_to_the_list_and_have_limits()
    {
        using var viewer = await server.WithRightsAsync("test-views-limits", OrderPermissions.View);
        Assert.Equal("AccessDenied", await ErrorAsync(viewer, "List", new { List = "audit" }));
        Assert.Equal("AccessDenied", await ErrorAsync(viewer, "List", new { List = "people" }));
        Assert.Equal("AccessDenied", await ErrorAsync(viewer, "Save", new { List = "products", Name = "x", Shared = false, Content = "" }));
        Assert.Equal("AccessDenied", await ErrorAsync(viewer, "List", new { List = "other" }));
        Assert.Equal("InvalidName", await ErrorAsync(viewer, "Save", new { List = "orders", Name = " ", Shared = false, Content = "" }));
        Assert.Equal("InvalidContent", await ErrorAsync(viewer, "Save", new { List = "orders", Name = "x", Shared = false, Content = new string('q', 4001) }));
        using var visitor = server.Browser();
        using var refused = await AdminServer.CallAsync(visitor, "/Services/Settings/SavedView/List", """{"List":"orders"}""");
        Assert.NotEqual(HttpStatusCode.OK, refused.StatusCode);

        for (var i = 0; i < SavedViews.Most; i++)
            await AskAsync(viewer, "Save", new { List = "orders", Name = $"عرض {i}", Shared = false, Content = "" });
        Assert.Equal("TooMany", await ErrorAsync(viewer, "Save", new { List = "orders", Name = "x", Shared = false, Content = "" }));
    }

    private static List<JsonElement> Views(JsonElement answer) => [.. answer.GetProperty("Views").EnumerateArray()];

    private static string Show(JsonElement view) => $"{view.GetProperty("Name").GetString()}|{view.GetProperty("Content").GetString()}";

    private static async Task<JsonElement> AskAsync(HttpClient browser, string service, object request)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.True(status == HttpStatusCode.OK, body.ToString());
        return body;
    }

    private static async Task<string?> ErrorAsync(HttpClient browser, string service, object request)
    {
        var (status, body) = await CallAsync(browser, service, request);
        Assert.NotEqual(HttpStatusCode.OK, status);
        Assert.True(body.GetProperty("Error").GetProperty("Code").GetString() != "Exception", $"{service}: {body}");
        return body.GetProperty("Error").GetProperty("Code").GetString();
    }

    private static async Task<(HttpStatusCode, JsonElement)> CallAsync(HttpClient browser, string service, object request)
    {
        using var answer = await AdminServer.CallAsync(browser, $"/Services/Settings/SavedView/{service}", JsonSerializer.Serialize(request));
        return (answer.StatusCode, JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement);
    }
}
