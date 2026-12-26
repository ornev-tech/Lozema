using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>TM-04: what a person keeps for themselves about tasks, the numbers of "My tasks" and the form for a new task.</summary>
public sealed class TaskMarkTests(AdminServer server)
{
    private static readonly string[] Employee = [TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject, TaskPermissions.Assign, TaskPermissions.Projects];

    [Fact]
    public async Task Marks_belong_to_one_person_and_change_no_task()
    {
        using var mona = await TaskPerson.OfAsync(server, Employee);
        using var omar = await TaskPerson.OfAsync(server, Employee);
        var project = await mona.ProjectAsync(new { Members = new[] { new { omar.UserId, Role = "member" } } });
        var ids = new[] { await mona.AddAsync(new { Title = "أ", ProjectId = project }), await mona.AddAsync(new { Title = "ب", ProjectId = project }), await mona.AddAsync(new { Title = "ج", ProjectId = project }) };
        await mona.OkAsync("Mark/Favorite", new { TaskId = ids[1], On = true });
        await mona.OkAsync("Mark/Mute", new { TaskId = ids[1], On = true });
        await mona.OkAsync("Mark/Seen", new { TaskId = ids[0] });
        await mona.OkAsync("Mark/Seen", new { TaskId = ids[2] });
        await mona.OkAsync("Mark/Arrange", new { TaskIds = new[] { ids[2], ids[0], ids[1] } });

        Assert.Equal([ids[1]], await ListAsync(mona, new { Filter = new { Scope = "favorites" } }));
        Assert.Equal([ids[2], ids[0]], await ListAsync(mona, new { Filter = new { Scope = "seen" }, Sort = Of("SeenAt DESC") }));
        Assert.Equal([ids[2], ids[0], ids[1]], await ListAsync(mona, new { EqualityFilter = new { ProjectId = project }, Sort = Of("MyPlace") }));
        var one = (await mona.ReadAsync(ids[1])).GetProperty("Entity");
        Assert.Equal((true, true, 3, 1), (one.GetProperty("IsFavorite").GetBoolean(), one.GetProperty("IsMuted").GetBoolean(), one.GetProperty("MyPlace").GetInt32(), one.GetProperty("Version").GetInt32()));

        Assert.Empty(await ListAsync(omar, new { Filter = new { Scope = "favorites" } }));
        Assert.Empty(await ListAsync(omar, new { Filter = new { Scope = "seen" } }));
        Assert.False((await omar.ReadAsync(ids[1])).GetProperty("Entity").GetProperty("IsFavorite").GetBoolean());

        await mona.OkAsync("Mark/Favorite", new { TaskId = ids[1], On = false });
        Assert.Empty(await ListAsync(mona, new { Filter = new { Scope = "favorites" } }));
    }

    /// <summary>A mark must not tell whether a task exists, and it must not outlive the right to see the task.</summary>
    [Fact]
    public async Task Nobody_marks_what_they_may_not_see()
    {
        using var mona = await TaskPerson.OfAsync(server, Employee);
        using var omar = await TaskPerson.OfAsync(server, Employee);
        var id = await mona.AddAsync(new { Title = "خاصة" });
        foreach (var action in Of("Favorite", "Mute", "Seen"))
        {
            Assert.Equal("EntityNotFound", await omar.RefusedAsync($"Mark/{action}", new { TaskId = id, On = true }));
            Assert.Equal("EntityNotFound", await omar.RefusedAsync($"Mark/{action}", new { TaskId = 999_999_999, On = true }));
        }
        await omar.OkAsync("Mark/Arrange", new { TaskIds = new[] { id } });
        Assert.Equal(0, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "TaskMarks" WHERE "UserId" = {omar.UserId}"""));

        var shared = await mona.AddAsync(new { Title = "مشتركة", AssigneeId = omar.UserId });
        await omar.OkAsync("Mark/Favorite", new { TaskId = shared, On = true });
        await mona.ChangeAsync(shared, new { AssigneeId = mona.UserId });
        Assert.Empty(await ListAsync(omar, new { Filter = new { Scope = "favorites" } }));
        Assert.Equal("TooMany", await omar.RefusedAsync("Mark/Arrange", new { TaskIds = Enumerable.Range(1, TaskDesk.MostAtOnce + 1) }));
    }

    [Fact]
    public async Task The_form_for_a_new_task_offers_only_what_will_be_accepted()
    {
        using var mona = await TaskPerson.OfAsync(server, Employee);
        using var omar = await TaskPerson.OfAsync(server, TaskPermissions.Create);
        using var reader = await TaskPerson.OfAsync(server, TaskPermissions.View);
        var open = await mona.ProjectAsync(new { Visibility = "company", Members = new[] { new { omar.UserId, Role = "member" } } });
        var watched = await mona.ProjectAsync(new { Visibility = "company", Members = new[] { new { omar.UserId, Role = "viewer" } } });
        var archived = await mona.ProjectAsync(new { Members = new[] { new { omar.UserId, Role = "member" } } });
        await mona.OkAsync("Project/Archive", new { ProjectId = archived });

        var form = await omar.OkAsync("Quick/Form", new { });
        int[] offered = [.. form.GetProperty("Projects").EnumerateArray().Select(one => one.GetProperty("ProjectId").GetInt32())];
        Assert.Contains(open, offered);
        Assert.DoesNotContain(watched, offered);
        Assert.DoesNotContain(archived, offered);
        Assert.Empty(form.GetProperty("People").EnumerateArray());
        Assert.Equal(typeof(QuickTexts).GetFields().Length, form.GetProperty("Words").EnumerateObject().Count(word => word.Value.GetString() is { Length: > 0 }));
        foreach (var project in offered)
            await omar.AddAsync(new { Title = "من النموذج", ProjectId = project });

        Assert.Contains(omar.UserId, (await mona.OkAsync("Quick/Form", new { })).GetProperty("People").EnumerateArray().Select(one => one.GetProperty("UserId").GetInt32()));
        Assert.Equal("AccessDenied", await reader.RefusedAsync("Quick/Form", new { }));
    }

    private static string[] Of(params string[] words) => words;

    private static async Task<int[]> ListAsync(TaskPerson person, object request) =>
        [.. (await person.OkAsync("Task/List", request)).GetProperty("Entities").EnumerateArray().Select(one => one.GetProperty("TaskId").GetInt32())];
}
