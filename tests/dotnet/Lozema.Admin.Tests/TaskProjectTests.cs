using Lozema.Admin.Sales;
using Lozema.Admin.Tasks;
using Xunit;
using static Lozema.Admin.Tests.ProjectPerson;

namespace Lozema.Admin.Tests;

/// <summary>TM-03: folders, copies, linked records and activity of projects, and the work of teams.</summary>
public sealed class TaskProjectTests(AdminServer server)
{
    private const string Riyadh = "Asia/Riyadh";
    private static readonly string[] launch = ["إطلاق"];
    private static readonly string[] important = ["مهم"];

    [Fact]
    public async Task Folders_are_kept_by_people_with_the_right_and_count_what_the_reader_sees()
    {
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, TaskPermissions.Create);
        var name = Unique("مجلد");
        var folder = Folder(await mona.OkAsync("ProjectFolder/Save", new { Name = $" {name} " }), name)!.Value.Number("FolderId");
        await mona.AddProjectAsync(new { Visibility = "private", FolderId = folder });
        await mona.AddProjectAsync(new { Visibility = "company", FolderId = folder });
        Assert.Equal(2, Folder(await mona.OkAsync("ProjectFolder/List", new { }), name)!.Value.Number("Projects"));
        Assert.Equal(1, Folder(await omar.OkAsync("ProjectFolder/List", new { }), name)!.Value.Number("Projects"));

