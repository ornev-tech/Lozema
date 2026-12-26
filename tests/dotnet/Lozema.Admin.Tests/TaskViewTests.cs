using System.Text.Json;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>TM-06.1: the list in groups, and how a person arranged it.</summary>
public sealed class TaskViewTests(AdminServer server)
{
    [Fact]
    public async Task A_group_holds_the_tasks_of_the_plain_list_and_pages_go_on_where_the_last_one_ended()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { });
        for (var i = 0; i < 12; i++)
            await mona.AddAsync(new { Title = $"مهمة {i}", ProjectId = project, Priority = Priorities[i % 3], AssigneeId = i % 2 == 0 ? mona.UserId : (int?)null });
        var plain = Ids(await mona.OkAsync("Task/List", new { EqualityFilter = new { ProjectId = project } }));
        Assert.Equal(12, plain.Length);

        foreach (var by in Ways)
        {
            var whole = await mona.OkAsync("View/Groups", new { By = by, EqualityFilter = new { ProjectId = project }, TimeZone = "UTC" });
            Assert.Equal(plain.Order(), Places(whole).Select(place => place.Task).Order());
            Assert.Equal(12, whole.GetProperty("Tasks").GetInt32());
            Assert.Equal(Places(whole).CountBy(place => place.Group).ToDictionary(one => one.Key, one => one.Value), Groups(whole).ToDictionary(one => one.Key, one => one.Count));
            var paged = new List<(string, int)>();
            for (var skip = 0; skip < 12; skip += 5)
                paged.AddRange(Places(await mona.OkAsync("View/Groups", new { By = by, EqualityFilter = new { ProjectId = project }, Skip = skip, Take = 5, TimeZone = "UTC" })));
            Assert.Equal(Places(whole), paged);
        }

        // A folded group stays with its number and gives its room to the others.
        var folded = await mona.OkAsync("View/Groups", new { By = "priority", Folded = High, EqualityFilter = new { ProjectId = project }, Sort = ByTitle, Take = 6 });
        Assert.Equal([("urgent", 4), ("high", 4), ("low", 4)], Groups(folded));
        Assert.Equal(8, folded.GetProperty("TotalCount").GetInt32());
        Assert.Equal(["urgent", "urgent", "urgent", "urgent", "low", "low"], Places(folded).Select(place => place.Group));
        var titles = folded.GetProperty("Entities").EnumerateArray().ToDictionary(task => task.GetProperty("TaskId").GetInt32(), task => Text(task, "Title"));
        Assert.Equal(["مهمة 9", "مهمة 6", "مهمة 3", "مهمة 0"], Places(folded).Take(4).Select(place => titles[place.Task]));
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("View/Groups", new { By = "secret" }));
    }

    [Fact]
    public async Task A_task_with_two_tags_stands_in_both_groups_and_is_counted_once()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { });
        var both = await mona.AddAsync(new { Title = "وسمان", ProjectId = project, Tags = TwoTags });
        var none = await mona.AddAsync(new { Title = "بلا", ProjectId = project });
        var answer = await mona.OkAsync("View/Groups", new { By = "tag", EqualityFilter = new { ProjectId = project } });
        Assert.Equal([1, 1, 1], Groups(answer).Select(group => group.Count));
        Assert.Equal([both, both, none], Places(answer).Select(place => place.Task));
        Assert.Equal((3, 2, 2), (answer.GetProperty("TotalCount").GetInt32(), answer.GetProperty("Tasks").GetInt32(), answer.GetProperty("Entities").GetArrayLength()));
    }

    [Fact]
    public async Task Groups_neither_count_nor_name_what_the_reader_may_not_see()
    {
        // It asks for everything that the reader sees. On the shared server this includes what other tests made for the whole company.
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var mona = await TaskPerson.WithAsync(own, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(own, TaskPerson.Employee);
        var word = $"خفي{Guid.NewGuid():N}"[..12];
        var project = await mona.ProjectAsync(new { Name = word, Visibility = "private", Milestones = new[] { new { Name = word } } });
        var milestone = await own.Database.ReadAsync<int>($"""SELECT "MilestoneId" FROM "ProjectMilestones" WHERE "ProjectId" = {project}""");
        await mona.AddAsync(new { Title = "مخفية", ProjectId = project, Tags = new[] { word } });
        var shared = await mona.AddAsync(new { Title = "عامة", ProjectId = project, MilestoneId = milestone, AssigneeId = omar.UserId, Visibility = "people" });
        foreach (var by in Ways)
        {
            var answer = await omar.OkAsync("View/Groups", new { By = by, TimeZone = "UTC" });
            Assert.Equal([shared], Places(answer).Select(place => place.Task));
            Assert.Equal(1, Assert.Single(Groups(answer)).Count);
            Assert.DoesNotContain(word, answer.GetRawText(), StringComparison.Ordinal);
            // Asking for the hidden group by its number finds nothing in it.
            if (by is "project" or "milestone")
                Assert.Equal("", Groups(answer)[0].Key);
        }
    }

    [Fact]
    public async Task Each_person_arranges_the_list_alone()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        await mona.OkAsync("View/SaveLayout", new { View = "list", Content = "{\"a\":1}" });
        await mona.OkAsync("View/SaveLayout", new { View = "list", Content = "{\"a\":2}" });
        await omar.OkAsync("View/SaveLayout", new { View = "board", Content = "{}" });
        Assert.Equal("{\"a\":2}", await KeptAsync(mona, "list"));
        await mona.OkAsync("View/SaveLayout", new { View = "list" });
        Assert.Null(await KeptAsync(mona, "list"));
        Assert.Equal("{}", await KeptAsync(omar, "board"));
        Assert.Equal("InvalidView", await mona.RefusedAsync("View/SaveLayout", new { View = "other", Content = "{}" }));
        Assert.Equal("TooLong", await mona.RefusedAsync("View/SaveLayout", new { View = "list", Content = new string('x', 4001) }));
    }

    private static readonly string[] Ways = ["status", "assignee", "project", "priority", "due", "team", "milestone", "tag"], High = ["high"], ByTitle = ["Title DESC"], TwoTags = ["تجميع أ", "تجميع ب"];
    private static readonly string[] Priorities = ["urgent", "high", "low"];

    private Task<string?> KeptAsync(TaskPerson person, string view) => server.Database.ReadAsync<string?>($"""SELECT max("Content") FROM "TaskLayouts" WHERE "UserId" = {person.UserId} AND "View" = '{view}'""");
    private static int[] Ids(JsonElement answer) => [.. answer.GetProperty("Entities").EnumerateArray().Select(task => task.GetProperty("TaskId").GetInt32())];
    private static List<(string Group, int Task)> Places(JsonElement answer) => [.. answer.GetProperty("Places").EnumerateArray().Select(place => (place.GetProperty("Group").GetString()!, place.GetProperty("TaskId").GetInt32()))];
    private static List<(string Key, int Count)> Groups(JsonElement answer) => [.. answer.GetProperty("Groups").EnumerateArray().Select(group => (group.GetProperty("Key").GetString()!, group.GetProperty("Count").GetInt32()))];
    private static string? Text(JsonElement from, string name) => from.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null ? value.ToString() : null;
}
