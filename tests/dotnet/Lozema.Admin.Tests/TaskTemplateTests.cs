using Lozema.Admin.Tasks;
using Xunit;
using static Lozema.Admin.Tests.ProjectPerson;

namespace Lozema.Admin.Tests;

/// <summary>TM-18.2: templates count days from their beginning, and hold nothing that their reader may not see.</summary>
public sealed class TaskTemplateTests(AdminServer server)
{
    private static readonly string[] sharer = [.. Employee, TemplatePermissions.Share];
    private static readonly string[] weekly = ["أسبوعي"];

    private static object Steps(params object[] tasks) => new { Tasks = tasks };

    private static Task<string?> RefusedAsync(ProjectPerson person, object entity) => person.RefusedAsync("Template/Create", new { RequestId = Guid.NewGuid(), Entity = entity });

    private static async Task<int> AddAsync(ProjectPerson person, object entity) => (await person.OkAsync("Template/Create", new { RequestId = Guid.NewGuid(), Entity = entity })).Number("TemplateId");

    [Fact]
    public async Task A_template_becomes_a_task_with_its_subtasks_on_the_right_days()
    {
        using var mona = await NewAsync(server, Employee);
        using var omar = await NewAsync(server, Employee);
        var template = await AddAsync(mona, new
        {
            Kind = "task", Name = "إقفال الشهر",
            Content = Steps(
                new { Key = 1, Title = "إقفال", Description = "<p>خطوات<script>x</script></p>", Priority = "high", DueDay = 4, DueTime = "12:00", TimeZone = "Asia/Riyadh", Tags = weekly, AssigneeId = omar.UserId },
                new { Key = 5, ParentKey = 1, Title = "مراجعة", StartDay = 1, DueDay = 2, EstimatedMinutes = 45, Parts = new { nobody = new { x = 1 } } },
                new { Key = 3, ParentKey = 5, Title = "أسفلها" }),
        });
        var read = await mona.OkAsync("Template/Retrieve", new { TemplateId = template });
        Assert.Equal("<p>خطوات</p>", read.GetProperty("Content").List("Tasks")[0].Text("Description"));
        Assert.DoesNotContain("nobody", read.GetRawText(), StringComparison.Ordinal);
        Assert.NotNull(read.GetProperty("People").Text($"{omar.UserId}"));

        var request = new { RequestId = Guid.NewGuid(), TemplateId = template, StartDate = "2027-02-27", Task = new { Title = "إقفال فبراير" } };
        var id = (await mona.OkAsync("Template/Use", request)).Number("Id");
        Assert.Equal(id, (await mona.OkAsync("Template/Use", request)).Number("Id"));
        var first = await mona.TaskAsync(id);
        Assert.Equal(("إقفال فبراير", "2027-03-03", "12:00", "high", omar.UserId, "<p>خطوات</p>", mona.UserId), (first.Text("Title"), first.Text("DueDate"), first.Text("DueTime"), first.Text("Priority"), first.Number("AssigneeId"), first.Text("Description"), first.Number("OwnerId")));
        var second = Assert.Single((await mona.OkAsync("Task/List", new { EqualityFilter = new { ParentId = id } })).Rows());
        Assert.Equal(("مراجعة", "2027-02-28", "2027-03-01", 45), (second.Text("Title"), second.Text("StartDate"), second.Text("DueDate"), second.Number("EstimatedMinutes")));
        Assert.Equal("أسفلها", Assert.Single((await mona.OkAsync("Task/List", new { EqualityFilter = new { ParentId = second.Number("TaskId") } })).Rows()).Text("Title"));

        // Without a beginning it has no days, and into a project it goes as every task of that project.
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        var plain = await mona.TaskAsync((await mona.OkAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template, Task = new { ProjectId = project, AssigneeId = (int?)null, Visibility = "project" } })).Number("Id"));
        Assert.Equal((null, null, "إقفال", null, project), (plain.Text("DueDate"), plain.Text("DueTime"), plain.Text("Title"), plain.Text("AssigneeId"), plain.Number("ProjectId")));

        // Somebody who may not assign gets the task without the other person, and is told so.
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template }));
        Assert.Equal("WrongValue", await mona.RefusedAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template, Project = new { Name = "x", Code = NewCode() } }));
    }

    [Fact]
    public async Task Own_templates_are_for_one_person_and_shared_ones_need_a_right_of_their_own()
    {
        using var mona = await NewAsync(server, sharer);
        using var omar = await NewAsync(server, TaskPermissions.Create);
        using var admin = await AdministratorAsync(server);
        var (name, content) = (Unique("قالب"), Steps(new { Key = 1, Title = "x", AssigneeId = mona.UserId }));
        var own = await AddAsync(omar, new { Kind = "task", Name = name, Content = content });
        Assert.Equal("AccessDenied", await RefusedAsync(omar, new { Kind = "task", Name = name, IsShared = true, Content = content }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Template/Update", new { TemplateId = own, Version = 1, Entity = new { IsShared = true } }));
        foreach (var other in new[] { mona, admin })
        {
            Assert.DoesNotContain(own, await IdsAsync(other));
            foreach (var action in new[] { "Retrieve", "Delete" })
                Assert.Equal("EntityNotFound", await other.RefusedAsync($"Template/{action}", new { TemplateId = own }));
        }
        // Its name is in no log that others read.
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "RecordName" = '{name}' OR "Changes"::text LIKE '%{name}%'"""));

        var shared = await AddAsync(mona, new { Kind = "task", Name = name, IsShared = true, Content = content });
        Assert.Contains(shared, await IdsAsync(omar));
        var use = await omar.OkAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = shared });
        Assert.Equal((1, null, "private"), (use.Number("PeopleLeftOut"), (await omar.TaskAsync(use.Number("Id"))).Text("AssigneeId"), (await omar.TaskAsync(use.Number("Id"))).Text("Visibility")));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Template/Update", new { TemplateId = shared, Version = 1, Entity = new { Name = "y" } }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Template/Delete", new { TemplateId = shared }));

        // A change names only what is different, and never writes over somebody else's.
        await mona.OkAsync("Template/Update", new { TemplateId = shared, Version = 1, Entity = new { Note = "ملاحظة" } });
        var stored = await mona.OkAsync("Template/Retrieve", new { TemplateId = shared });
        Assert.Equal((name, "ملاحظة", true, 1, 2), (stored.GetProperty("Entity").Text("Name"), stored.GetProperty("Entity").Text("Note"), stored.GetProperty("Entity").GetProperty("IsShared").GetBoolean(), stored.GetProperty("Content").List("Tasks").Count, stored.GetProperty("Entity").Number("Version")));
        Assert.Equal("ConcurrencyConflict", await mona.RefusedAsync("Template/Update", new { TemplateId = shared, Version = 1, Entity = new { Note = "z" } }));
        await mona.OkAsync("Template/Delete", new { TemplateId = shared });
        Assert.DoesNotContain(shared, await IdsAsync(omar));

        async Task<List<int>> IdsAsync(ProjectPerson person) => [.. (await person.OkAsync("Template/List", new { })).List("Templates").Select(one => one.Number("TemplateId"))];
    }

    [Fact]
    public async Task A_shared_template_takes_only_what_its_maker_could_show_to_everybody()
    {
        using var mona = await NewAsync(server, sharer);
        using var omar = await NewAsync(server, sharer);
        using var reader = await NewAsync(server, TaskPermissions.Create);
        var project = await mona.AddProjectAsync(new { Visibility = "private", Members = new[] { new { omar.UserId, Role = "member" } } });
        var top = await omar.AddTaskAsync(new { Title = "الأعلى", ProjectId = project, StartDate = "2027-01-10" });
        var closed = await mona.AddTaskAsync(new { Title = "سر منى", ParentId = top });
        await omar.AddTaskAsync(new { Title = "تحت السر", ParentId = closed });
        await omar.AddTaskAsync(new { Title = "خاصة بعمر", ParentId = top, Visibility = "private" });
        await omar.AddTaskAsync(new { Title = "عادية", ParentId = top, DueDate = "2027-01-15" });

        // For himself he takes all that he sees, and that one is never shared.
        var own = await TakeAsync(omar, new { RequestId = Guid.NewGuid(), TaskId = top, Name = "لي" });
        Assert.Equal((5, 0), (await CountAsync(omar, own.Id), own.LeftOut));
        Assert.Equal("TemplateStaysOwn", await omar.RefusedAsync("Template/Update", new { TemplateId = own.Id, Version = 1, Entity = new { IsShared = true } }));
        // For everybody without the task of somebody else, what is under it, and his own private one.
        var shared = await TakeAsync(omar, new { RequestId = Guid.NewGuid(), TaskId = top, Name = "للكل", IsShared = true });
        Assert.Equal((2, 3), (await CountAsync(omar, shared.Id), shared.LeftOut));
        var text = (await reader.OkAsync("Template/Retrieve", new { TemplateId = shared.Id })).GetRawText();
        Assert.DoesNotContain("سر", text, StringComparison.Ordinal);
        Assert.DoesNotContain("خاصة بعمر", text, StringComparison.Ordinal);
        Assert.Equal(5, (await reader.OkAsync("Template/Retrieve", new { TemplateId = shared.Id })).GetProperty("Content").List("Tasks")[1].Number("DueDay"));

        Assert.Equal("AccessDenied", await omar.RefusedAsync("Template/Take", new { RequestId = Guid.NewGuid(), TaskId = closed, Name = "x", IsShared = true }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Template/Take", new { RequestId = Guid.NewGuid(), ProjectId = project, Name = "x", IsShared = true }));
        Assert.Equal("EntityNotFound", await reader.RefusedAsync("Template/Take", new { RequestId = Guid.NewGuid(), TaskId = top, Name = "x" }));
        Assert.Equal("EntityNotFound", await reader.RefusedAsync("Template/Take", new { RequestId = Guid.NewGuid(), ProjectId = project, Name = "x" }));
        // Its manager shows the project. The private task of a member is not even seen by her.
        var whole = await TakeAsync(mona, new { RequestId = Guid.NewGuid(), ProjectId = project, Name = "مشروع", IsShared = true, WithTasks = true });
        Assert.Equal((4, 0), (await CountAsync(mona, whole.Id), whole.LeftOut));
        // A member keeps the project for himself.
        var his = await TakeAsync(omar, new { RequestId = Guid.NewGuid(), ProjectId = project, Name = "مشروع" });
        Assert.Equal("TemplateStaysOwn", await omar.RefusedAsync("Template/Update", new { TemplateId = his.Id, Version = 1, Entity = new { IsShared = true } }));

        static async Task<(int Id, int LeftOut)> TakeAsync(ProjectPerson person, object request)
        {
            var answer = await person.OkAsync("Template/Take", request);
            return (answer.Number("TemplateId"), answer.Number("TasksLeftOut"));
        }

        static async Task<int> CountAsync(ProjectPerson person, int id) => (await person.OkAsync("Template/Retrieve", new { TemplateId = id })).GetProperty("Entity").Number("Tasks");
    }

    [Fact]
    public async Task A_project_template_makes_a_project_with_its_parts()
    {
        using var mona = await NewAsync(server, sharer);
        var content = new
        {
            Project = new
            {
                Visibility = "company", Color = 4, TargetDay = 30, FolderId = 999999, WorkflowId = 999999, Tags = weekly,
                Sections = new[] { new { Key = 7, Name = "تجهيز" } }, Milestones = new[] { new { Key = 1, Name = "افتتاح", DueDay = 25 } },
                Tasks = new object[] { new { Key = 1, Title = "طلب الأجهزة", SectionKey = 7, MilestoneKey = 1, DueDay = 10, Visibility = "project" }, new { Key = 2, ParentKey = 1, Title = "عروض الأسعار" } },
            },
        };
        var template = await AddAsync(mona, new { Kind = "project", Name = "افتتاح فرع", IsShared = true, Content = content });
        var id = (await mona.OkAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template, StartDate = "2027-05-01", Project = new { Code = NewCode(), Name = "فرع جدة" } })).Number("Id");
        var project = await mona.ProjectAsync(id);
        Assert.Equal(("فرع جدة", "2027-05-01", "2027-05-31", "company", "2027-05-26", null), (project.Text("Name"), project.Text("StartDate"), project.Text("TargetDate"), project.Text("Visibility"), project.List("Milestones")[0].Text("DueDate"), project.Text("FolderId")));
        var tasks = await mona.TasksOfAsync(id);
        Assert.Equal(("2027-05-11", "تجهيز", "افتتاح"), (tasks["طلب الأجهزة"].Text("DueDate"), tasks["طلب الأجهزة"].Text("SectionName"), tasks["طلب الأجهزة"].Text("MilestoneName")));
        Assert.Equal(tasks["طلب الأجهزة"].Number("TaskId"), tasks["عروض الأسعار"].Number("ParentId"));
        Assert.Equal("WrongCode", await mona.RefusedAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template, Project = new { Name = "x" } }));
    }

    [Fact]
    public async Task A_template_that_could_not_be_used_is_refused_when_it_is_written()
    {
        using var mona = await NewAsync(server, sharer);
        foreach (var (code, content) in new (string, object?)[]
        {
            ("WrongContent", null), ("EmptyTemplate", Steps()), ("WrongContent", new { Project = new { } }),
            ("TitleNeeded", Steps(new { Key = 1, Title = " " })), ("TitleNeeded", Steps(new { Key = 1, Title = new string('ب', 301) })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ" }, new { Key = 2, Title = "ب" })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ" }, new { Key = 1, ParentKey = 1, Title = "ب" })),
            ("WrongContent", Steps(new { Key = 1, ParentKey = 1, Title = "أ" })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ", SectionKey = 1 })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ", Priority = "x" })), ("WrongContent", Steps(new { Key = 1, Title = "أ", Visibility = "x" })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ", DueDay = 100000 })), ("WrongDates", Steps(new { Key = 1, Title = "أ", StartDay = 5, DueDay = 4 })),
            ("WrongTime", Steps(new { Key = 1, Title = "أ", DueTime = "10:00" })), ("WrongContent", Steps(new { Key = 1, Title = "أ", DueDay = 1, DueTime = "25:00" })),
            ("WrongContent", Steps(new { Key = 1, Title = "أ", EstimatedMinutes = -1 })), ("TooManyTags", Steps(new { Key = 1, Title = "أ", Tags = Enumerable.Range(0, 21).Select(i => $"{i}") })),
            ("TooManyTasks", Steps([.. Enumerable.Range(1, 501).Select(i => new { Key = i, Title = "أ", ParentKey = i == 1 ? (int?)null : 1 })])),
        })
            Assert.Equal(code, await RefusedAsync(mona, new { Kind = "task", Name = "x", Content = content }));
        Assert.Equal("NameNeeded", await RefusedAsync(mona, new { Kind = "task", Content = Steps(new { Key = 1, Title = "أ" }) }));
        Assert.Equal("WrongValue", await RefusedAsync(mona, new { Kind = "x", Name = "x", Content = Steps(new { Key = 1, Title = "أ" }) }));
    }
}