        foreach (var (action, request) in new (string, object)[] { ("Save", new { Name = "x" }), ("Delete", new { FolderId = folder }), ("Sort", new { FolderIds = new[] { folder } }) })
            Assert.Equal("AccessDenied", await omar.RefusedAsync($"ProjectFolder/{action}", request));
        Assert.Equal("NameTaken", await mona.RefusedAsync("ProjectFolder/Save", new { Name = name }));
        Assert.Equal("NameNeeded", await mona.RefusedAsync("ProjectFolder/Save", new { Name = " " }));
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("ProjectFolder/Save", new { FolderId = 999999, Name = "x" }));

        var second = Unique("مجلد");
        var all = (await mona.OkAsync("ProjectFolder/Save", new { Name = second })).List("Folders").Select(one => one.Number("FolderId")).ToList();
        Assert.Equal("WrongOrder", await mona.RefusedAsync("ProjectFolder/Sort", new { FolderIds = all.Skip(1) }));
        Assert.Equal("WrongOrder", await mona.RefusedAsync("ProjectFolder/Sort", new { FolderIds = all.Skip(1).Append(all[1]) }));
        all.Reverse();
        Assert.Equal(all, (await mona.OkAsync("ProjectFolder/Sort", new { FolderIds = all })).List("Folders").Select(one => one.Number("FolderId")));

        await mona.OkAsync("ProjectFolder/Save", new { FolderId = folder, Name = name + "ب" });
        var project = await mona.AddProjectAsync(new { Visibility = "private", FolderId = folder });
        Assert.Null(Folder(await mona.OkAsync("ProjectFolder/Delete", new { FolderId = folder }), name + "ب"));
        Assert.Null((await mona.ProjectAsync(project)).Text("FolderId"));

        static System.Text.Json.JsonElement? Folder(System.Text.Json.JsonElement answer, string name) => answer.List("Folders").Where(one => one.Text("Name") == name).Select(one => (System.Text.Json.JsonElement?)one).SingleOrDefault();
    }

    [Fact]
    public async Task A_copy_moves_every_day_by_one_distance_and_takes_what_its_maker_sees()
    {
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, Employee);
        using var sara = await NewAsync(server, Employee);
        var project = await mona.AddProjectAsync(new
        {
            Visibility = "private", StartDate = "2027-01-10", TargetDate = "2027-02-10", Tags = launch, Priority = "high", Color = 3,
            Members = new[] { new { omar.UserId, Role = "member" }, new { sara.UserId, Role = "viewer" } },
            Sections = new[] { new { Name = "أول" }, new { Name = "ثان" } }, Milestones = new[] { new { Name = "نشر", DueDate = "2027-01-31" } },
        });
        var source = await mona.ProjectAsync(project);
        var top = await mona.AddTaskAsync(new { Title = "الأعلى", ProjectId = project, SectionId = source.List("Sections")[1].Number("Id"), MilestoneId = source.List("Milestones")[0].Number("Id"), DueDate = "2027-01-20", DueTime = "16:30", TimeZone = Riyadh, AssigneeId = omar.UserId, Tags = important, Description = "<p>نص</p>", EstimatedMinutes = 90 });
        var below = await mona.AddTaskAsync(new { Title = "تحتها", ParentId = top, StartDate = "2027-01-12", DueDate = "2027-01-15" });
        // The one below stands first on the board, and still cannot be made before the one above it.
        await mona.OkAsync("Task/Move", new { Move = new { TaskId = below, BeforeId = top } });
        await mona.AddTaskAsync(new { Title = "ملغاة", ProjectId = project, StatusId = await StatusAsync("cancelled") });
        await mona.AddTaskAsync(new { Title = "سر منى", ProjectId = project, Visibility = "private" });
        await mona.ChangeTaskAsync(top, new { StatusId = await StatusAsync("done") });

        var request = new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = true, WithPeople = true, Entity = new { Code = NewCode(), Name = "نسخة", StartDate = "2027-03-01" } };
        var answers = await Task.WhenAll(Enumerable.Range(0, 3).Select(_ => omar.OkAsync("Project/Copy", request)));
        var copy = Assert.Single(answers.Select(one => one.Number("ProjectId")).Distinct());
        Assert.All(answers, one => Assert.Equal(0, one.Number("PeopleLeftOut")));

        // Fifty days later, all of them.
        var made = await omar.ProjectAsync(copy);
        Assert.Equal(("نسخة", "2027-03-01", "2027-04-01", "high", "3", omar.UserId), (made.Text("Name"), made.Text("StartDate"), made.Text("TargetDate"), made.Text("Priority"), made.Text("Color"), made.Number("OwnerId")));
        Assert.Equal("2027-03-22", made.List("Milestones")[0].Text("DueDate"));
        Assert.Equal(["أول", "ثان"], made.List("Sections").Select(one => one.Text("Name")));
        Assert.Equal([omar.UserId, sara.UserId], made.List("Members").Select(one => one.Number("UserId")).Order());
        var tasks = await omar.TasksOfAsync(copy);
        Assert.Equal(["الأعلى", "تحتها"], tasks.Keys.Order(StringComparer.Ordinal));
        var (first, second) = (tasks["الأعلى"], tasks["تحتها"]);
        Assert.Equal(("todo", "2027-03-11", "16:30", "ثان", "نشر", omar.UserId, 90), (first.Text("State"), first.Text("DueDate"), first.Text("DueTime"), first.Text("SectionName"), first.Text("MilestoneName"), first.Number("AssigneeId"), first.Number("EstimatedMinutes")));
        Assert.Equal((first.Number("TaskId"), "2027-03-03", "2027-03-06"), (second.Number("ParentId"), second.Text("StartDate"), second.Text("DueDate")));
        Assert.Equal("<p>نص</p>", (await omar.TaskAsync(first.Number("TaskId"))).Text("Description"));
        // A secret of the first project is in no copy, and its owner may not look into the new one, because nobody added them.
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Tasks" WHERE "ProjectId" = {copy} AND "Title" LIKE 'سر%'"""));
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Project/Retrieve", new { ProjectId = copy }));

        Task<int> StatusAsync(string category) => server.Database.ReadAsync<int>($"""SELECT s."StatusId" FROM "TaskStatuses" s JOIN "Projects" p ON p."WorkflowId" = s."WorkflowId" WHERE p."ProjectId" = {project} AND s."Category" = '{category}' ORDER BY 1 LIMIT 1""");
    }

    [Fact]
    public async Task A_copy_leaves_out_people_who_cannot_take_part_and_never_opens_a_task_wider()
    {
        using var mona = await NewAsync(server, Employee);
        using var gone = await NewAsync(server, Employee);
        using var alone = await NewAsync(server, TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject);
        using var admin = await AdministratorAsync(server);
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { mona.UserId } } } })).GetProperty("Entity").Number("TeamId");
        var project = await mona.AddProjectAsync(new { Visibility = "company", Members = new[] { new { gone.UserId, Role = "member" }, new { alone.UserId, Role = "member" } } });
        await mona.AddTaskAsync(new { Title = "لشخص", ProjectId = project, AssigneeId = gone.UserId, Visibility = "people" });
        await mona.AddTaskAsync(new { Title = "للفريق", ProjectId = project, TeamId = team, Visibility = "team" });
        await server.Database.ReadAsync<int>($"""UPDATE "Users" SET "IsActive" = 0 WHERE "UserId" = {gone.UserId} RETURNING 1""");
        await admin.OkAsync("Team/Save", new { TeamId = team, Version = 1, Entity = new { IsActive = 0 } });

        var answer = await mona.OkAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = true, WithPeople = true, Entity = new { Code = NewCode(), Name = "ثانية" } });
        Assert.Equal(1, answer.Number("PeopleLeftOut"));
        var tasks = await mona.TasksOfAsync(answer.Number("ProjectId"));
        Assert.Equal(["people", "people"], tasks.Values.Select(task => task.Text("Visibility")));
        Assert.All(tasks.Values, task => Assert.Null(task.Text("AssigneeId")));

        // Without the right for shared projects a copy can only be personal, and then its tasks are for one person.
        await mona.AddTaskAsync(new { Title = "للكل", ProjectId = project });
        var wish = new { Code = NewCode(), Name = "لي", Visibility = "personal" };
        Assert.Equal("AccessDenied", await alone.RefusedAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = true, Entity = new { wish.Code, wish.Name } }));
        var own = (await alone.OkAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = true, WithPeople = true, Entity = wish })).Number("ProjectId");
        Assert.Equal(["للكل"], (await alone.TasksOfAsync(own)).Keys);
        Assert.Equal("private", (await alone.TasksOfAsync(own))["للكل"].Text("Visibility"));
        using var stranger = await NewAsync(server, Employee);
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = own, Entity = new { Code = NewCode(), Name = "x" } }));
        Assert.Equal("CodeTaken", await alone.RefusedAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = project, Entity = wish }));
    }

    [Fact]
    public async Task A_record_of_a_project_is_shown_only_to_people_who_may_see_it()
    {
        using var mona = await NewAsync(server, [.. Employee, OrderPermissions.All]);
        using var omar = await NewAsync(server, Employee);
        var order = await server.Database.ReadAsync<int>("""INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") VALUES ('عميل المشروع', now(), 'card', 0, now(), 0) RETURNING "OrderId" """);
        var project = await mona.AddProjectAsync(new { Visibility = "private", Members = new[] { new { omar.UserId, Role = "manager" } } });
        var link = new { ProjectId = project, RecordType = OrderRow.Fields.RowIdentifier, RecordId = $"{order}" };
        Assert.Equal("NoSuchRecord", await omar.RefusedAsync("Project/Link", link));
        await mona.OkAsync("Project/Link", link);
        await mona.OkAsync("Project/Link", link);
        Assert.Equal("عميل المشروع", Assert.Single((await mona.OkAsync("Project/Retrieve", new { ProjectId = project })).List("Records")).Text("Detail"));
        Assert.Empty((await omar.OkAsync("Project/Retrieve", new { ProjectId = project })).List("Records"));
        Assert.Equal("NoSuchRecord", await omar.RefusedAsync("Project/Unlink", link));
        await mona.OkAsync("Project/Unlink", link);
        Assert.Empty((await mona.OkAsync("Project/Retrieve", new { ProjectId = project })).List("Records"));
        using var other = await NewAsync(server, [.. Employee, OrderPermissions.All]);
        Assert.Equal("EntityNotFound", await other.RefusedAsync("Project/Link", link));
    }

    [Fact]
    public async Task Members_read_what_changed_and_everybody_only_events_of_tasks_they_see()
    {
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, Employee);
        using var looker = await NewAsync(server, Employee);
        var before = Unique("كان سريًا");
        var project = await mona.AddProjectAsync(new { Name = before, Visibility = "private", Members = new[] { new { omar.UserId, Role = "viewer" } } });
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Name = "معلن", Visibility = "company" } });
        var open = await mona.AddTaskAsync(new { Title = "معلنة", ProjectId = project });
        await mona.AddTaskAsync(new { Title = "خفية", ProjectId = project, Visibility = "private" });

        var changes = (await omar.OkAsync("Project/Changes", new { ProjectId = project })).List("Changes");
        Assert.Equal(["Update", "Insert"], changes.Select(one => one.Text("Action")));
        Assert.Contains(before, changes[0].GetRawText(), StringComparison.Ordinal);
        Assert.Empty((await omar.OkAsync("Project/Changes", new { ProjectId = project, Before = changes[1].GetProperty("EntryId").GetInt64() })).List("Changes"));
        // Whoever only looks at an open project does not learn what it was called while it was closed.
        Assert.Equal("AccessDenied", await looker.RefusedAsync("Project/Changes", new { ProjectId = project }));
        Assert.False((await looker.OkAsync("Project/Retrieve", new { ProjectId = project })).GetProperty("MayReadChanges").GetBoolean());

        var events = (await looker.OkAsync("Project/TaskEvents", new { ProjectId = project })).List("Events");
        Assert.Equal((open, "معلنة"), (Assert.Single(events).GetProperty("Event").Number("TaskId"), events[0].Text("Title")));
        Assert.Equal(2, (await mona.OkAsync("Project/TaskEvents", new { ProjectId = project })).List("Events").Count);
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = 2, Entity = new { Visibility = "private" } });
        foreach (var action in new[] { "Changes", "TaskEvents" })
            Assert.Equal("EntityNotFound", await looker.RefusedAsync($"Project/{action}", new { ProjectId = project }));
    }

    [Fact]
    public async Task The_numbers_of_a_project_count_what_the_reader_sees()
    {
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, Employee);
        var tag = Unique("وسم");
        var project = await mona.AddProjectAsync(new { Visibility = "company", Tags = new[] { tag } });
        var late = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3);
        await mona.AddTaskAsync(new { Title = "متأخرة", ProjectId = project, DueDate = late, EstimatedMinutes = 30 });
        await mona.AddTaskAsync(new { Title = "خفية", ProjectId = project, DueDate = late, EstimatedMinutes = 60, Visibility = "private" });
        Assert.Equal((2, 2, 90), await NumbersAsync(mona));
        Assert.Equal((1, 1, 30), await NumbersAsync(omar));
        Assert.Null((await mona.OkAsync("Project/List", new { EqualityFilter = new { ProjectId = project } })).Rows()[0].Text("TasksOverdue"));
        Assert.Single((await mona.OkAsync("Project/List", new { Filter = new { Mine = true, Tags = new[] { tag } } })).Rows());
        Assert.Empty((await omar.OkAsync("Project/List", new { Filter = new { Mine = true, Tags = new[] { tag } } })).Rows());

        async Task<(int, int, int)> NumbersAsync(ProjectPerson reader)
        {
            var row = Assert.Single((await reader.OkAsync("Project/List", new { EqualityFilter = new { ProjectId = project }, TimeZone = Riyadh })).Rows());
            return (row.Number("Tasks"), row.Number("TasksOverdue"), row.Number("TasksMinutes"));
        }
    }

    [Fact]
    public async Task The_work_of_a_team_holds_only_tasks_that_the_reader_sees()
    {
        using var admin = await AdministratorAsync(server);
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, Employee);
        using var stranger = await NewAsync(server, Employee);
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new object[] { new { mona.UserId, IsLead = true }, new { omar.UserId } } } })).GetProperty("Entity").Number("TeamId");
        var late = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3);
        await mona.AddTaskAsync(new { Title = "لعمر", TeamId = team, AssigneeId = omar.UserId, DueDate = late });
        await mona.AddTaskAsync(new { Title = "لأحد", TeamId = team });
        await mona.AddTaskAsync(new { Title = "لمنى فقط", TeamId = team, AssigneeId = mona.UserId, Visibility = "people" });
        await mona.AddProjectAsync(new { Visibility = "team", Teams = new[] { new { TeamId = team, Role = "member" } } });

        Assert.Equal((3, 1, 1), await WorkAsync(mona));
        Assert.Equal((2, 1, 1), await WorkAsync(omar));
        Assert.Equal((0, 0, 0), await WorkAsync(stranger));
        Assert.Equal((3, 1), await RowAsync(mona));
        Assert.Equal((0, 0), await RowAsync(stranger));
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Team/Work", new { TeamId = 999999, TimeZone = Riyadh }));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Team/Save", new { TeamId = team, Version = 1, Entity = new { Note = "x" } }));

        async Task<(int, int, int)> WorkAsync(ProjectPerson reader)
        {
            var work = (await reader.OkAsync("Team/Work", new { TeamId = team, TimeZone = Riyadh })).GetProperty("Work");
            Assert.Equal([mona.UserId, omar.UserId], work.List("Members").Select(one => one.Number("UserId")).Order());
            return (work.Number("Open"), work.Number("Overdue"), work.Number("WithOthers"));
        }

        async Task<(int, int)> RowAsync(ProjectPerson reader)
        {
            var row = Assert.Single((await reader.OkAsync("Team/List", new { EqualityFilter = new { TeamId = team } })).Rows());
            return (row.Number("OpenTasks"), row.Number("ProjectCount"));
        }
    }

    [Fact]
    public async Task A_project_with_five_hundred_tasks_is_copied_and_a_larger_one_only_without_them()
    {
        using var mona = await NewAsync(server, Employee);
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        await server.Database.ReadAsync<int>($"""
            INSERT INTO "Tasks" ("CompanyId", "Title", "StatusId", "State", "Visibility", "OwnerId", "ProjectId", "InsertDate", "InsertUserId")
            SELECT p."CompanyId", 'مهمة ' || n, s."StatusId", 'todo', 'project', {mona.UserId}, {project}, now(), {mona.UserId}
            FROM "Projects" p JOIN "TaskStatuses" s ON s."WorkflowId" = p."WorkflowId" AND s."Category" = 'todo', generate_series(1, {TaskPlans.MostTasks}) n WHERE p."ProjectId" = {project} RETURNING 1
            """);
        var time = System.Diagnostics.Stopwatch.StartNew();
        var copy = (await mona.OkAsync("Project/Copy", Request(true))).Number("ProjectId");
        TestContext.Current.TestOutputHelper?.WriteLine($"{TaskPlans.MostTasks} tasks were copied in {time.ElapsedMilliseconds} ms");
        Assert.Equal((long)TaskPlans.MostTasks, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Tasks" WHERE "ProjectId" = {copy}"""));
        await mona.AddTaskAsync(new { Title = "واحدة أكثر", ProjectId = project });
        Assert.Equal("TooManyTasks", await mona.RefusedAsync("Project/Copy", Request(true)));
        await mona.OkAsync("Project/Copy", Request(false));

        object Request(bool withTasks) => new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = withTasks, Entity = new { Code = NewCode(), Name = "كبيرة" } };
    }
}
