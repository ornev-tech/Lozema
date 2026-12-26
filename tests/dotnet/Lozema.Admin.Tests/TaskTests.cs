using System.Net;
using System.Text.Json;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Sales;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using Person = Lozema.Admin.Tests.TaskPerson;

namespace Lozema.Admin.Tests;

/// <summary>TM-01 and TM-02: who sees and changes which task, the rules of the workflow, and what several people do at once.</summary>
public sealed class TaskTests(AdminServer server)
{
    private static int last;

    private static readonly string[] Employee = TaskPerson.Employee;

    [Fact]
    public async Task A_task_is_added_read_changed_and_finished()
    {
        using var mona = await PersonAsync(Employee);
        var id = await mona.AddAsync(new { Title = "  مراجعة عقد المورد  ", Description = "<p onclick=\"x()\">نص <strong>مهم</strong></p><script>x()</script>", Priority = "high", DueDate = "2027-01-20", DueTime = "16:30", TimeZone = "Asia/Riyadh", Tags = Of("عقود", "قانوني") });
        var answer = await mona.ReadAsync(id);
        var task = answer.GetProperty("Entity");
        Assert.Equal("مراجعة عقد المورد", Text(task, "Title"));
        Assert.Equal("<p>نص <strong>مهم</strong></p>", Text(task, "Description"));
        Assert.Equal(("private", "todo", "high", "2027-01-20", "Asia/Riyadh"), (Text(task, "Visibility"), Text(task, "State"), Text(task, "Priority"), Text(task, "DueDate"), Text(task, "TimeZone")));
        Assert.StartsWith("2027-01-20T13:30", Text(task, "DueAt"), StringComparison.Ordinal);
        Assert.Equal(["عقود", "قانوني"], task.GetProperty("Tags").EnumerateArray().Select(tag => tag.GetString()));
        Assert.True(answer.GetProperty("Rights").GetProperty("MayEdit").GetBoolean());

        await mona.ChangeAsync(id, new { StatusId = await StatusAsync("done") });
        task = (await mona.ReadAsync(id)).GetProperty("Entity");
        Assert.Equal("done", Text(task, "State"));
        Assert.NotNull(Text(task, "CompletedDate"));
        await mona.ChangeAsync(id, new { StatusId = await StatusAsync("active"), DueDate = (string?)null, DueTime = (string?)null });
        task = (await mona.ReadAsync(id)).GetProperty("Entity");
        Assert.Equal((null, null, null), (Text(task, "CompletedDate"), Text(task, "DueDate"), Text(task, "TimeZone")));

        var history = await mona.OkAsync("Task/History", new { TaskId = id });
        Assert.Equal(["due", "status", "status", "created"], history.GetProperty("Events").EnumerateArray().Select(one => Text(one, "Kind")).Order(StringComparer.Ordinal).OrderBy(kind => kind == "created" ? 1 : 0));
    }

