using System.Text.Json;
using System.Text.Json.Nodes;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Serenity.Services;
using Xunit;
using static Lozema.Admin.Tests.ProjectPerson;

namespace Lozema.Admin.Tests;

/// <summary>TM-18.1: workflows. No task is lost, whatever happens to its status.</summary>
public sealed class TaskSettingTests(AdminServer server)
{
    private static readonly string[] keeper = [.. Employee, TaskPermissions.Settings];

    /// <summary>With the keys begin, work, check, end and off.</summary>
    private static JsonObject Plan(string? name = null) => JsonNode.Parse($$"""
        {
            "ArabicName": "{{name ?? Unique("سير")}}", "EnglishName": "Flow",
            "Statuses": [
                { "Key": "begin", "ArabicName": "جديدة", "EnglishName": "New", "Category": "todo", "IsDefault": true }, { "Key": "work", "ArabicName": "جارية", "Category": "active", "Tone": "info" },
                { "Key": "check", "ArabicName": "فحص", "Category": "review", "NeedsApproval": true }, { "Key": "end", "ArabicName": "تمت", "Category": "done", "Tone": "success" }, { "Key": "off", "ArabicName": "ألغيت", "Category": "cancelled" }],
            "Steps": [{ "From": "work", "To": "end", "Needs": ["DueDate"] }]
        }
        """)!.AsObject();

    private static async Task<JsonObject> SaveAsync(ProjectPerson person, JsonObject wish, object? replace = null)
    {
        var answer = await person.OkAsync("Workflow/Save", new { WorkflowId = (int?)wish["WorkflowId"], Version = (int?)wish["Version"], Entity = wish, Replace = replace });
        return JsonNode.Parse(answer.List("Workflows").Single(one => one.Number("WorkflowId") == answer.Number("SavedId")).GetRawText())!.AsObject();
    }

    private static Task<string?> RefusedAsync(ProjectPerson person, JsonObject wish, object? replace = null) =>
        person.RefusedAsync("Workflow/Save", new { WorkflowId = (int?)wish["WorkflowId"], Version = (int?)wish["Version"], Entity = wish, Replace = replace });

    private static JsonObject Status(JsonObject workflow, string name) => workflow["Statuses"]!.AsArray().Select(one => one!.AsObject()).Single(one => (string?)one["ArabicName"] == name);
    private static int IdOf(JsonObject workflow, string name) => (int)Status(workflow, name)["StatusId"]!;

    private static JsonObject Without(JsonObject workflow, string name)
    {
        var copy = workflow.DeepClone().AsObject();
        var id = IdOf(copy, name);
        copy["Statuses"]!.AsArray().Remove(Status(copy, name));
        foreach (var step in copy["Steps"]!.AsArray().Where(step => (int)step!["FromStatusId"]! == id || (int)step["ToStatusId"]! == id).ToList())
            copy["Steps"]!.AsArray().Remove(step);
        return copy;
    }

    [Fact]
    public async Task A_workflow_is_written_as_a_whole_and_only_with_the_right()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        var made = await SaveAsync(mona, Plan());
        Assert.Equal(["جديدة", "جارية", "فحص", "تمت", "ألغيت"], made["Statuses"]!.AsArray().Select(one => (string?)one!["ArabicName"]));
        Assert.Equal((true, "anyone", IdOf(made, "جارية"), IdOf(made, "تمت")), ((bool)Status(made, "فحص")["NeedsApproval"]!, (string?)made["Reopen"], (int)made["Steps"]![0]!["FromStatusId"]!, (int)made["Steps"]![0]!["ToStatusId"]!));
        // Everybody reads it, because it stands in every list.
        Assert.Contains((await omar.OkAsync("Workflow/List", new { })).List("Workflows"), one => one.Number("WorkflowId") == (int)made["WorkflowId"]!);
        Assert.Equal("AccessDenied", await RefusedAsync(omar, made));
        foreach (var action in new[] { "Delete", "MakeDefault" })
            Assert.Equal("AccessDenied", await omar.RefusedAsync($"Workflow/{action}", new { WorkflowId = (int)made["WorkflowId"]! }));

