using System.Text.Json;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-15: rules on tasks. Each test has a server of its own, because a run takes whatever waits, whoever's rule it is.</summary>
public sealed class TaskAutomationTests
{
    private static readonly string[] Writer = [.. Employee, TaskRulePermissions.Automate];
    private static readonly string[] Owner = ["owner"], Assignee = ["assignee"], Manager = ["manager"], Tag = ["عاجل"];

    [Fact]
    public async Task A_change_starts_a_rule_that_does_everything_once()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        using var omar = await server.PersonAsync(Employee);
        using var boss = await server.PersonAsync([.. Employee, TaskApprovalPermissions.Approve]);
        var project = await mona.ProjectAsync(new { Members = new[] { new { omar.UserId, Role = "member" } } });
        await RuleAsync(mona, "created", Condition("project", project), Action("assign", new { UserIds = new[] { omar.UserId } }), Action("priority", new { Priority = "high" }), Action("due", new { Days = 3 }),
            Action("status", new { State = "active" }), Action("follow", new { UserIds = new[] { omar.UserId } }), Action("subtask", new { Text = "تجهيز: {title}" }), Action("task", new { Text = "متابعة {number}", Days = 7, Roles = Owner }),
            Action("comment", new { Text = "<b>أهلًا</b>" }), Action("notice", new { Text = "بدأ العمل", Roles = Assignee }), Action("approval", new { UserIds = new[] { boss.UserId } }));
        var elsewhere = await mona.AddAsync(new { Title = "خارج المشروع" });
        var task = await mona.AddAsync(new { Title = "عرض", ProjectId = project });
        // Nothing happens inside the change itself.
        Assert.Equal("none", (await mona.ReadAsync(task)).GetProperty("Entity").Text("Priority"));
        await WorkAsync(server);
        Assert.Null((await RunsAsync(mona, "created"))[^1].Text("Message"));
        var now = (await mona.ReadAsync(task)).GetProperty("Entity");
        Assert.Equal((omar.UserId.ToString(System.Globalization.CultureInfo.InvariantCulture), "high", "active"), (now.Text("AssigneeId"), now.Text("Priority"), now.Text("State")));
        Assert.NotNull(now.Text("DueDate"));
        Assert.Equal(1, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "Tasks" WHERE "ParentId" = {task} AND "Title" = 'تجهيز: عرض'"""));
        Assert.Equal(1, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "Tasks" WHERE "Title" = 'متابعة T-{task}' AND "OwnerId" = {mona.UserId}"""));
        var said = Assert.Single(await mona.CommentsAsync(task));
        Assert.Equal(("True", mona.Name), (said.Text("ByRule"), said.Text("UserName")));
        Assert.DoesNotContain("<b>", said.Text("Html"), StringComparison.Ordinal);
        Assert.Contains("TaskRule ", await KindsAsync(server, omar), StringComparison.Ordinal);
        Assert.Equal(1, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "Approvals" WHERE "SubjectId" = {task}"""));
        // The two new tasks lie in the project as well, and the rule does not start itself again.
        var runs = await RunsAsync(mona, "created");
        Assert.Equal(["skipped", "skipped", "done"], runs.Select(one => one.Text("State")));
        Assert.All(runs.Take(2), one => Assert.Equal("Circle", one.Text("ErrorCode")));
        var version = now.Number("Version");
        await WorkAsync(server);
        Assert.Equal(version, (await mona.ReadAsync(task)).GetProperty("Entity").Number("Version"));
        Assert.Equal("none", (await mona.ReadAsync(elsewhere)).GetProperty("Entity").Text("Priority"));
    }

    [Fact]
    public async Task Each_trigger_starts_its_rule()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        using var omar = await server.PersonAsync(Employee);
        foreach (var trigger in new[] { "created", "status", "assigned", "priority", "completed", "approvalAsked", "approvalRejected", "unblocked", "subtaskDone" })
            await RuleAsync(mona, trigger, null, Action("comment", new { Text = trigger }));
        var task = await mona.AddAsync(new { Title = "أصل", Visibility = "people" });
        Assert.Equal("created", await SaidAsync(server, mona, task));
        await mona.ChangeAsync(task, new { Priority = "low", AssigneeId = omar.UserId });
        Assert.Equal("assigned priority", await SaidAsync(server, mona, task));
        // Separated duties: she asks, a third person decides.
        using var boss = await server.PersonAsync([.. Employee, TaskApprovalPermissions.Approve]);
        var asked = (await mona.OkAsync("Approvals/Approval/Ask", new { RequestId = Guid.NewGuid(), Subject = "task", SubjectId = task, UserIds = new[] { boss.UserId }, InOrder = false })).List("Approvals")[0];
        Assert.Equal("approvalAsked", await SaidAsync(server, mona, task));
        await boss.OkAsync("Approvals/Approval/Decide", new { ApprovalId = asked.Number("ApprovalId"), Position = 1, Decision = "rejected", Comment = "لا" });
        Assert.Equal("approvalRejected", await SaidAsync(server, mona, task));
        var part = await mona.AddAsync(new { Title = "جزء", ParentId = task });
        await WorkAsync(server);
        await mona.ChangeAsync(part, new { StatusId = await server.StatusOfAsync("done") });
        Assert.Equal("subtaskDone", await SaidAsync(server, mona, task));
        Assert.Equal("completed created status", await SaidAsync(server, mona, part));
        // The part for dependencies tells this one.
        using (var connection = server.Services.GetRequiredService<ISqlConnections>().NewFor<TaskRow>())
        using (var work = new UnitOfWork(connection))
        {
            var actor = server.Services.GetRequiredService<TaskActors>().Of(connection, mona.UserId);
            server.Services.GetRequiredService<TaskEvents>().Tell(work, actor, server.Services.GetRequiredService<TaskDesk>().Seen(connection, actor, task, null), [("unblocked", new() { To = $"{part}" })]);
            work.Commit();
        }
        Assert.Equal("unblocked", await SaidAsync(server, mona, task));
    }

    [Fact]
    public async Task Rules_that_start_each_other_come_to_an_end()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        await RuleAsync(mona, "priority", null, Action("status", new { State = "active" }), Action("status", new { State = "review" }));
        await RuleAsync(mona, "status", null, Action("priority", new { Priority = "high" }), Action("priority", new { Priority = "low" }));
        var task = await mona.AddAsync(new { Title = "دائرة" });
        await mona.ChangeAsync(task, new { Priority = "urgent" });
        await WorkAsync(server);
        // Both changes of the first start the second, and all four changes of the second end there.
        Assert.Equal(["skipped", "skipped", "skipped", "skipped", "done"], (await RunsAsync(mona, "priority")).Select(one => one.Text("State")));
        Assert.Equal(["done", "done"], (await RunsAsync(mona, "status")).Select(one => one.Text("State")));
        Assert.Equal(0, await server.Database.ReadAsync<int>("""SELECT count(*)::int FROM "TaskRuleRuns" WHERE "State" = 'waiting'"""));

        // A chain that is as long as allowed already, of rules that are all different.
        await server.RunSqlAsync($"""INSERT INTO "TaskRuleRuns" ("RuleId", "TaskId", "Key", "Chain", "InsertDate", "NextDate") SELECT "RuleId", {task}, 'test', ARRAY[901, 902, 903, 904, 905], now(), now() FROM "TaskRules" WHERE "Trigger" = 'priority'""");
        await WorkAsync(server);
        Assert.Equal("TooDeep", (await RunsAsync(mona, "status"))[0].Text("ErrorCode"));
    }

    [Fact]
    public async Task A_rule_has_the_rights_of_its_owner_and_stops_with_them()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        using var omar = await server.PersonAsync(Employee);
        using var admin = await server.AdministratorAsync();
        var rule = await RuleAsync(mona, "created", null, Action("priority", new { Priority = "high" }));
        var hidden = await omar.AddAsync(new { Title = "سر", Visibility = "private" });
        var open = await omar.AddAsync(new { Title = "للشركة", Visibility = "company" });
        await WorkAsync(server);
        // She does not see the first and may not change the second. The history tells her only of the second.
        Assert.Equal(["none", "none"], new[] { hidden, open }.Select(id => omar.ReadAsync(id).Result.GetProperty("Entity").Text("Priority")));
        var refused = Assert.Single(await RunsAsync(mona, "created"));
        Assert.Equal(("failed", "AccessDenied", "للشركة"), (refused.Text("State"), refused.Text("ErrorCode"), refused.Text("Title")));

        // The administrator sees the rule and may stop it, but never say what it does.
        Assert.Contains(await RulesAsync(admin), one => one.Number("RuleId") == rule);
        Assert.Equal("AccessDenied", await admin.RefusedAsync("Rule/Save", new { RuleId = rule, Version = 1, Rule = Wish("created", null, Action("priority", new { Priority = "low" })) }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Rule/List", new { }));
        await admin.OkAsync("Rule/Switch", new { RuleId = rule, IsOn = false });
        Assert.Equal("AccessDenied", await admin.RefusedAsync("Rule/Switch", new { RuleId = rule, IsOn = true }));
        await mona.OkAsync("Rule/Switch", new { RuleId = rule, IsOn = true });

        // Without the right the rule ends, and its owner hears of it.
        await mona.AddAsync(new { Title = "x" });
        await server.RunSqlAsync($"""DELETE FROM "UserPermissions" WHERE "UserId" = {mona.UserId} AND "PermissionKey" = '{TaskRulePermissions.Automate}'""");
        server.ForgetRights();
        await WorkAsync(server);
        Assert.Equal("rights", await server.Database.ReadAsync<string>($"""SELECT "StopReason" FROM "TaskRules" WHERE "RuleId" = {rule} AND NOT "IsOn" """));
        Assert.Contains("TaskRuleStopped", await KindsAsync(server, mona), StringComparison.Ordinal);
        Assert.Equal(0, await server.Database.ReadAsync<int>($"""SELECT count(*)::int FROM "Tasks" WHERE "OwnerId" = {mona.UserId} AND "Priority" = 'high'"""));
    }

    [Fact]
    public async Task A_task_that_the_owner_of_a_rule_does_not_see_leaves_no_trace()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        using var omar = await server.PersonAsync(Writer);
        await RuleAsync(mona, "priority", Condition("priority", "urgent"), Action("comment", new { Text = "x" }));
        var untouched = await TraceAsync();
        var hidden = await omar.AddAsync(new { Title = "سر", Visibility = "private" });
        await omar.ChangeAsync(hidden, new { Priority = "urgent" });
        Assert.Equal(untouched, await TraceAsync());
        await WorkAsync(server);
        Assert.Equal(untouched, await TraceAsync());

        // A chain that is too long is written down at once, without the runner. Not for her.
        await RuleAsync(omar, "status", null, Action("priority", new { Priority = "low" }), Action("priority", new { Priority = "urgent" }));
        await server.RunSqlAsync($"""INSERT INTO "TaskRuleRuns" ("RuleId", "TaskId", "Key", "Chain", "InsertDate", "NextDate") SELECT "RuleId", {hidden}, 'test', ARRAY[901, 902, 903, 904, 905], now(), now() FROM "TaskRules" WHERE "Trigger" = 'status'""");
        await WorkAsync(server);
        Assert.Equal("done", Assert.Single(await RunsAsync(omar, "status")).Text("State"));
        Assert.Equal(untouched, await TraceAsync());
        Assert.Equal(0, await server.Database.ReadAsync<int>("""SELECT count(*)::int FROM "TaskRuleRuns" n JOIN "TaskRules" r USING ("RuleId") WHERE r."Trigger" = 'priority'"""));

        // A run from the time when she saw the task goes with her sight of it, whatever its state is.
        var shared = await omar.AddAsync(new { Title = "مشتركة", Visibility = "company" });
        await omar.ChangeAsync(shared, new { Priority = "urgent" });
        Assert.Equal("waiting", Assert.Single(await RunsAsync(mona, "priority")).Text("State"));
        await WorkAsync(server);
        Assert.NotEqual(untouched, await TraceAsync());
        await omar.ChangeAsync(shared, new { Visibility = "private" });
        Assert.Equal(untouched, await TraceAsync());

        async Task<string> TraceAsync()
        {
            var rule = Assert.Single(await RulesAsync(mona));
            return $"{(await RunsAsync(mona, "priority")).Count} {rule.Number("Runs")} {rule.Text("LastRunDate")} {rule.Text("LastRunState")}";
        }
    }

    [Fact]
    public async Task What_is_refused_leaves_nothing_behind_and_many_refusals_stop_the_rule()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        var rule = await RuleAsync(mona, "created", null, Action("priority", new { Priority = "high" }), Action("assign", new { Roles = Manager }));
        var task = 0;
        for (var i = 0; i < TaskRuleRunner.MostFailures; i++)
            task = await mona.AddAsync(new { Title = "بلا مشروع" });
        await WorkAsync(server);
        Assert.Equal("none", (await mona.ReadAsync(task)).GetProperty("Entity").Text("Priority"));
        Assert.Equal(TaskRuleRunner.MostFailures, (await RunsAsync(mona, "created")).Count(one => one.Text("ErrorCode") == "NobodyFound"));
        var stored = (await RulesAsync(mona)).Single(one => one.Number("RuleId") == rule);
        Assert.Equal(("False", "failures", "failed"), (stored.Text("IsOn"), stored.Text("StopReason"), stored.Text("LastRunState")));
        // Turned on again it begins anew, and what happened meanwhile is not made up for.
        await mona.AddAsync(new { Title = "أثناء التوقف" });
        await mona.OkAsync("Rule/Switch", new { RuleId = rule, IsOn = true });
        Assert.Equal(0, await WorkAsync(server));
    }

    [Fact]
    public async Task Time_starts_a_rule_once_for_each_date()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        await mona.OkAsync("Notice/SaveSettings", new { Settings = new { TimeZone = "Asia/Riyadh", Morning = "08:00", RemindBefore = Array.Empty<int>() } });
        await RuleAsync(mona, "dueSoon", Condition("priority", "high"), Action("comment", new { Text = "قريب" }), days: 2);
        await RuleAsync(mona, "overdue", null, Action("comment", new { Text = "متأخر" }));
        var day = DateTime.UtcNow.Date.AddDays(20);
        var task = await mona.AddAsync(new { Title = "تقرير", DueDate = Iso(day), Priority = "high" });
        var past = await mona.AddAsync(new { Title = "قديم", DueDate = Iso(day.AddDays(-60)), Priority = "high" });
        // 08:00 in Riyadh is 05:00 UTC.
        Assert.Equal("", await SaidAsync(server, mona, task, day.AddDays(-2).AddHours(4.9)));
        Assert.Equal("قريب", await SaidAsync(server, mona, task, day.AddDays(-2).AddHours(5)));
        Assert.Equal("", await SaidAsync(server, mona, task, day.AddDays(-2).AddHours(6)));
        Assert.Equal("", await SaidAsync(server, mona, task, day.AddDays(1).AddHours(4.9)));
        Assert.Equal("متأخر", await SaidAsync(server, mona, task, day.AddDays(1).AddHours(5)));
        Assert.Equal("", await SaidAsync(server, mona, task, day.AddDays(3)));
        // Another date is another matter.
        await mona.ChangeAsync(task, new { DueDate = Iso(day.AddDays(5)) });
        Assert.Equal("قريب متأخر", await SaidAsync(server, mona, task, day.AddDays(6).AddHours(5)));
        Assert.Equal("", await SaidAsync(server, mona, past, day.AddDays(6).AddHours(5)));

        static string Iso(DateTime time) => time.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
    }

    [Fact]
    public async Task A_trial_says_what_would_happen_and_changes_nothing()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "تجربة", Visibility = "private" });
        const string all = """SELECT (SELECT count(*) FROM "Tasks") || ' ' || (SELECT count(*) FROM "TaskEvents") || ' ' || (SELECT count(*) FROM "Notices") || ' ' || (SELECT count(*) FROM "TaskComments") || ' ' || (SELECT count(*) FROM "TaskRules")""";
        var before = await server.Database.ReadAsync<string>(all);
        var tried = await mona.OkAsync("Rule/Try", new
        {
            TaskId = task,
            Rule = Wish("created", Condition("priority", "high"), Action("comment", new { Text = "x" }), Action("subtask", new { Text = "y" }), Action("notice", new { Text = "z", Roles = Owner }), Action("assign", new { Roles = Assignee }), Action("priority", new { Priority = "low" })),
        });
        Assert.Equal("False", tried.Text("Holds"));
        Assert.Equal(["True", "True", "True", "False"], tried.List("Steps").Select(one => one.Text("IsFine")));
        Assert.Equal("NobodyFound", tried.List("Steps")[3].Text("ErrorCode"));
        Assert.Equal(before, await server.Database.ReadAsync<string>(all));
        using var nosy = await server.PersonAsync(Writer);
        Assert.Equal("EntityNotFound", await nosy.RefusedAsync("Rule/Try", new { TaskId = task, Rule = Wish("created", null, Action("priority", new { Priority = "low" })) }));

        // Every ready rule can be stored as it is.
        foreach (var ready in (await mona.OkAsync("Rule/Templates", new { })).List("Templates"))
            await mona.OkAsync("Rule/Save", new { RequestId = Guid.NewGuid(), Rule = ready });
        Assert.Equal(6, (await RulesAsync(mona)).Count);
        Assert.All(await RulesAsync(mona), one => Assert.Equal("False", one.Text("IsOn")));
    }

    [Fact]
    public async Task What_is_not_complete_is_refused_with_its_place()
    {
        await using var server = await StartAsync();
        using var mona = await server.PersonAsync(Writer);
        var fine = Action("priority", new { Priority = "low" });
        foreach (var (code, wish) in new (string, object)[]
        {
            ("NameNeeded", new { Trigger = "created", Actions = new[] { fine } }), ("TriggerNeeded", Wish("sometimes", null, fine)), ("TriggerNeeded", Wish("dueSoon", null, fine)), ("ActionsNeeded", Wish("created", null)),
            ("WrongCondition", Wish("created", Condition("password", "x"), fine)), ("WrongCondition", Wish("created", Condition("project", "1; DROP"), fine)), ("WrongAction", Wish("created", null, Action("script", new { Text = "x" }))),
            ("WrongAction", Wish("created", null, Action("priority", new { Priority = "huge" }))), ("WrongAction", Wish("created", null, Action("assign", new { }))), ("WrongAction", Wish("created", null, Action("comment", new { Text = " " }))),
        })
            Assert.Equal(code, await mona.RefusedAsync("Rule/Save", new { RequestId = Guid.NewGuid(), Rule = wish }));
        Assert.Empty(await RulesAsync(mona));
        // Every condition is SQL that the database takes, also turned round and without a value.
        var task = await mona.AddAsync(new { Title = "شروط", Priority = "high", Tags = Tag });
        foreach (var (field, value, holds) in new[]
        {
            ("priority", "high", true), ("state", "done", false), ("kind", "task", true), ("owner", $"{mona.UserId}", true), ("assignee", "5", false), ("assignee", null, true), ("team", null, true), ("category", null, true), ("project", null, true),
            ("project", "7", false), ("tag", "عاجل", true), ("tag", null, false),
        })
            foreach (var not in new[] { false, true })
            {
                var tried = await mona.OkAsync("Rule/Try", new { TaskId = task, Rule = Wish("created", new { Field = field, Values = value is null ? [] : new[] { value }, Not = not }, fine) });
                Assert.True((holds != not) == tried.GetProperty("Holds").GetBoolean(), $"{field} {value} {not}");
            }
    }

    private static async Task<AdminServer> StartAsync()
    {
        var server = new AdminServer();
        await server.InitializeAsync();
        return server;
    }

    private static object Condition(string field, object value) => new { Field = field, Values = new[] { $"{value}" } };

    private static Dictionary<string, object?> Action(string kind, object values)
    {
        var action = JsonSerializer.Deserialize<Dictionary<string, object?>>(JsonSerializer.Serialize(values))!;
        action["Kind"] = kind;
        return action;
    }

    private static object Wish(string trigger, object? condition, params Dictionary<string, object?>[] actions) =>
        new { Name = $"قاعدة {trigger}", Trigger = trigger, Conditions = condition is null ? [] : new[] { condition }, Actions = actions, IsOn = true };

    private static async Task<int> RuleAsync(Colleague person, string trigger, object? condition, Dictionary<string, object?> first, params Dictionary<string, object?>[] more)
    {
        var saved = await person.OkAsync("Rule/Save", new { RequestId = Guid.NewGuid(), Rule = Wish(trigger, condition, [first, .. more]) });
        return saved.Number("RuleId");
    }

    private static async Task RuleAsync(Colleague person, string trigger, object? condition, Dictionary<string, object?> action, int days) =>
        await person.OkAsync("Rule/Save", new { RequestId = Guid.NewGuid(), Rule = new { Name = "قاعدة", Trigger = trigger, Days = days, Conditions = condition is null ? [] : new[] { condition }, Actions = new[] { action }, IsOn = true } });

    private static async Task<List<JsonElement>> RulesAsync(Colleague person) => (await person.OkAsync("Rule/List", new { })).List("Rules");

    private static async Task<List<JsonElement>> RunsAsync(Colleague person, string trigger) =>
        (await person.OkAsync("Rule/Runs", new { RuleId = (await RulesAsync(person)).First(one => one.Text("Trigger") == trigger).Number("RuleId") })).List("Runs");

    private static Task<string> KindsAsync(AdminServer server, Colleague person) => server.Database.ReadAsync<string>($"""SELECT COALESCE(string_agg("Kind", ' ' ORDER BY "NoticeId"), '') || ' ' FROM "Notices" WHERE "UserId" = {person.UserId}""")!;

    /// <summary>What the rules write about a task when they work now, or at a given moment.</summary>
    private static async Task<string> SaidAsync(AdminServer server, Colleague person, int task, DateTime? moment = null)
    {
        await WorkAsync(server, moment);
        var said = string.Join(' ', (await person.CommentsAsync(task)).Select(one => one.Text("Html")!.Replace("<p>", "", StringComparison.Ordinal).Replace("</p>", "", StringComparison.Ordinal)).Order(StringComparer.Ordinal));
        await server.RunSqlAsync($"""DELETE FROM "TaskComments" WHERE "TaskId" = {task}""");
        return said;
    }

    private static async Task<int> WorkAsync(AdminServer server, DateTime? moment = null)
    {
        var runner = moment is { } time ? ActivatorUtilities.CreateInstance<TaskRuleRunner>(server.Services, new StoppedClock(time)) : server.Services.GetRequiredService<TaskRuleRunner>();
        return await new TaskRuleJob(runner, server.Services.GetRequiredService<ISqlConnections>()).RunAsync(TestContext.Current.CancellationToken);
    }

    private sealed class StoppedClock(DateTime now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(DateTime.SpecifyKind(now, DateTimeKind.Utc));
    }
}