    [Theory]
    [InlineData("""{"Title":" "}""", "TitleNeeded")]
    [InlineData("""{"Priority":"none"}""", "TitleNeeded")]
    [InlineData("""{"Title":"x","Priority":"highest"}""", "Exception")]
    [InlineData("""{"Title":"x","Progress":101}""", "WrongValue")]
    [InlineData("""{"Title":"x","EstimatedMinutes":-1}""", "WrongValue")]
    [InlineData("""{"Title":"x","StartDate":"2027-02-02","DueDate":"2027-02-01"}""", "WrongDates")]
    [InlineData("""{"Title":"x","DueTime":"10:00","TimeZone":"Asia/Riyadh"}""", "WrongTime")]
    [InlineData("""{"Title":"x","DueDate":"2027-02-01","DueTime":"10:00","TimeZone":"Mars/North"}""", "InvalidTimeZone")]
    [InlineData("""{"Title":"x","ProjectId":999999}""", "NoSuchProject")]
    [InlineData("""{"Title":"x","ParentId":999999}""", "EntityNotFound")]
    [InlineData("""{"Title":"x","TeamId":999999}""", "NotInTeam")]
    [InlineData("""{"Title":"x","SectionId":1}""", "NotInProject")]
    [InlineData("""{"Title":"x","StatusId":999999}""", "WrongStatus")]
    [InlineData("""{"Title":"x","AssigneeId":999999}""", "NoSuchPerson")]
    [InlineData("""{"Title":"x","Visibility":"project"}""", "WrongValue")]
    [InlineData("""{"Title":"x","State":"done"}""", "ReadOnly")]
    [InlineData("""{"Title":"x","InsertUserId":1}""", "ReadOnly")]
    [InlineData("""{"Title":"x","ArchivedDate":"2027-02-01"}""", "ReadOnly")]
    public async Task What_a_task_cannot_be_is_refused(string entity, string code)
    {
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        Assert.Equal(code, await admin.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = JsonDocument.Parse(entity).RootElement }));
    }

    /// <summary>The most important promise of the module. An administrator has every right, and still does not learn that the task exists.</summary>
    [Fact]
    public async Task A_private_task_exists_for_its_owner_alone()
    {
        using var mona = await PersonAsync(Employee);
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var word = $"سري{Interlocked.Increment(ref last)}";
        var project = await admin.ProjectAsync(new { Visibility = "company", Members = new[] { new { mona.UserId, Role = "member" } } });
        var parent = await admin.AddAsync(new { Title = "مهمة معلنة", ProjectId = project });
        var id = await mona.AddAsync(new { Title = word, ParentId = parent, Visibility = "private", Tags = new[] { word } });

        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Retrieve", new { TaskId = id }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/History", new { TaskId = id }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { Title = "x" } }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Move", new { Move = new { TaskId = id, StatusId = 1, Version = 1 } }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Follow", new { TaskId = id, Follow = true }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ParentId = id } }));
        foreach (var action in Of("Archive", "Restore", "Delete"))
        {
            var failure = Assert.Single((await admin.OkAsync($"Task/{action}", new { TaskIds = new[] { id } })).GetProperty("Failed").EnumerateArray());
            Assert.Equal(("EntityNotFound", null), (Text(failure, "ErrorCode"), Text(failure, "Title")));
        }

        // Neither in a list, a search, a filter, nor in any number.
        foreach (var request in new object[]
        {
            new { ContainsText = word }, new { ContainsText = $"T-{id}" }, new { EqualityFilter = new { TaskId = id } }, new { EqualityFilter = new { ParentId = parent } }, new { Filter = new { Tags = new[] { word } } },
            new { Criteria = new object[] { new object[] { "TaskId" }, "=", id } }, new { Filter = new { PersonId = mona.UserId }, EqualityFilter = new { ProjectId = project } },
        })
            Assert.Equal(0, (await admin.OkAsync("Task/List", request)).GetProperty("TotalCount").GetInt32());
        Assert.Equal(0, Only(await admin.OkAsync("Task/List", new { EqualityFilter = new { TaskId = parent } })).GetProperty("Subtasks").GetInt32());
        Assert.Equal(1, Only(await mona.OkAsync("Task/List", new { EqualityFilter = new { TaskId = parent } })).GetProperty("Subtasks").GetInt32());
        Assert.Equal(1, Only(await admin.OkAsync("Project/List", new { EqualityFilter = new { ProjectId = project } })).GetProperty("Tasks").GetInt32());
        Assert.Equal(2, Only(await mona.OkAsync("Project/List", new { EqualityFilter = new { ProjectId = project } })).GetProperty("Tasks").GetInt32());

        // The audit log says that something changed, and not what.
        await mona.ChangeAsync(id, new { Title = word + " معدلة", Description = $"<p>{word}</p>" });
        var entries = await server.Database.ReadAsync<string>($"""SELECT string_agg("RecordName" || "Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = '{TaskRow.Fields.RowIdentifier}' AND "RecordId" = '{id}'""");
        Assert.Contains($"T-{id}", entries, StringComparison.Ordinal);
        Assert.Contains("Title", entries, StringComparison.Ordinal);
        Assert.DoesNotContain(word, entries, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Whoever_sees_a_task_but_not_its_project_does_not_learn_the_name_of_the_project()
    {
        using var mona = await PersonAsync(Employee);
        using var omar = await PersonAsync(Employee);
        var word = $"كتمان{Interlocked.Increment(ref last)}";
        var project = await mona.ProjectAsync(new { Name = word, Visibility = "private", Sections = new[] { new { Name = word } } });
        var section = await server.Database.ReadAsync<int>($"""SELECT "SectionId" FROM "ProjectSections" WHERE "ProjectId" = {project}""");
        var parent = await mona.AddAsync(new { Title = word, ProjectId = project });
        var id = await mona.AddAsync(new { Title = "للمراجعة", ParentId = parent, SectionId = section, AssigneeId = omar.UserId, Visibility = "people" });

        var task = Only(await omar.OkAsync("Task/List", new { ContainsText = "للمراجعة" }));
        Assert.Equal((id, null, null, null, null), (task.GetProperty("TaskId").GetInt32(), Text(task, "ProjectName"), Text(task, "ProjectCode"), Text(task, "ParentTitle"), Text(task, "SectionName")));
        Assert.DoesNotContain(word, (await omar.ReadAsync(id)).GetRawText(), StringComparison.Ordinal);
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Project/Retrieve", new { ProjectId = project }));
        Assert.Equal(0, (await omar.OkAsync("Project/List", new { ContainsText = word })).GetProperty("TotalCount").GetInt32());
        // Guessing the name with a filter finds nothing either.
        foreach (var field in Of("ProjectName", "ParentTitle", "SectionName"))
        {
            Assert.Equal(0, (await omar.OkAsync("Task/List", new { Criteria = new object[] { new[] { field }, "=", word } })).GetProperty("TotalCount").GetInt32());
            Assert.Equal(0, (await omar.OkAsync("Task/List", new { Criteria = new object[] { new[] { field }, "like", $"%{word}%" } })).GetProperty("TotalCount").GetInt32());
        }
        Assert.Equal(word, Text((await mona.ReadAsync(id)).GetProperty("Entity"), "ProjectName"));
        await mona.ChangeAsync(id, new { Priority = "low" });
        Assert.DoesNotContain(word, (await omar.OkAsync("Task/History", new { TaskId = id })).GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_role_in_a_project_decides_what_somebody_does_with_its_tasks()
    {
        using var manager = await PersonAsync(Employee);
        using var member = await PersonAsync(Employee);
        using var viewer = await PersonAsync(Employee);
        using var inTeam = await PersonAsync(Employee);
        using var stranger = await PersonAsync(Employee);
        using var reader = await PersonAsync(TaskPermissions.View);
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { inTeam.UserId } } } })).GetProperty("Entity").GetProperty("TeamId").GetInt32();
        var project = await manager.ProjectAsync(new
        {
            Visibility = "team", Teams = new[] { new { TeamId = team, Role = "member" } },
            Members = new[] { new { member.UserId, Role = "member" }, new { viewer.UserId, Role = "viewer" }, new { reader.UserId, Role = "member" } },
        });
        var id = await member.AddAsync(new { Title = "من عضو", ProjectId = project });

        foreach (var person in new[] { manager, inTeam, viewer, reader, admin })
            Assert.Equal("project", Text((await person.ReadAsync(id)).GetProperty("Entity"), "Visibility"));
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("Task/Retrieve", new { TaskId = id }));
        Assert.Equal("NoSuchProject", await stranger.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
        Assert.Equal("NotAMember", await viewer.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
        Assert.Equal("AccessDenied", await reader.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
        await inTeam.ChangeAsync(id, new { Title = "من الفريق" });
        await manager.ChangeAsync(id, new { Title = "من المدير" });
        foreach (var person in new[] { viewer, reader })
            Assert.Equal("AccessDenied", await person.RefusedAsync("Task/Update", new { TaskId = id, Version = 3, Entity = new { Title = "x" } }));
        // Another member works on it. Who sees it is for its owner and the manager.
        Assert.Equal("AccessDenied", await inTeam.RefusedAsync("Task/Update", new { TaskId = id, Version = 3, Entity = new { Visibility = "company" } }));
        Assert.Equal("AccessDenied", await member.RefusedAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Name = "x" } }));
        await manager.ChangeAsync(id, new { Visibility = "people" });
        Assert.Equal("EntityNotFound", await inTeam.RefusedAsync("Task/Retrieve", new { TaskId = id }));

        // Without the team the project is closed to it.
        var version = (await manager.OkAsync("Project/Retrieve", new { ProjectId = project })).GetProperty("Entity").GetProperty("Version").GetInt32();
        await manager.OkAsync("Project/Update", new { ProjectId = project, Version = version, Entity = new { Teams = Array.Empty<object>() } });
        Assert.Equal("EntityNotFound", await inTeam.RefusedAsync("Project/Retrieve", new { ProjectId = project }));
    }

    [Fact]
    public async Task What_somebody_is_in_one_project_counts_in_no_other()
    {
        using var mona = await PersonAsync(Employee);
        using var omar = await PersonAsync(Employee);
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { omar.UserId } } } })).GetProperty("Entity").GetProperty("TeamId").GetInt32();
        // Omar manages one project through his team and another as its owner. In the third he may only look.
        await mona.ProjectAsync(new { Visibility = "team", Teams = new[] { new { TeamId = team, Role = "manager" } } });
        var own = await omar.ProjectAsync(new { });
        var other = await mona.ProjectAsync(new { Visibility = "company" });
        var id = await mona.AddAsync(new { Title = "ليست له", ProjectId = other });

        var read = await omar.ReadAsync(id);
        Assert.All(read.GetProperty("Rights").EnumerateObject().Where(right => right.Value.ValueKind == JsonValueKind.True), right => Assert.Fail(right.Name));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { Title = "x" } }));
        var offered = (await omar.OkAsync("Quick/Form", new { })).GetProperty("Projects").EnumerateArray().Select(one => one.GetProperty("ProjectId").GetInt32()).ToList();
        Assert.Contains(own, offered);
        Assert.DoesNotContain(other, offered);
    }

    [Fact]
    public async Task Everybody_may_look_into_a_project_of_the_company_and_only_members_work_in_it()
    {
        using var mona = await PersonAsync(Employee);
        using var omar = await PersonAsync(Employee);
        var project = await mona.ProjectAsync(new { Visibility = "company" });
        var id = await mona.AddAsync(new { Title = "معلنة", ProjectId = project });
        Assert.False((await omar.ReadAsync(id)).GetProperty("Rights").GetProperty("MayEdit").GetBoolean());
        Assert.Equal("NotAMember", await omar.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
        var row = (await omar.OkAsync("Project/Retrieve", new { ProjectId = project }));
        Assert.False(row.GetProperty("MayManage").GetBoolean() || row.GetProperty("MayAddTasks").GetBoolean());
    }

    [Fact]
    public async Task Following_a_task_does_not_keep_it_after_leaving()
    {
        using var mona = await PersonAsync(Employee);
        using var omar = await PersonAsync(Employee);
        var project = await mona.ProjectAsync(new { Visibility = "private", Members = new[] { new { omar.UserId, Role = "member" } } });
        var shared = await mona.AddAsync(new { Title = "في المشروع", ProjectId = project });
        var given = await mona.AddAsync(new { Title = "لعمر", AssigneeId = omar.UserId });
        foreach (var id in new[] { shared, given })
            await omar.OkAsync("Task/Follow", new { TaskId = id, Follow = true });
        Assert.Equal(2, (await omar.OkAsync("Task/Count", new { TimeZone = "Asia/Riyadh" })).GetProperty("Watching").GetInt32());
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Members = Array.Empty<object>() } });
        await mona.ChangeAsync(given, new { AssigneeId = (int?)null });
        foreach (var id in new[] { shared, given })
            Assert.Equal("EntityNotFound", await omar.RefusedAsync("Task/Retrieve", new { TaskId = id }));
        Assert.Equal(0, (await omar.OkAsync("Task/Count", new { TimeZone = "Asia/Riyadh" })).GetProperty("Watching").GetInt32());
        // Whoever is asked to follow a task of chosen people is one of them.
        await mona.ChangeAsync(given, new { FollowerIds = new[] { omar.UserId } });
        Assert.False((await omar.ReadAsync(given)).GetProperty("Rights").GetProperty("MayEdit").GetBoolean());
    }

    [Fact]
    public async Task A_personal_project_stays_with_one_person()
    {
        using var mona = await PersonAsync(TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.Assign);
        using var omar = await PersonAsync(Employee);
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var project = await mona.ProjectAsync(new { Visibility = "personal" });
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = new { Code = "AB", Name = "x", Visibility = "company" } }));
        Assert.Equal("EntityNotFound", await admin.RefusedAsync("Project/Retrieve", new { ProjectId = project }));
        Assert.Equal("PersonalStays", await mona.RefusedAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Members = new[] { new { omar.UserId, Role = "member" } } } }));
        Assert.Equal("PersonalStays", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project, Visibility = "company" } }));
        var id = await mona.AddAsync(new { Title = "خاصة", ProjectId = project });
        Assert.Equal("private", Text((await mona.ReadAsync(id)).GetProperty("Entity"), "Visibility"));
        // One task can be shared without the project.
        await mona.ChangeAsync(id, new { Visibility = "people", AssigneeId = omar.UserId });
        Assert.Null(Text((await omar.ReadAsync(id)).GetProperty("Entity"), "ProjectName"));
        await mona.ChangeAsync(id, new { AssigneeId = (int?)null });
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Task/Retrieve", new { TaskId = id }));
    }

    [Fact]
    public async Task Work_is_only_given_to_people_who_can_open_it_and_only_with_the_right_to_give()
    {
        using var mona = await PersonAsync(TaskPermissions.Create, TaskPermissions.EditOwn);
        using var omar = await PersonAsync(Employee);
        using var nobody = await PersonAsync();
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", AssigneeId = omar.UserId } }));
        Assert.Equal("PersonCannotOpen", await omar.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", AssigneeId = nobody.UserId } }));
        Assert.Equal("PrivateStays", await omar.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", AssigneeId = mona.UserId, Visibility = "private" } }));
        var id = await omar.AddAsync(new { Title = "لمنى", AssigneeId = mona.UserId, ReviewerIds = new[] { omar.UserId }, AssigneeIds = new[] { mona.UserId } });
        var task = (await mona.ReadAsync(id)).GetProperty("Entity");
        // The one who is responsible is not in the list of the others as well.
        Assert.Equal(("people", 0, 1), (Text(task, "Visibility"), task.GetProperty("AssigneeIds").GetArrayLength(), task.GetProperty("ReviewerIds").GetArrayLength()));
        await mona.ChangeAsync(id, new { StatusId = await StatusAsync("active") });
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Task/Update", new { TaskId = id, Version = 2, Entity = new { OwnerId = mona.UserId } }));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Task/Update", new { TaskId = id, Version = 2, Entity = new { ReviewerIds = Array.Empty<int>() } }));

        var people = (await mona.OkAsync("Task/People", new { })).GetProperty("People").EnumerateArray().Select(one => one.GetProperty("UserId").GetInt32()).ToList();
        Assert.Contains(omar.UserId, people);
        Assert.DoesNotContain(nobody.UserId, people);

        // Somebody whose account is closed keeps the past and gets nothing new.
        await WriteAsync($"""UPDATE "Users" SET "IsActive" = 0 WHERE "UserId" = {mona.UserId}""");
        await omar.ChangeAsync(id, new { Title = "لمنى سابقًا" });
        Assert.Equal("NoSuchPerson", await omar.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", AssigneeId = mona.UserId } }));
    }

    [Fact]
    public async Task Nothing_of_another_company_is_seen_or_used()
    {
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var word = Unique("أجنبية");
        var other = await server.Database.ReadAsync<int>("""INSERT INTO "Companies" ("ArabicName", "InsertDate", "InsertUserId") VALUES ('منشأة أخرى', now(), 0) RETURNING "CompanyId" """);
        try
        {
            var workflow = await server.Database.ReadAsync<int>($"""INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "IsDefault", "InsertDate", "InsertUserId") VALUES ({other}, 'x', true, now(), 0) RETURNING "WorkflowId" """);
            var status = await server.Database.ReadAsync<int>($"""INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "Category", "Position") VALUES ({workflow}, 'x', 'todo', 1) RETURNING "StatusId" """);
            var me = await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");
            var team = await server.Database.ReadAsync<int>($"""INSERT INTO "Teams" ("CompanyId", "ArabicName", "InsertDate", "InsertUserId") VALUES ({other}, '{word}', now(), 0) RETURNING "TeamId" """);
            var project = await server.Database.ReadAsync<int>($"""INSERT INTO "Projects" ("CompanyId", "Code", "Name", "WorkflowId", "OwnerId", "Visibility", "InsertDate", "InsertUserId") VALUES ({other}, 'OTHER', '{word}', {workflow}, {me}, 'company', now(), 0) RETURNING "ProjectId" """);
            var task = await server.Database.ReadAsync<int>($"""INSERT INTO "Tasks" ("CompanyId", "Title", "StatusId", "State", "Visibility", "OwnerId", "AssigneeId", "InsertDate", "InsertUserId") VALUES ({other}, '{word}', {status}, 'todo', 'company', {me}, {me}, now(), {me}) RETURNING "TaskId" """);

            Assert.Equal("EntityNotFound", await admin.RefusedAsync("Task/Retrieve", new { TaskId = task }));
            Assert.Equal("EntityNotFound", await admin.RefusedAsync("Project/Retrieve", new { ProjectId = project }));
            Assert.Equal("EntityNotFound", await admin.RefusedAsync("Team/Retrieve", new { TeamId = team }));
            foreach (var list in Of("Task", "Project", "Team"))
                Assert.Equal(0, (await admin.OkAsync($"{list}/List", new { ContainsText = word })).GetProperty("TotalCount").GetInt32());
            Assert.Equal("NoSuchProject", await admin.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
            Assert.Equal("NotInTeam", await admin.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", TeamId = team } }));
            Assert.Equal("WrongStatus", await admin.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", StatusId = status } }));
            Assert.Equal("WrongValue", await admin.RefusedAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = new { Code = "XY", Name = "x", WorkflowId = workflow } }));
            Assert.DoesNotContain((await admin.OkAsync("Workflow/List", new { })).GetProperty("Workflows").EnumerateArray(), one => one.GetProperty("WorkflowId").GetInt32() == workflow);
        }
        finally
        {
            await WriteAsync($"""
                DELETE FROM "Tasks" WHERE "CompanyId" = {other}; DELETE FROM "Projects" WHERE "CompanyId" = {other}; DELETE FROM "Teams" WHERE "CompanyId" = {other};
                DELETE FROM "TaskWorkflows" WHERE "CompanyId" = {other}; DELETE FROM "Companies" WHERE "CompanyId" = {other}
                """);
        }
    }

    [Fact]
    public async Task Of_two_people_who_change_one_task_the_second_is_told()
    {
        using var mona = await PersonAsync(Employee);
        var id = await mona.AddAsync(new { Title = "واحدة" });
        var answers = await Task.WhenAll(Enumerable.Range(0, 6).Select(async i =>
        {
            using var answer = await mona.SendAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { Title = $"نسخة {i}" } });
            return answer.StatusCode == HttpStatusCode.OK;
        }));
        Assert.Equal(1, answers.Count(fits => fits));
        Assert.Equal(2, (await mona.ReadAsync(id)).GetProperty("Entity").GetProperty("Version").GetInt32());
        // A change of a list counts as well, and saving what is there already does not.
        await mona.ChangeAsync(id, new { Tags = Of("جديد") });
        await mona.ChangeAsync(id, new { Tags = Of("جديد") });
        Assert.Equal(3, (await mona.ReadAsync(id)).GetProperty("Entity").GetProperty("Version").GetInt32());
        Assert.Equal("Required", await mona.RefusedAsync("Task/Update", new { TaskId = id, Entity = new { Title = "x" } }));
    }

    [Fact]
    public async Task A_request_that_arrives_twice_adds_one_task()
    {
        using var mona = await PersonAsync(Employee);
        var request = new { RequestId = Guid.NewGuid(), Entity = new { Title = Unique("مرة") } };
        var ids = await Task.WhenAll(Enumerable.Range(0, 4).Select(async _ => (await mona.OkAsync("Task/Create", request)).GetProperty("TaskId").GetInt32()));
        Assert.Single(ids.Distinct());
        Assert.Equal(1, (await mona.OkAsync("Task/List", new { ContainsText = request.Entity.Title })).GetProperty("TotalCount").GetInt32());
    }

    [Fact]
    public async Task Subtasks_follow_the_project_and_never_form_a_circle()
    {
        using var mona = await PersonAsync(Employee);
        var (first, second) = (await mona.ProjectAsync(new { Visibility = "private" }), await mona.ProjectAsync(new { Visibility = "private" }));
        var top = await mona.AddAsync(new { Title = "أ", ProjectId = first });
        var middle = await mona.AddAsync(new { Title = "ب", ParentId = top });
        var bottom = await mona.AddAsync(new { Title = "ج", ParentId = middle });
        Assert.Equal("Circle", await mona.RefusedAsync("Task/Update", new { TaskId = top, Version = 1, Entity = new { ParentId = bottom } }));
        Assert.Equal("Circle", await mona.RefusedAsync("Task/Update", new { TaskId = top, Version = 1, Entity = new { ParentId = top } }));
        Assert.Equal("FollowsParent", await mona.RefusedAsync("Task/Update", new { TaskId = middle, Version = 1, Entity = new { ProjectId = second } }));
        await mona.ChangeAsync(top, new { ProjectId = second });
        Assert.Equal((second, second), (await ProjectOfAsync(middle), await ProjectOfAsync(bottom)));
        await mona.ChangeAsync(top, new { ProjectId = (int?)null });
        Assert.Equal(("people", 0), (Text((await mona.ReadAsync(bottom)).GetProperty("Entity"), "Visibility"), await ProjectOfAsync(bottom)));

        var above = bottom;
        for (var level = 4; level <= TaskDesk.Deepest; level++)
            above = await mona.AddAsync(new { Title = $"مستوى {level}", ParentId = above });
        Assert.Equal("TooDeep", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ParentId = above } }));

        // Two people hang each task under the other at the same moment. One of them is told.
        for (var i = 0; i < 5; i++)
        {
            var (a, b) = (await mona.AddAsync(new { Title = "أ" }), await mona.AddAsync(new { Title = "ب" }));
            using var one = mona.SendAsync("Task/Update", new { TaskId = a, Version = 1, Entity = new { ParentId = b } });
            using var other = mona.SendAsync("Task/Update", new { TaskId = b, Version = 1, Entity = new { ParentId = a } });
            Assert.Equal(1, (await Task.WhenAll(one, other)).Count(answer => answer.StatusCode == HttpStatusCode.OK));
        }

        async Task<int> ProjectOfAsync(int id) => await server.Database.ReadAsync<int>($"""SELECT COALESCE("ProjectId", 0) FROM "Tasks" WHERE "TaskId" = {id}""");
    }

    [Fact]
    public async Task Cards_keep_their_order_when_many_are_moved_to_one_place()
    {
        using var mona = await PersonAsync(Employee);
        var project = await mona.ProjectAsync(new { Visibility = "private" });
        var ids = new List<int>();
        for (var i = 0; i < 6; i++)
            ids.Add(await mona.AddAsync(new { Title = $"بطاقة {i}", ProjectId = project }));
        var version = (await mona.ReadAsync(ids[0])).GetProperty("Entity").GetProperty("Version").GetInt32();
        // Always between the first two, more often than a number can be halved without many digits.
        for (var i = 0; i < 60; i++)
        {
            var card = ids[^1];
            await mona.OkAsync("Task/Move", new { Move = new { TaskId = card, AfterId = ids[0] } });
            ids.Remove(card);
            ids.Insert(1, card);
            // After every move and not only at the end: where the numbers stand then depends on the tasks of other tests.
            Assert.InRange(await server.Database.ReadAsync<int>($"""SELECT max(scale("Position")) FROM "Tasks" WHERE "ProjectId" = {project}"""), 0, 15);
        }
        await mona.OkAsync("Task/Move", new { Move = new { TaskId = ids[3], BeforeId = ids[0] } });
        ids.Insert(0, ids[3]);
        ids.RemoveAt(4);
        Assert.Equal(ids, await OrderAsync());
        Assert.True(await server.Database.ReadAsync<int>($"""SELECT max(scale("Position")) FROM "Tasks" WHERE "ProjectId" = {project}""") <= 15);
        // A new order is no new version of a card, or nobody could save while somebody sorts.
        Assert.Equal(version, (await mona.ReadAsync(ids[1])).GetProperty("Entity").GetProperty("Version").GetInt32());

        // Everybody drops another card at the same place at once.
        await Task.WhenAll(ids.Skip(1).Select(async card => await mona.OkAsync("Task/Move", new { Move = new { TaskId = card, AfterId = ids[0] } })));
        Assert.Equal(6L, await server.Database.ReadAsync<long>($"""SELECT count(DISTINCT "Position") FROM "Tasks" WHERE "ProjectId" = {project}"""));
        Assert.Equal(ids[0], (await OrderAsync())[0]);

        // To another column, and between its cards.
        var active = await StatusAsync("active");
        Assert.Equal("Required", await mona.RefusedAsync("Task/Move", new { Move = new { TaskId = ids[1], StatusId = active } }));
        await mona.OkAsync("Task/Move", new { Move = new { TaskId = ids[1], StatusId = active, Version = version } });
        Assert.Equal("active", Text((await mona.ReadAsync(ids[1])).GetProperty("Entity"), "State"));
        using var omar = await PersonAsync(Employee);
        var hidden = await omar.AddAsync(new { Title = "لا تراها" });
        Assert.Equal("BoardChanged", await mona.RefusedAsync("Task/Move", new { Move = new { TaskId = ids[1], AfterId = hidden } }));

        async Task<List<int>> OrderAsync() => [.. (await mona.OkAsync("Task/List", new { EqualityFilter = new { ProjectId = project }, Sort = Of("Position"), Take = 100 })).GetProperty("Entities").EnumerateArray().Select(one => one.GetProperty("TaskId").GetInt32())];
    }

    [Fact]
    public async Task A_workflow_can_allow_only_some_steps_and_ask_for_fields()
    {
        using var admin = new TaskPerson(await server.SignedInAsync(AdminServer.Administrator), 0, server);
        var workflow = await server.Database.ReadAsync<int>("""INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "OnlyListed", "InsertDate", "InsertUserId") SELECT min("CompanyId"), 'مشتريات', true, now(), 0 FROM "Companies" RETURNING "WorkflowId" """);
        var (open, bought, done) = (await AddAsync("طلب", "todo", true), await AddAsync("شراء", "active", false), await AddAsync("استلام", "done", false));
        await WriteAsync($$"""INSERT INTO "TaskTransitions" ("WorkflowId", "FromStatusId", "ToStatusId", "Needs") VALUES ({{workflow}}, {{open}}, {{bought}}, '{EstimatedMinutes,AssigneeId}'), ({{workflow}}, {{bought}}, {{done}}, '{}')""");
        var project = await admin.ProjectAsync(new { Visibility = "company", WorkflowId = workflow });
        var id = await admin.AddAsync(new { Title = "طابعة", ProjectId = project });
        Assert.Equal("WrongStep", await admin.RefusedAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { StatusId = done } }));
        Assert.Equal("StepNeeds", await admin.RefusedAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { StatusId = bought } }));
        Assert.Equal("StepNeeds", await admin.RefusedAsync("Task/Move", new { Move = new { TaskId = id, Version = 1, StatusId = bought } }));
        Assert.Equal("WrongStatus", await admin.RefusedAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { StatusId = await StatusAsync("done") } }));
        var me = await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");
        await admin.ChangeAsync(id, new { StatusId = bought, EstimatedMinutes = 30, AssigneeId = me });
        await admin.ChangeAsync(id, new { StatusId = done });
        // Outside the project it has the status that means the same there.
        await admin.ChangeAsync(id, new { ProjectId = (int?)null });
        Assert.Equal(await StatusAsync("done"), (await admin.ReadAsync(id)).GetProperty("Entity").GetProperty("StatusId").GetInt32());

        Task<int> AddAsync(string name, string category, bool isDefault) => server.Database.ReadAsync<int>($"""
            INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "Category", "Position", "IsDefault") VALUES ({workflow}, '{name}', '{category}', (SELECT count(*) FROM "TaskStatuses" WHERE "WorkflowId" = {workflow}), {isDefault}) RETURNING "StatusId"
            """);
    }

    [Fact]
    public async Task The_archive_takes_subtasks_along_gives_them_back_and_alone_leads_to_deletion()
    {
        using var mona = await PersonAsync(Employee);
        var top = await mona.AddAsync(new { Title = "للأرشيف" });
        var early = await mona.AddAsync(new { Title = "سابقة", ParentId = top });
        var below = await mona.AddAsync(new { Title = "تحتها", ParentId = top });
        await AllAsync("Archive", early);
        Assert.Equal("OnlyArchived", await FailedAsync("Delete", top));
        await AllAsync("Archive", top);
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Task/Update", new { TaskId = below, Version = 2, Entity = new { Title = "x" } }));
        Assert.Equal(0, await CountAsync(new { ContainsText = "تحتها", EqualityFilter = new { ParentId = top } }));
        Assert.Equal(2, await CountAsync(new { EqualityFilter = new { ParentId = top }, Filter = new { Archived = true } }));
        await AllAsync("Restore", top);
        // What was in the archive before stays there.
        Assert.Equal(1, await CountAsync(new { EqualityFilter = new { ParentId = top } }));
        Assert.Equal(1, await CountAsync(new { EqualityFilter = new { ParentId = top }, Filter = new { Archived = true } }));
        await AllAsync("Archive", top);
        Assert.Equal("HasSubtasks", await FailedAsync("Delete", top));
        await AllAsync("Delete", early, below);
        await AllAsync("Delete", top);
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Task/Retrieve", new { TaskId = top }));

        async Task AllAsync(string action, params int[] ids) => Assert.Empty((await mona.OkAsync($"Task/{action}", new { TaskIds = ids })).GetProperty("Failed").EnumerateArray());
        async Task<string?> FailedAsync(string action, int id) => Text(Assert.Single((await mona.OkAsync($"Task/{action}", new { TaskIds = new[] { id } })).GetProperty("Failed").EnumerateArray()), "ErrorCode");
        async Task<int> CountAsync(object request) => (await mona.OkAsync("Task/List", request)).GetProperty("TotalCount").GetInt32();
    }

    [Fact]
    public async Task Of_many_tasks_the_refused_ones_are_named_and_the_others_change()
    {
        using var mona = await PersonAsync(Employee);
        using var omar = await PersonAsync(Employee);
        var project = await omar.ProjectAsync(new { Visibility = "company" });
        var (own, open, hidden) = (await mona.AddAsync(new { Title = "لي" }), await omar.AddAsync(new { Title = "للعرض", ProjectId = project }), await omar.AddAsync(new { Title = "مخفية" }));
        var failed = (await mona.OkAsync("Task/UpdateMany", new { TaskIds = new[] { own, open, hidden }, Entity = new { Priority = "urgent" } })).GetProperty("Failed").EnumerateArray()
            .Select(one => (one.GetProperty("TaskId").GetInt32(), Text(one, "ErrorCode"), Text(one, "Title"))).ToList();
        Assert.Equal([(open, "AccessDenied", "للعرض"), (hidden, "EntityNotFound", null)], failed);
        Assert.Equal("urgent", Text((await mona.ReadAsync(own)).GetProperty("Entity"), "Priority"));
        Assert.Equal("none", Text((await omar.ReadAsync(open)).GetProperty("Entity"), "Priority"));
        Assert.Equal("TooMany", await mona.RefusedAsync("Task/UpdateMany", new { TaskIds = Enumerable.Range(1, TaskDesk.MostAtOnce + 1), Entity = new { Priority = "low" } }));
    }

    [Fact]
    public async Task A_day_is_the_same_everywhere_and_a_moment_belongs_to_the_day_of_the_reader()
    {
        using var mona = await PersonAsync(Employee);
        var now = DateTimeOffset.UtcNow;
        var (riyadh, honolulu) = ("Asia/Riyadh", "Pacific/Honolulu");
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById(riyadh)).DateTime);
        var me = new { mona.UserId };
        await mona.AddAsync(new { Title = "أمس", AssigneeId = me.UserId, DueDate = today.AddDays(-1) });
        await mona.AddAsync(new { Title = "اليوم", AssigneeId = me.UserId, DueDate = today });
        await mona.AddAsync(new { Title = "غدًا", AssigneeId = me.UserId, DueDate = today.AddDays(1) });
        await mona.AddAsync(new { Title = "لاحقًا", AssigneeId = me.UserId, DueDate = today.AddDays(30) });
        await mona.AddAsync(new { Title = "بلا موعد", AssigneeId = me.UserId });
        Assert.Equal(["أمس"], await TitlesAsync(new { Scope = "assigned", Due = "overdue" }, riyadh));
        Assert.Equal(["اليوم"], await TitlesAsync(new { Scope = "created", Due = "today" }, riyadh));
        Assert.Equal(["غدًا"], await TitlesAsync(new { Scope = "created", Due = "tomorrow" }, riyadh));
        Assert.Equal(["اليوم", "غدًا"], await TitlesAsync(new { Scope = "created", Due = "week" }, riyadh));
        Assert.Equal(["غدًا", "لاحقًا"], await TitlesAsync(new { Scope = "created", Due = "upcoming" }, riyadh));
        Assert.Equal(["بلا موعد"], await TitlesAsync(new { Scope = "created", Due = "none" }, riyadh));
        var counts = await mona.OkAsync("Task/Count", new { TimeZone = riyadh });
        Assert.Equal((5, 1, 1, 2, 1), (Number("Assigned"), Number("Overdue"), Number("Today"), Number("Upcoming"), Number("NoDate")));

        // One moment: early tomorrow in Riyadh is still the day before in Honolulu.
        await mona.AddAsync(new { Title = "اجتماع", DueDate = today.AddDays(1), DueTime = "01:00", TimeZone = riyadh });
        Assert.Contains("اجتماع", await TitlesAsync(new { Scope = "created", Due = "tomorrow" }, riyadh));
        var there = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(new DateTimeOffset(today.AddDays(1).ToDateTime(new(1, 0)), TimeSpan.FromHours(3)), TimeZoneInfo.FindSystemTimeZoneById(honolulu)).DateTime);
        var hereNow = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById(honolulu)).DateTime);
        Assert.Equal(there == hereNow, (await TitlesAsync(new { Scope = "created", Due = "today" }, honolulu)).Contains("اجتماع"));
        Assert.Equal("InvalidTimeZone", await mona.RefusedAsync("Task/List", new { Filter = new { Due = "today" } }));
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("Task/List", new { Filter = new { Due = "someday" }, TimeZone = riyadh }));
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("Task/List", new { Filter = new { Scope = "'" } }));

        int Number(string name) => counts.GetProperty(name).GetInt32();
        async Task<List<string?>> TitlesAsync(object filter, string zone) =>
            [.. (await mona.OkAsync("Task/List", new { Filter = filter, TimeZone = zone, Sort = Of("DueDate") })).GetProperty("Entities").EnumerateArray().Select(one => Text(one, "Title"))];
    }

    [Fact]
    public async Task The_search_follows_the_Arabic_rules_and_the_order_follows_the_meaning()
    {
        using var mona = await PersonAsync(Employee);
        var word = Unique("اعداد");
        await mona.AddAsync(new { Title = $"إعداد التقرير {word}", Priority = "low", Tags = new[] { $"إدارة {word}" } });
        var urgent = await mona.AddAsync(new { Title = "أخرى", Description = $"<p>تَقْرِير</p><p>{word}</p>", Priority = "urgent", Tags = new[] { $"ادارة {word}" } });
        Assert.Equal(2, (await mona.OkAsync("Task/List", new { ContainsText = $"تقرير {word}" })).GetProperty("TotalCount").GetInt32());
        var found = (await mona.OkAsync("Task/List", new { Filter = new { Tags = new[] { $"إداره {word}" } }, Sort = Of("Priority DESC") })).GetProperty("Entities").EnumerateArray().ToList();
        Assert.Equal(["urgent", "low"], found.Select(one => Text(one, "Priority")));
        Assert.Equal(1L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "TaskTags" WHERE "Name" LIKE '%{word}'"""));
        Assert.Equal(urgent, Only(await mona.OkAsync("Task/List", new { ContainsText = $"t-{urgent}" })).GetProperty("TaskId").GetInt32());
    }

    [Fact]
    public async Task A_record_is_linked_only_by_people_who_may_see_it()
    {
        using var mona = await PersonAsync([.. Employee, OrderPermissions.All]);
        using var omar = await PersonAsync(Employee);
        var order = await server.Database.ReadAsync<int>("""INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") VALUES ('عميل سري', now(), 'card', 0, now(), 0) RETURNING "OrderId" """);
        var type = OrderRow.Fields.RowIdentifier;
        var id = (await mona.OkAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "متابعة الطلب", AssigneeId = omar.UserId }, Records = new[] { new { RecordType = type, RecordId = $"{order}" } } })).GetProperty("TaskId").GetInt32();
        var record = Assert.Single((await mona.ReadAsync(id)).GetProperty("Records").EnumerateArray());
        Assert.Equal(("عميل سري", $"/orders/{order}"), (Text(record, "Detail"), Text(record, "Url")));
        Assert.Equal(1, (await mona.OkAsync("Task/List", new { Filter = new { RecordType = type, RecordId = $"{order}" } })).GetProperty("TotalCount").GetInt32());
        Assert.Empty((await omar.ReadAsync(id)).GetProperty("Records").EnumerateArray());
        foreach (var (kind, key) in new[] { (type, $"{order}"), (type, "999999"), (type, $"0{order}"), ("Users", "1"), ("", "") })
            Assert.Equal("NoSuchRecord", await omar.RefusedAsync("Task/Link", new { TaskId = id, RecordType = kind, RecordId = key }));
        Assert.Equal("NoSuchRecord", await omar.RefusedAsync("Task/Unlink", new { TaskId = id, RecordType = type, RecordId = $"{order}" }));
        await mona.OkAsync("Task/Unlink", new { TaskId = id, RecordType = type, RecordId = $"{order}" });
        Assert.Empty((await mona.ReadAsync(id)).GetProperty("Records").EnumerateArray());
    }

    [Fact]
    public async Task A_file_holds_what_the_list_shows_and_no_more()
    {
        using var mona = await PersonAsync([.. Employee, TaskPermissions.Export]);
        using var omar = await PersonAsync(Employee);
        var word = Unique("ملف");
        await mona.AddAsync(new { Title = $"={word}", AssigneeId = mona.UserId });
        await mona.AddAsync(new { Title = $"غير مسندة {word}" });
        await omar.AddAsync(new { Title = $"خاصة {word}" });
        using var answer = await mona.SendAsync("Task/Export", new { Format = "csv", TimeZone = "Asia/Riyadh", ContainsText = word, Filter = new { Scope = "assigned" } });
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.Contains($"'={word}", text, StringComparison.Ordinal);
        Assert.DoesNotContain("خاصة", text, StringComparison.Ordinal);
        Assert.DoesNotContain("غير مسندة", text, StringComparison.Ordinal);
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Task/Export", new { Format = "csv", TimeZone = "Asia/Riyadh" }));
    }

    [Fact]
    public async Task A_project_keeps_its_parts_and_an_archived_one_can_only_be_read()
    {
        using var mona = await PersonAsync(Employee);
        var project = await mona.ProjectAsync(new { Visibility = "private", Sections = new[] { new { Name = "أول" }, new { Name = "ثان" } }, Milestones = new[] { new { Name = "إطلاق", DueDate = "2027-03-01" } } });
        var entity = (await mona.OkAsync("Project/Retrieve", new { ProjectId = project })).GetProperty("Entity");
        var sections = entity.GetProperty("Sections").EnumerateArray().Select(one => one.GetProperty("Id").GetInt32()).ToList();
        var task = await mona.AddAsync(new { Title = "في القسم", ProjectId = project, SectionId = sections[0] });
        // The two swap their names, and the second goes away with its name.
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Sections = new[] { new { Id = sections[1], Name = "أول" }, new { Id = sections[0], Name = "ثان" } } } });
        Assert.Equal("ثان", Text((await mona.ReadAsync(task)).GetProperty("Entity"), "SectionName"));
        await mona.OkAsync("Project/Update", new { ProjectId = project, Version = 2, Entity = new { Sections = new[] { new { Id = sections[1], Name = "أول" } } } });
        Assert.Null(Text((await mona.ReadAsync(task)).GetProperty("Entity"), "SectionName"));
        Assert.Equal("ConcurrencyConflict", await mona.RefusedAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { Name = "x" } }));

        await mona.OkAsync("Project/Archive", new { ProjectId = project });
        Assert.Equal("ProjectIsArchived", await mona.RefusedAsync("Task/Update", new { TaskId = task, Version = 1, Entity = new { Title = "x" } }));
        Assert.Equal("ProjectIsArchived", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = project } }));
        await mona.OkAsync("Project/Restore", new { ProjectId = project });
        await mona.ChangeAsync(task, new { Title = "عادت" });

        var code = Text(entity, "Code");
        Assert.Equal("CodeTaken", await mona.RefusedAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = new { Code = code!.ToUpperInvariant(), Name = "x" } }));
        foreach (var wrong in Of("a", "1AB", "مشروع", "TOOLONGCODE"))
            Assert.Equal("WrongCode", await mona.RefusedAsync("Project/Create", new { RequestId = Guid.NewGuid(), Entity = new { Code = wrong, Name = "x" } }));
    }

    /// <summary>A rule or a job acts with the rights that its owner has now, and a listener can refuse and take part in the same transaction.</summary>
    [Fact]
    public async Task Work_without_a_request_has_the_rights_of_a_person()
    {
        using var mona = await PersonAsync(TaskPermissions.Create, TaskPermissions.EditOwn);
        var (actors, desk) = (server.Services.GetRequiredService<TaskActors>(), server.Services.GetRequiredService<TaskDesk>());
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        using (var uow = new UnitOfWork(connection))
        {
            var id = desk.Create(uow, actors.Of(connection, mona.UserId), new TaskRow { Title = "من قاعدة" });
            Assert.True(TaskAccess.RightsTo(connection, actors.Of(connection, mona.UserId), [id])[id].MayEdit);
            uow.Commit();
        }
        await WriteAsync($"""UPDATE "Users" SET "IsActive" = 0 WHERE "UserId" = {mona.UserId}""");
        using var again = new UnitOfWork(connection);
        Assert.Equal("AccessDenied", Assert.Throws<Serenity.Services.ValidationError>(() => desk.Create(again, actors.Of(connection, mona.UserId), new TaskRow { Title = "x" })).ErrorCode);
    }

    [Theory]
    [InlineData("<p>a</p>", "<p>a</p>")]
    [InlineData("<h1>a</h1><p style=\"color:red\" class=\"x\" id=\"y\" dir=\"rtl\">b</p>", "a<p dir=\"rtl\">b</p>")]
    [InlineData("<a href=\"javascript:alert(1)\">x</a>", "<a rel=\"noopener noreferrer nofollow\" target=\"_blank\">x</a>")]
    [InlineData("<a href=\"JaVa&#x09;Script:alert(1)\">x</a>", "<a rel=\"noopener noreferrer nofollow\" target=\"_blank\">x</a>")]
    [InlineData("<a href=\"https://example.com/\" onmouseover=\"x()\" target=\"_top\">x</a>", "<a href=\"https://example.com/\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">x</a>")]
    [InlineData("<div><script>a()</script><style>b{}</style>نص</div>", "نص")]
    [InlineData("<script>&lt;img src=x onerror=a()&gt;</script>x<noscript><p title=\"</noscript><img src=x onerror=a()>\"></p></noscript>", "x\"&gt;<p></p>")]
    [InlineData("<img src=x onerror=alert(1)><svg><script>x</script></svg><iframe src=//x></iframe>", null)]
    [InlineData("<p><br></p>", null)]
    [InlineData("<ol start=\"3\" type=\"a\"><li>x</li></ol>", "<ol start=\"3\" type=\"a\"><li>x</li></ol>")]
    [InlineData("<table><tbody><tr><td colspan=\"2\" href=\"x\">x</td></tr></tbody></table>", "<table><tbody><tr><td colspan=\"2\">x</td></tr></tbody></table>")]
    public void Formatted_text_keeps_only_what_the_editor_writes(string html, string? clean) => Assert.Equal(clean, RichText.Clean(html));

    [Fact]
    public void The_cleaner_and_the_editor_allow_the_same()
    {
        Assert.Equal("أول ثان", RichText.TextOf("<p>أول</p><p>ثان</p>"));
        var source = File.ReadAllText(Path.Combine(Root(), "src/Lozema.React/rich-text/allowed.ts"));
        var list = source[source.IndexOf("allowedHtml", StringComparison.Ordinal)..];
        foreach (var (tag, attributes) in RichText.Allowed)
        {
            Assert.Matches($@"\b{tag}\b", list);
            foreach (var attribute in attributes)
                Assert.Contains(attribute, list, StringComparison.Ordinal);
        }
    }

    private static string Root()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(folder.FullName, "Lozema.slnx")))
            folder = folder.Parent!;
        return folder.FullName;
    }

    private static string[] Of(params string[] words) => words;
    private static string? Text(JsonElement from, string name) => from.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null ? value.ToString() : null;
    private static JsonElement Only(JsonElement answer) => Assert.Single(answer.GetProperty("Entities").EnumerateArray());
    private static string Unique(string word) => $"{word} {Interlocked.Increment(ref last)}x{Guid.NewGuid():N}"[..(word.Length + 14)];

    private Task<int> StatusAsync(string category) => server.StatusAsync(category);

    private Task WriteAsync(string sql) => server.WriteAsync(sql);

    private Task<TaskPerson> PersonAsync(params string[] rights) => TaskPerson.WithAsync(server, rights);
}