        // Two swap their names and places, one is new, and the page sends back what it got.
        var wish = made.DeepClone().AsObject();
        (Status(wish, "جديدة")["ArabicName"], Status(wish, "جارية")["ArabicName"]) = ("جارية", "مؤقت");
        Status(wish, "مؤقت")["ArabicName"] = "جديدة";
        wish["Statuses"]!.AsArray().Insert(0, new JsonObject { ["Key"] = "x", ["ArabicName"] = "أفكار", ["Category"] = "backlog" });
        wish["Reopen"] = "nobody";
        var changed = await SaveAsync(mona, wish);
        Assert.Equal(["أفكار", "جارية", "جديدة", "فحص", "تمت", "ألغيت"], changed["Statuses"]!.AsArray().Select(one => (string?)one!["ArabicName"]));
        Assert.Equal((IdOf(made, "جديدة"), IdOf(made, "جارية"), "nobody"), (IdOf(changed, "جارية"), IdOf(changed, "جديدة"), (string?)changed["Reopen"]));
        Assert.Single(changed["Steps"]!.AsArray());
        Assert.Equal("ConcurrencyConflict", await RefusedAsync(mona, wish));
        Assert.Equal(2, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "AuditEntries" WHERE "RecordType" = 'Tasks.TaskWorkflow' AND "RecordId" = '{made["WorkflowId"]}'"""));

        await mona.OkAsync("Workflow/Delete", new { WorkflowId = (int)made["WorkflowId"]! });
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Workflow/Delete", new { WorkflowId = (int)made["WorkflowId"]! }));
    }

    [Fact]
    public async Task A_workflow_that_nobody_could_work_with_is_refused()
    {
        using var mona = await NewAsync(server, keeper);
        var other = await SaveAsync(mona, Plan());
        foreach (var (code, change) in new (string, Action<JsonObject>)[]
        {
            ("NameNeeded", plan => plan["ArabicName"] = " "),
            ("NameNeeded", plan => plan["Statuses"]![1]!["ArabicName"] = new string('ب', 101)),
            ("NameTaken", plan => plan["ArabicName"] = (string?)other["ArabicName"]),
            ("NameTaken", plan => plan["Statuses"]![1]!["ArabicName"] = "جديدة"),
            ("WrongStatuses", plan => plan["Statuses"]![0]!["IsDefault"] = false),
            ("WrongStatuses", plan => plan["Statuses"]![1]!["IsDefault"] = true),
            ("WrongStatuses", plan => (plan["Statuses"]![0]!["IsDefault"], plan["Statuses"]![3]!["IsDefault"]) = (false, true)),
            ("WrongStatuses", plan => plan["Statuses"]![3]!["Category"] = "cancelled"),
            ("WrongStatuses", plan => (plan["Statuses"], plan["Steps"]) = (new JsonArray(), new JsonArray())),
            ("WrongValue", plan => plan["Statuses"]![1]!["Category"] = "later"),
            ("WrongValue", plan => plan["Statuses"]![1]!["Tone"] = "#ff0000"),
            ("WrongValue", plan => plan["Statuses"]![1]!["Key"] = "begin"),
            ("WrongValue", plan => plan["Statuses"]![1]!["StatusId"] = IdOf(other, "جارية")),
            ("WrongValue", plan => plan["Reopen"] = "x"),
            ("WrongValue", plan => plan["Steps"]![0]!["To"] = "nowhere"),
            ("WrongValue", plan => plan["Steps"]![0]!["To"] = "work"),
            ("WrongValue", plan => plan["Steps"]![0]!["Needs"] = new JsonArray("OwnerId; DROP")),
            ("WrongValue", plan => plan["Steps"]!.AsArray().Add(plan["Steps"]![0]!.DeepClone())),
        })
        {
            var plan = Plan();
            change(plan);
            Assert.Equal((code, plan.ToJsonString()), (await RefusedAsync(mona, plan), plan.ToJsonString()));
        }
    }

    [Fact]
    public async Task A_status_in_use_goes_only_with_another_in_its_place_and_no_task_is_lost()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        var flow = await SaveAsync(mona, Plan());
        var project = await omar.AddProjectAsync(new { Visibility = "private", WorkflowId = (int)flow["WorkflowId"]! });
        var secret = Unique("سر عمر");
        var hidden = await omar.AddTaskAsync(new { Title = secret, ProjectId = project, Visibility = "private", StatusId = IdOf(flow, "جارية") });
        var open = await omar.AddTaskAsync(new { Title = "ظاهرة", ProjectId = project, StatusId = IdOf(flow, "جارية") });
        var done = await omar.AddTaskAsync(new { Title = "تمت", ProjectId = project, StatusId = IdOf(flow, "تمت") });
        await omar.OkAsync("Task/Archive", new { TaskIds = new[] { open } });
        var finished = (await omar.TaskAsync(done)).Text("CompletedDate");

        // Its meaning stays while tasks have it, and it does not go without a place for them. The answer says nothing about those tasks.
        var other = flow.DeepClone().AsObject();
        Status(other, "جارية")["Category"] = "done";
        Assert.Equal("MeaningStays", await RefusedAsync(mona, other));
        var less = Without(flow, "جارية");
        using (var answer = await mona.SendAsync("Workflow/Save", new { WorkflowId = (int)flow["WorkflowId"]!, Version = 1, Entity = less }))
        {
            var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            Assert.Contains("StatusInUse", text, StringComparison.Ordinal);
            Assert.DoesNotContain(secret, text, StringComparison.Ordinal);
            Assert.DoesNotContain($"{hidden}", text, StringComparison.Ordinal);
        }
        Assert.Equal("WrongReplacement", await RefusedAsync(mona, less, new Dictionary<string, string> { [$"{IdOf(flow, "جارية")}"] = "gone" }));
        // Nothing of a refused change stays, not even a new status.
        Assert.Equal(flow.ToJsonString(), JsonNode.Parse((await mona.OkAsync("Workflow/List", new { })).List("Workflows").Single(one => one.Number("WorkflowId") == (int)flow["WorkflowId"]!).GetRawText())!.ToJsonString());

        // Into a completed status, which sets the time of completion. It goes for the archive and for what the person does not see as well.
        var before = await CountAsync();
        var next = await SaveAsync(mona, less, new Dictionary<string, string> { [$"{IdOf(flow, "جارية")}"] = $"{IdOf(flow, "تمت")}" });
        Assert.Equal(before, await CountAsync());
        foreach (var id in new[] { hidden, open })
        {
            var task = await omar.TaskAsync(id);
            Assert.Equal((IdOf(flow, "تمت"), "done", true), (task.Number("StatusId"), task.Text("State"), task.Text("CompletedDate") is not null));
            var last = (await omar.OkAsync("Task/History", new { TaskId = id })).List("Events")[0];
            Assert.Equal(("status", mona.UserId, "active", "done"), (last.Text("Kind"), last.Number("UserId"), last.GetProperty("Data").Text("FromState"), last.GetProperty("Data").Text("ToState")));
        }

        // And from there into a new, open one. A task that was finished before loses its time as well.
        Assert.Equal(finished, (await omar.TaskAsync(done)).Text("CompletedDate"));
        var last2 = Without(next, "تمت");
        last2["Statuses"]!.AsArray().Add(new JsonObject { ["Key"] = "new", ["ArabicName"] = "منتهية", ["Category"] = "done" });
        last2["Statuses"]!.AsArray().Add(new JsonObject { ["Key"] = "again", ["ArabicName"] = "تعاد", ["Category"] = "waiting" });
        var end = await SaveAsync(mona, last2, new Dictionary<string, string> { [$"{IdOf(flow, "تمت")}"] = "again" });
        Assert.Equal(before, await CountAsync());
        Assert.Equal((IdOf(end, "تعاد"), "waiting", (string?)null), ((await omar.TaskAsync(done)).Number("StatusId"), (await omar.TaskAsync(done)).Text("State"), (await omar.TaskAsync(done)).Text("CompletedDate")));
        Assert.Equal("WorkflowInUse", await mona.RefusedAsync("Workflow/Delete", new { WorkflowId = (int)flow["WorkflowId"]! }));

        Task<long> CountAsync() => server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Tasks" t JOIN "TaskStatuses" s USING ("StatusId") WHERE t."ProjectId" = {project} AND s."WorkflowId" = {flow["WorkflowId"]}""");
    }

    [Fact]
    public async Task A_project_with_tasks_changes_its_workflow_by_meaning_or_by_choice()
    {
        using var mona = await NewAsync(server, [.. keeper, TaskApprovalPermissions.Approve]);
        using var omar = await NewAsync(server, Employee);
        var (first, second) = (await SaveAsync(mona, Plan()), await SaveAsync(mona, Without(await SaveAsync(mona, Plan()), "فحص")));
        var project = await omar.AddProjectAsync(new { Visibility = "private", WorkflowId = (int)first["WorkflowId"]!, Members = new[] { new { mona.UserId, Role = "member" } } });
        var working = await omar.AddTaskAsync(new { Title = "جارية", ProjectId = project, StatusId = IdOf(first, "جارية") });
        // This status wants an approval first, so nothing begins there.
        Assert.Equal("ApprovalNeeded", await omar.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "فحص", ProjectId = project, StatusId = IdOf(first, "فحص") } }));
        var checking = await omar.AddTaskAsync(new { Title = "فحص", ProjectId = project });
        var approval = (await omar.OkAsync("../Approvals/Approval/Ask", new { RequestId = Guid.NewGuid(), Subject = "task", SubjectId = checking, UserIds = new[] { mona.UserId } })).List("Approvals")[0].Number("ApprovalId");
        await mona.OkAsync("../Approvals/Approval/Decide", new { ApprovalId = approval, Position = 1, Decision = "approved" });
        await omar.ChangeTaskAsync(checking, new { StatusId = IdOf(first, "فحص") });
        var wish = new { ProjectId = project, Version = 1, WorkflowId = (int)second["WorkflowId"]! };
        Assert.Equal("WorkflowInUse", await omar.RefusedAsync("Project/Update", new { ProjectId = project, Version = 1, Entity = new { wish.WorkflowId } }));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Project/SetWorkflow", wish));
        Assert.Equal("StatusInUse", await omar.RefusedAsync("Project/SetWorkflow", wish));
        Assert.Equal("WrongReplacement", await omar.RefusedAsync("Project/SetWorkflow", new { wish.ProjectId, wish.Version, wish.WorkflowId, Replace = Map(IdOf(first, "فحص"), IdOf(first, "تمت")) }));
        await omar.OkAsync("Project/SetWorkflow", new { wish.ProjectId, wish.Version, wish.WorkflowId, Replace = Map(IdOf(first, "فحص"), IdOf(second, "جديدة")) });
        Assert.Equal(IdOf(second, "جارية"), (await omar.TaskAsync(working)).Number("StatusId"));
        Assert.Equal(IdOf(second, "جديدة"), (await omar.TaskAsync(checking)).Number("StatusId"));
        Assert.Equal((wish.WorkflowId, 2), ((await omar.ProjectAsync(project)).Number("WorkflowId"), (await omar.ProjectAsync(project)).Number("Version")));
        // They can be worked with as before.
        await omar.ChangeTaskAsync(checking, new { StatusId = IdOf(second, "تمت") });
        Assert.Equal("ConcurrencyConflict", await omar.RefusedAsync("Project/SetWorkflow", wish));
    }

    private static Dictionary<string, int> Map(int from, int to) => new() { [$"{from}"] = to };

    [Fact]
    public async Task Finished_tasks_are_opened_again_only_by_those_whom_the_workflow_allows()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        var flow = await SaveAsync(mona, Plan());
        var project = await mona.AddProjectAsync(new { Visibility = "private", WorkflowId = (int)flow["WorkflowId"]!, Members = new[] { new { omar.UserId, Role = "member" } } });
        var task = await mona.AddTaskAsync(new { Title = "منتهية", ProjectId = project, StatusId = IdOf(flow, "تمت") });
        await omar.ChangeTaskAsync(task, new { StatusId = IdOf(flow, "جارية") });
        await omar.ChangeTaskAsync(task, new { StatusId = IdOf(flow, "تمت"), DueDate = "2027-01-01" });

        flow["Reopen"] = "managers";
        flow = await SaveAsync(mona, flow);
        Assert.Equal("AccessDenied", await MoveAsync(omar, "جديدة"));
        // Another finished one is not a new beginning.
        Assert.Null(await MoveAsync(omar, "ألغيت"));
        Assert.Null(await MoveAsync(mona, "جديدة"));
        Assert.Null(await MoveAsync(mona, "تمت"));
        flow["Reopen"] = "nobody";
        flow = await SaveAsync(mona, flow);
        Assert.Equal("WrongStep", await MoveAsync(mona, "جديدة"));

        async Task<string?> MoveAsync(ProjectPerson person, string name)
        {
            var version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {task}""");
            using var answer = await person.SendAsync("Task/Update", new { TaskId = task, Version = version, Entity = new { StatusId = IdOf(flow, name) } });
            var text = JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement;
            return answer.IsSuccessStatusCode ? null : text.GetProperty("Error").Text("Code");
        }
    }

    [Fact]
    public async Task Tasks_that_change_while_a_status_is_taken_away_all_end_in_a_status_that_exists()
    {
        using var mona = await NewAsync(server, keeper);
        var flow = await SaveAsync(mona, Plan());
        var project = await mona.AddProjectAsync(new { Visibility = "private", WorkflowId = (int)flow["WorkflowId"]! });
        var tasks = new List<int>();
        for (var i = 0; i < 12; i++)
            tasks.Add(await mona.AddTaskAsync(new { Title = $"مهمة {i}", ProjectId = project }));
        // Half of them want the status that is just being taken away.
        var moves = tasks.Take(6).Select(id => mona.SendAsync("Task/Update", new { TaskId = id, Version = 1, Entity = new { StatusId = IdOf(flow, "جارية") } })).ToList();
        var end = await SaveAsync(mona, Without(flow, "جارية"), new Dictionary<string, string> { [$"{IdOf(flow, "جارية")}"] = $"{IdOf(flow, "فحص")}" });
        foreach (var answer in await Task.WhenAll(moves))
            answer.Dispose();
        Assert.Equal(12L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Tasks" t JOIN "TaskStatuses" s USING ("StatusId") WHERE t."ProjectId" = {project} AND s."WorkflowId" = {end["WorkflowId"]}"""));
        Assert.Equal(4, end["Statuses"]!.AsArray().Count);
    }

    /// <summary>In a second company and without keeping it, because every other test uses the default workflow of the first one.</summary>
    [Fact]
    public async Task Tasks_without_a_project_change_over_to_a_new_default_workflow()
    {
        using var mona = await NewAsync(server, keeper);
        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<TaskWorkflowRow>();
        using var uow = new UnitOfWork(connection);
        var company = Number("""INSERT INTO "Companies" ("ArabicName", "InsertDate", "InsertUserId") VALUES ('ثالثة', now(), 0) RETURNING "CompanyId" """);
        var old = Number($"""INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "IsDefault", "InsertDate", "InsertUserId") VALUES ({company}, 'قديم', true, now(), 0) RETURNING "WorkflowId" """);
        var (todo, review) = (AddStatus("للتنفيذ", "todo"), AddStatus("مراجعة", "review"));
        var (free, reviewed) = (AddTask(todo, "todo"), AddTask(review, "review"));
        var project = Number($"""INSERT INTO "Projects" ("CompanyId", "Code", "Name", "WorkflowId", "OwnerId", "Visibility", "InsertDate", "InsertUserId") VALUES ({company}, 'AB', 'x', {old}, {mona.UserId}, 'company', now(), 0) RETURNING "ProjectId" """);
        var kept = AddTask(review, "review", project);

        var (desk, actor) = (server.Services.GetRequiredService<WorkflowDesk>(), new TaskActor(mona.UserId, company, right => right == TaskPermissions.Settings));
        var next = desk.Save(uow, actor, null, new()
        {
            ArabicName = "جديد",
            Statuses = [new() { Key = "a", ArabicName = "أ", Category = TaskState.ToDo, IsDefault = true }, new() { Key = "b", ArabicName = "ب", Category = TaskState.Done }],
        }, null, null);
        var statuses = WorkflowDesk.Read(connection, actor, next).Single().Statuses;
        Assert.Equal("DefaultStays", Assert.Throws<ValidationError>(() => desk.Delete(uow, actor, old)).ErrorCode);
        Assert.Equal("StatusInUse", Assert.Throws<ValidationError>(() => desk.MakeDefault(uow, actor, next, null)).ErrorCode);
        desk.MakeDefault(uow, actor, next, new Dictionary<int, int> { [review] = statuses[1].StatusId!.Value });
        Assert.Equal((statuses[0].StatusId, statuses[1].StatusId, review), (StatusOf(free), StatusOf(reviewed), StatusOf(kept)));
        Assert.Equal([(next, true), (old, false)], WorkflowDesk.Read(connection, actor, null).Select(one => (one.WorkflowId, one.IsDefault)));
        // The old one still has a project.
        Assert.Equal("WorkflowInUse", Assert.Throws<ValidationError>(() => desk.Delete(uow, actor, old)).ErrorCode);
        // Nobody reaches the workflow of another company.
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Workflow/Delete", new { WorkflowId = old }));

        int Number(string sql) => connection.Query<int>(sql).Single();
        int AddStatus(string name, string category) => Number($"""INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "Category", "Position", "IsDefault") VALUES ({old}, '{name}', '{category}', 1, {category == "todo"}) RETURNING "StatusId" """);
        int AddTask(int status, string state, int? inProject = null) => Number($"""
            INSERT INTO "Tasks" ("CompanyId", "Title", "StatusId", "State", "Visibility", "OwnerId", "ProjectId", "InsertDate", "InsertUserId") VALUES ({company}, 'x', {status}, '{state}', 'people', {mona.UserId}, {inProject?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "NULL"}, now(), 0) RETURNING "TaskId"
            """);
        int? StatusOf(int task) => Number($"""SELECT "StatusId" FROM "Tasks" WHERE "TaskId" = {task}""");
    }
}
