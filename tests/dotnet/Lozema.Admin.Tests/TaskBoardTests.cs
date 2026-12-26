using System.Text.Json;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>TM-07: columns, lanes and limits of the board, several people who move cards at once, and what a board must not tell.</summary>
public sealed class TaskBoardTests(AdminServer server)
{
    private static readonly string[] Meanings = ["todo", "active", "review", "waiting", "blocked", "done", "cancelled"], Answers = ["", "ColumnFull", "ColumnBusy"];

    [Fact]
    public async Task A_board_of_a_project_has_the_statuses_of_its_workflow_and_keeps_the_order_of_cards()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { });
        var ids = new List<int>();
        for (var i = 0; i < 4; i++)
            ids.Add(await mona.AddAsync(new { Title = $"بطاقة {i}", ProjectId = project }));
        var (todo, active) = (await server.StatusAsync("todo"), await server.StatusAsync("active"));

        var board = await mona.OkAsync("Board/Read", new { ProjectId = project });
        var count = await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "TaskStatuses" s JOIN "Projects" p USING ("WorkflowId") WHERE p."ProjectId" = {project}""");
        Assert.Equal(count, board.GetProperty("Columns").GetArrayLength());
        Assert.Equal(ids.Order(), Cards(board, $"{todo}").Order());

        // To the end, between two others, and into another column between none.
        await MoveAsync(mona, ids[0], afterId: ids[3]);
        await MoveAsync(mona, ids[1], afterId: ids[3], beforeId: ids[0]);
        await MoveAsync(mona, ids[2], statusId: active);
        board = await mona.OkAsync("Board/Read", new { ProjectId = project });
        Assert.Equal([ids[3], ids[1], ids[0]], Cards(board, $"{todo}"));
        Assert.Equal([ids[2]], Cards(board, $"{active}"));

        // The next cards begin after the last one that the page has, also when that one has just been moved.
        var first = await mona.OkAsync("Board/Read", new { ProjectId = project, Cards = 1 });
        Assert.Equal([ids[3]], Cards(first, $"{todo}"));
        Assert.Equal(3, Number(Cell(first, $"{todo}"), "Count"));
        var more = await mona.OkAsync("Board/More", new { ProjectId = project, Column = $"{todo}", AfterId = ids[3], Cards = 5 });
        Assert.Equal([ids[1], ids[0]], more.GetProperty("TaskIds").EnumerateArray().Select(id => id.GetInt32()));
        Assert.Equal(2, more.GetProperty("Entities").GetArrayLength());
    }

    [Fact]
    public async Task A_board_without_a_project_puts_the_same_meanings_of_all_workflows_into_one_column()
    {
        // It asks for everything that the reader sees. On the shared server this includes what other tests made for the whole company.
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var mona = await TaskPerson.WithAsync(own, TaskPerson.Employee);
        var (one, two) = (await mona.ProjectAsync(new { Visibility = "private" }), await mona.ProjectAsync(new { Visibility = "private" }));
        var other = await own.Database.ReadAsync<int>("""
            WITH w AS (INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "EnglishName", "InsertDate", "InsertUserId") SELECT min("CompanyId"), 'لوحة أخرى', 'Another board', now(), 0 FROM "Companies" RETURNING "WorkflowId")
            SELECT "WorkflowId" FROM w
            """);
        await own.WriteAsync($"""
            INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "EnglishName", "Category", "Tone", "Position", "IsDefault") VALUES ({other}, 'وارد', 'Inbox', 'todo', 'neutral', 1, true), ({other}, 'منته', 'Finished', 'done', 'success', 2, false);
            UPDATE "Projects" SET "WorkflowId" = {other} WHERE "ProjectId" = {two};
            """);
        var a = await mona.AddAsync(new { Title = "أ", ProjectId = one });
        var b = await mona.AddAsync(new { Title = "ب", ProjectId = two });
        var board = await mona.OkAsync("Board/Read", new { });
        Assert.Equal(Meanings.Order(), board.GetProperty("Columns").EnumerateArray().Select(column => column.GetProperty("Group").GetProperty("Key").GetString()!).Where(Meanings.Contains).Order());
        Assert.Equal(new[] { a, b }.Order(), Cards(board, "todo").Order());
    }

    [Fact]
    public async Task Lanes_divide_the_same_cards_and_finished_ones_leave_after_some_days()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { });
        var mine = await mona.AddAsync(new { Title = "لي", ProjectId = project, AssigneeId = mona.UserId, Priority = "high" });
        var free = await mona.AddAsync(new { Title = "حرة", ProjectId = project });
        var done = await mona.AddAsync(new { Title = "قديمة", ProjectId = project, StatusId = await server.StatusAsync("done") });
        await server.WriteAsync($"""UPDATE "Tasks" SET "CompletedDate" = now() - interval '30 days' WHERE "TaskId" = {done}""");

        var board = await mona.OkAsync("Board/Read", new { ProjectId = project, Lanes = "assignee", FinishedDays = 14 });
        Assert.Equal([$"{mona.UserId}", ""], board.GetProperty("Lanes").EnumerateArray().Select(lane => lane.GetProperty("Key").GetString()));
        var cells = board.GetProperty("Cells").EnumerateArray().ToDictionary(cell => cell.GetProperty("Lane").GetString()!, cell => cell.GetProperty("TaskIds").EnumerateArray().Select(id => id.GetInt32()).ToArray());
        Assert.Equal([mine], cells[$"{mona.UserId}"]);
        Assert.Equal([free], cells[""]);
        Assert.DoesNotContain(done, All(board));
        Assert.Contains(done, All(await mona.OkAsync("Board/Read", new { ProjectId = project })));

        var people = await mona.OkAsync("Board/Read", new { ProjectId = project, Columns = "assignee", Lanes = "priority", FinishedDays = 14 });
        Assert.Equal(new[] { mine, free }.Order(), All(people).Order());
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("Board/Read", new { Columns = "assignee", Lanes = "assignee" }));
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("Board/Read", new { Columns = "tag" }));
    }

    [Fact]
    public async Task A_board_tells_nothing_about_hidden_tasks_and_projects()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var hidden = await mona.ProjectAsync(new { Visibility = "private" });
        Assert.Equal("NoSuchProject", await omar.RefusedAsync("Board/Read", new { ProjectId = hidden }));
        Assert.Equal("NoSuchProject", await omar.RefusedAsync("Board/More", new { ProjectId = hidden }));
        Assert.Equal("NoSuchProject", await omar.RefusedAsync("Board/SetLimit", new { ProjectId = hidden, StatusId = 1, Most = 1 }));

        var open = await mona.ProjectAsync(new { Visibility = "company" });
        var secret = await mona.AddAsync(new { Title = "خاصة", ProjectId = open, Visibility = "private" });
        await mona.OkAsync("Board/SetLimit", new { ProjectId = open, StatusId = await server.StatusAsync("todo"), Most = 5 });
        foreach (var reader in new[] { omar, admin })
        {
            var board = await reader.OkAsync("Board/Read", new { ProjectId = open });
            Assert.Empty(All(board));
            Assert.All(board.GetProperty("Columns").EnumerateArray(), column => Assert.Equal(0, Number(column.GetProperty("Group"), "Count")));
            // The place of a card that the reader may not see is no place to begin.
            Assert.Empty((await reader.OkAsync("Board/More", new { ProjectId = open, Column = $"{await server.StatusAsync("todo")}", AfterId = secret })).GetProperty("TaskIds").EnumerateArray());
        }
    }

    [Fact]
    public async Task A_full_column_refuses_on_every_way_into_it_or_only_warns()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { Members = new[] { new { omar.UserId, Role = "member" } } });
        var active = await server.StatusAsync("active");
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Board/SetLimit", new { ProjectId = project, StatusId = active, Most = 1, Refuses = true }));
        Assert.Equal("WrongValue", await mona.RefusedAsync("Board/SetLimit", new { ProjectId = project, StatusId = active, Most = 0 }));
        Assert.Equal("WrongStatus", await mona.RefusedAsync("Board/SetLimit", new { ProjectId = project, StatusId = 999999, Most = 1 }));
        await mona.OkAsync("Board/SetLimit", new { ProjectId = project, StatusId = active, Most = 1, Refuses = true });

        var first = await mona.AddAsync(new { Title = "الأولى", ProjectId = project, StatusId = active });
        var second = await mona.AddAsync(new { Title = "الثانية", ProjectId = project });
        Assert.Equal("ColumnFull", await mona.RefusedAsync("Task/Move", new { Move = new { TaskId = second, StatusId = active, Version = await VersionAsync(second) } }));
        Assert.Equal("ColumnFull", await mona.RefusedAsync("Task/Update", new { TaskId = second, Version = await VersionAsync(second), Entity = new { StatusId = active } }));
        Assert.Equal("ColumnFull", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project, StatusId = active } }));
        var failed = Assert.Single((await mona.OkAsync("Task/UpdateMany", new { TaskIds = new[] { second }, Entity = new { StatusId = active } })).GetProperty("Failed").EnumerateArray());
        Assert.Equal("ColumnFull", failed.GetProperty("ErrorCode").GetString());
        // What is in the column already may be changed and moved within it, and a private card neither counts nor is refused.
        await mona.ChangeAsync(first, new { Title = "الأولى معدلة" });
        await mona.AddAsync(new { Title = "خاصة", ProjectId = project, StatusId = active, Visibility = "private" });
        var limit = Column(await omar.OkAsync("Board/Read", new { ProjectId = project }), $"{active}").GetProperty("Limit");
        Assert.Equal((1, 1, true), (Number(limit, "Most"), Number(limit, "Used"), limit.GetProperty("Refuses").GetBoolean()));

        await mona.OkAsync("Board/SetLimit", new { ProjectId = project, StatusId = active, Most = 1 });
        await mona.ChangeAsync(second, new { StatusId = active });
        Assert.Equal(2, Number(Column(await mona.OkAsync("Board/Read", new { ProjectId = project }), $"{active}").GetProperty("Limit"), "Used"));
        await mona.OkAsync("Board/SetLimit", new { ProjectId = project, StatusId = active });
        Assert.False(Column(await mona.OkAsync("Board/Read", new { ProjectId = project }), $"{active}").TryGetProperty("Limit", out var none) && none.ValueKind != JsonValueKind.Null);
    }

    [Fact]
    public async Task Many_people_at_once_lose_no_card_and_never_fill_a_column_beyond_its_limit()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var project = await mona.ProjectAsync(new { });
        var (active, review) = (await server.StatusAsync("active"), await server.StatusAsync("review"));
        await mona.OkAsync("Board/SetLimit", new { ProjectId = project, StatusId = active, Most = 3, Refuses = true });
        var ids = new List<int>();
        for (var i = 0; i < 10; i++)
            ids.Add(await mona.AddAsync(new { Title = $"بطاقة {i}", ProjectId = project }));

        var codes = await Task.WhenAll(ids.Select(async id =>
        {
            using var answer = await mona.SendAsync("Task/Move", new { Move = new { TaskId = id, StatusId = active, Version = 1 } });
            var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            return JsonDocument.Parse(text).RootElement.TryGetProperty("Error", out var error) && error.ValueKind != JsonValueKind.Null ? error.GetProperty("Code").GetString() : "";
        }));
        Assert.Equal(3, codes.Count(code => code == ""));
        Assert.All(codes, code => Assert.Contains(code, Answers));

        // Everybody puts a card into the same gap. All stay, each with a place of its own.
        await Task.WhenAll(ids.Select(id => mona.SendAsync("Task/Move", new { Move = new { TaskId = id, StatusId = review, Version = 1 } })));
        var board = await mona.OkAsync("Board/Read", new { ProjectId = project });
        Assert.Equal(ids.Order(), All(board).Order());
        Assert.Equal(10, await server.Database.ReadAsync<long>($"""SELECT count(DISTINCT "Position") FROM "Tasks" WHERE "ProjectId" = {project}"""));
    }

    private Task<int> VersionAsync(int id) => server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {id}""");

    private async Task MoveAsync(TaskPerson person, int id, int? statusId = null, int? afterId = null, int? beforeId = null) =>
        await person.OkAsync("Task/Move", new { Move = new { TaskId = id, StatusId = statusId, AfterId = afterId, BeforeId = beforeId, Version = await VersionAsync(id) } });

    private static JsonElement Column(JsonElement board, string key) => board.GetProperty("Columns").EnumerateArray().Single(column => column.GetProperty("Group").GetProperty("Key").GetString() == key);
    private static JsonElement Cell(JsonElement board, string column) => board.GetProperty("Cells").EnumerateArray().Single(cell => cell.GetProperty("Column").GetString() == column);
    private static int[] Cards(JsonElement board, string column) => [.. Cell(board, column).GetProperty("TaskIds").EnumerateArray().Select(id => id.GetInt32())];
    private static int[] All(JsonElement board) => [.. board.GetProperty("Cells").EnumerateArray().SelectMany(cell => cell.GetProperty("TaskIds").EnumerateArray()).Select(id => id.GetInt32())];
    private static int Number(JsonElement from, string name) => from.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Number ? value.GetInt32() : 0;
}
