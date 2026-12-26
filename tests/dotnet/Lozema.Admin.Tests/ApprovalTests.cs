using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-14: approvals, tried with tasks, and who decides during an absence.</summary>
public sealed class ApprovalTests(AdminServer server)
{
    private static readonly string[] Boss = [.. Employee, TaskApprovalPermissions.Approve];

    [Fact]
    public async Task A_task_is_finished_only_with_an_approval_that_still_holds()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Boss);
        using var admin = await server.AdministratorAsync();
        var done = await NeedingAsync(admin);
        var task = await mona.AddAsync(new { Title = "عرض سعر", ProjectId = done.Project, Visibility = "people" });
        Assert.Equal("ApprovalNeeded", await FinishAsync(mona, task, done.Status));
        // No other way around it either.
        var many = await mona.OkAsync("Task/UpdateMany", new { TaskIds = new[] { task }, Entity = new { StatusId = done.Status } });
        Assert.Equal("ApprovalNeeded", many.List("Failed")[0].Text("ErrorCode"));
        Assert.Equal("ApprovalNeeded", await mona.RefusedAsync("Task/Move", new { Move = new { TaskId = task, StatusId = done.Status, Version = 1 } }));
        Assert.Equal("ApprovalNeeded", await mona.RefusedAsync("Task/Create", new { RequestId = Guid.NewGuid(), Entity = new { Title = "x", ProjectId = done.Project, StatusId = done.Status } }));

        var asked = await AskAsync(mona, task, [omar.UserId], note: "راجع السعر");
        Assert.Equal(("waiting", "راجع السعر"), (asked.Text("State"), asked.Text("Note")));
        // Omar could not see the task and is let in as a reviewer, and hears of it once.
        Assert.Equal("ApprovalAsked", await KindsAsync(omar));
        Assert.Equal("ApprovalNeeded", await FinishAsync(mona, task, done.Status));
        Assert.Equal("AlreadyAsked", await RefusedAsync(mona, task, [omar.UserId]));

        // Rejected, asked again, approved, finished.
        Assert.Equal("CommentNeeded", await DecideRefusedAsync(omar, asked, 1, "rejected"));
        await DecideAsync(omar, asked, 1, "changes", "الضريبة ناقصة");
        Assert.Contains("ApprovalChanges", await KindsAsync(mona), StringComparison.Ordinal);
        Assert.Equal("ApprovalNeeded", await FinishAsync(mona, task, done.Status));
        Assert.Equal("AlreadyDecided", await DecideRefusedAsync(omar, asked, 1, "approved"));
        await DecideAsync(omar, await AskAsync(mona, task, [omar.UserId]), 1, "approved");
        Assert.Null(await FinishAsync(mona, task, done.Status));

        // Opened again, it needs a new yes.
        await mona.ChangeAsync(task, new { StatusId = done.Open });
        Assert.Equal("ApprovalNeeded", await FinishAsync(mona, task, done.Status));
        var all = await ListAsync(mona, task);
        Assert.Equal(["approved", "changes"], all.Select(one => one.Text("State")));
        Assert.NotNull(all[0].Text("SpentDate"));
        Assert.Equal((omar.Name, "الضريبة ناقصة"), (all[1].List("Steps")[0].Text("ActorName"), all[1].List("Steps")[0].Text("Comment")));
        var history = (await mona.OkAsync("Task/History", new { TaskId = task })).List("Events").Select(one => one.Text("Kind")).ToList();
        Assert.Equal((2, 2), (history.Count(kind => kind == "approvalAsked"), history.Count(kind => kind == "approvalDecided")));
    }

    [Fact]
    public async Task Several_people_decide_in_order_or_at_once()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Boss);
        using var sara = await server.PersonAsync(Boss);
        var task = await mona.AddAsync(new { Title = "x", Visibility = "company" });
        var asked = await AskAsync(mona, task, [omar.UserId, sara.UserId], inOrder: true);
        Assert.Equal((1, 0), (await WaitingAsync(omar, task), await WaitingAsync(sara, task)));
        Assert.Equal(("ApprovalAsked", ""), (await KindsAsync(omar), await KindsAsync(sara)));
        Assert.Equal("NotYourTurn", await DecideRefusedAsync(sara, asked, 2, "approved"));
        Assert.Equal("AccessDenied", await DecideRefusedAsync(sara, asked, 1, "approved"));
        await DecideAsync(omar, asked, 1, "approved");
        Assert.Equal((0, 1), (await WaitingAsync(omar, task), await WaitingAsync(sara, task)));
        Assert.Equal("ApprovalAsked", await KindsAsync(sara));
        await DecideAsync(sara, asked, 2, "approved");
        Assert.Equal("approved", (await ListAsync(mona, task))[0].Text("State"));

        // At once: one no is enough, and the others need not answer any more.
        asked = await AskAsync(mona, task, [omar.UserId, sara.UserId]);
        Assert.Equal((1, 1), (await WaitingAsync(omar, task), await WaitingAsync(sara, task)));
        await DecideAsync(sara, asked, 2, "rejected", "لا");
        Assert.Equal((0, "rejected"), (await WaitingAsync(omar, task), (await ListAsync(mona, task))[0].Text("State")));
        Assert.Equal("AlreadyEnded", await DecideRefusedAsync(omar, asked, 1, "approved"));

        // Two answers at the same moment: one counts.
        asked = await AskAsync(mona, task, [omar.UserId]);
        var both = await Task.WhenAll(Enumerable.Range(0, 2).Select(async _ =>
        {
            using var answer = await AdminServer.CallAsync(omar.Browser, "/Services/Approvals/Approval/Decide", JsonSerializer.Serialize(new { ApprovalId = asked.Number("ApprovalId"), Position = 1, Decision = "approved" }));
            return answer.IsSuccessStatusCode;
        }));
        Assert.Single(both, one => one);
        // Withdrawn, and by nobody who has no part in it.
        asked = await AskAsync(mona, task, [omar.UserId]);
        Assert.Equal("AccessDenied", await sara.RefusedAsync("Approvals/Approval/Withdraw", new { ApprovalId = asked.Number("ApprovalId") }));
        await mona.OkAsync("Approvals/Approval/Withdraw", new { ApprovalId = asked.Number("ApprovalId") });
        Assert.Equal(0, await WaitingAsync(omar, task));
        // What needs no answer any more is no longer waiting.
        await AskAsync(mona, task, [omar.UserId]);
        await mona.OkAsync("Task/Archive", new { TaskIds = new[] { task } });
        Assert.Equal((0, "withdrawn"), (await WaitingAsync(omar, task), (await ListAsync(mona, task))[0].Text("State")));
        await mona.OkAsync("Task/Delete", new { TaskIds = new[] { task } });
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Approvals" WHERE "SubjectId" = {task}"""));
    }

    [Fact]
    public async Task Only_people_with_the_right_who_did_not_do_the_work_decide()
    {
        using var mona = await server.PersonAsync(Boss);
        using var omar = await server.PersonAsync(Boss);
        using var plain = await server.PersonAsync(Employee);
        using var stranger = await server.PersonAsync(Boss);
        var task = await mona.AddAsync(new { Title = "x", AssigneeId = omar.UserId });
        Assert.Equal("CannotApprove", await RefusedAsync(mona, task, [plain.UserId]));
        Assert.Equal("CannotApprove", await RefusedAsync(mona, task, [999_999]));
        Assert.Equal("OwnWork", await RefusedAsync(mona, task, [mona.UserId]));
        Assert.Equal("OwnWork", await RefusedAsync(mona, task, [omar.UserId]));
        Assert.Equal("PeopleNeeded", await RefusedAsync(mona, task, []));
        Assert.Equal("PeopleNeeded", await RefusedAsync(mona, task, [stranger.UserId, stranger.UserId]));
        Assert.Equal("EntityNotFound", await RefusedAsync(stranger, task, [omar.UserId]));
        Assert.Equal("EntityNotFound", await stranger.RefusedAsync("Approvals/Approval/List", new { Subject = "task", SubjectId = task }));
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Approvals/Approval/List", new { Subject = "salary", SubjectId = task }));
        var people = (await mona.OkAsync("Approvals/Approval/People", new { Subject = "task", SubjectId = task })).List("People").Select(one => one.Number("UserId")).ToList();
        Assert.Contains(stranger.UserId, people);
        Assert.DoesNotContain(omar.UserId, people);
        Assert.DoesNotContain(plain.UserId, people);

        // The work changes hands after the question: whoever got it cannot say yes to it.
        var asked = await AskAsync(mona, task, [stranger.UserId]);
        await mona.ChangeAsync(task, new { AssigneeId = stranger.UserId });
        Assert.Equal("OwnWork", await DecideRefusedAsync(stranger, asked, 1, "approved"));
        await mona.ChangeAsync(task, new { AssigneeId = omar.UserId });
        // A right that is taken away ends at once.
        await server.RunSqlAsync($"""DELETE FROM "UserPermissions" WHERE "UserId" = {stranger.UserId} AND "PermissionKey" = 'Tasks:Approve' """);
        server.ForgetRights();
        Assert.Equal("AccessDenied", await DecideRefusedAsync(stranger, asked, 1, "approved"));
        Assert.Equal(0, await WaitingAsync(stranger, task));

        // A private task is opened to nobody by asking.
        var secret = await mona.AddAsync(new { Title = "سر" });
        Assert.NotNull(await RefusedAsync(mona, secret, [omar.UserId]));
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "Approvals" WHERE "SubjectId" = {secret}"""));
    }

    [Fact]
    public async Task A_stand_in_decides_during_the_absence_and_gets_nothing_else()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Boss);
        using var sara = await server.PersonAsync(Boss);
        using var plain = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "x", Visibility = "company" });
        var asked = await AskAsync(mona, task, [omar.UserId]);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        Assert.Equal("AccessDenied", await DecideRefusedAsync(sara, asked, 1, "approved"));
        foreach (var (code, wish) in new (string, object)[]
        {
            ("WrongDays", new { StandInUserId = omar.UserId, FromDate = today, ToDate = today, TimeZone = "UTC" }), ("WrongDays", new { StandInUserId = sara.UserId, FromDate = today, ToDate = today.AddDays(-1), TimeZone = "UTC" }),
            ("WrongDays", new { StandInUserId = sara.UserId, FromDate = today, ToDate = today.AddYears(2), TimeZone = "UTC" }), ("InvalidTimeZone", new { StandInUserId = sara.UserId, FromDate = today, ToDate = today }),
        })
            Assert.Equal(code, await omar.RefusedAsync("Approvals/Approval/AddStandIn", wish));
        // Not yet.
        await omar.OkAsync("Approvals/Approval/AddStandIn", new { StandInUserId = sara.UserId, FromDate = today.AddDays(5), ToDate = today.AddDays(9), TimeZone = "UTC" });
        Assert.Equal((0, "AccessDenied"), (await WaitingAsync(sara, task), await DecideRefusedAsync(sara, asked, 1, "approved")));
        Assert.Equal("Overlap", await omar.RefusedAsync("Approvals/Approval/AddStandIn", new { StandInUserId = plain.UserId, FromDate = today.AddDays(9), ToDate = today.AddDays(10), TimeZone = "UTC" }));
        var now = (await omar.OkAsync("Approvals/Approval/AddStandIn", new { StandInUserId = sara.UserId, FromDate = today, ToDate = today, TimeZone = "UTC" })).List("StandIns");
        Assert.Equal(["True", "False"], now.Select(one => one.Text("IsNow")));

        // A private thing of Omar stays closed, and somebody without the right cannot stand in.
        var secret = await omar.AddAsync(new { Title = "سر" });
        Assert.Equal("EntityNotFound", await sara.RefusedAsync("Task/Retrieve", new { TaskId = secret }));
        Assert.Equal(1, await WaitingAsync(sara, task));
        await DecideAsync(sara, asked, 1, "approved");
        var step = (await ListAsync(mona, task))[0].List("Steps")[0];
        Assert.Equal((omar.Name, sara.Name), (step.Text("Name"), step.Text("ActorName")));

        // Over: the days have passed.
        await server.RunSqlAsync($"""UPDATE "ApprovalStandIns" SET "FromDate" = '2020-01-01', "ToDate" = '2020-01-02' WHERE "UserId" = {omar.UserId}""");
        asked = await AskAsync(mona, task, [omar.UserId]);
        Assert.Equal((0, "AccessDenied"), (await WaitingAsync(sara, task), await DecideRefusedAsync(sara, asked, 1, "approved")));
        Assert.Contains("ApprovalStandIn", await server.Database.ReadAsync<string>($"""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = 'Administration.User' AND "RecordId" = '{omar.UserId}'"""), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_decision_is_handed_over_by_its_owner_alone()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Boss);
        using var sara = await server.PersonAsync(Boss);
        using var plain = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "x", Visibility = "company" });
        var asked = await AskAsync(mona, task, [omar.UserId]);
        object To(int user) => new { ApprovalId = asked.Number("ApprovalId"), Position = 1, UserId = user };
        Assert.Equal("AccessDenied", await sara.RefusedAsync("Approvals/Approval/Pass", To(sara.UserId)));
        Assert.Equal("CannotApprove", await omar.RefusedAsync("Approvals/Approval/Pass", To(plain.UserId)));
        await omar.OkAsync("Approvals/Approval/Pass", To(sara.UserId));
        Assert.Equal((0, 1, "ApprovalAsked"), (await WaitingAsync(omar, task), await WaitingAsync(sara, task), await KindsAsync(sara)));
        Assert.Equal("AccessDenied", await DecideRefusedAsync(omar, asked, 1, "approved"));
        await DecideAsync(sara, asked, 1, "approved");
        Assert.Equal(omar.Name, (await ListAsync(mona, task))[0].List("Steps")[0].Text("PassedName"));
    }

    [Fact]
    public async Task A_company_can_allow_people_to_approve_their_own_work()
    {
        await using var own = new AdminServer();
        await own.InitializeAsync();
        using var admin = await own.AdministratorAsync();
        using var mona = await own.PersonAsync(Boss);
        var task = await mona.AddAsync(new { Title = "x" });
        Assert.Equal("OwnWork", await RefusedAsync(mona, task, [mona.UserId]));
        Assert.Equal("AccessDenied", await mona.RefusedAsync("Approvals/Approval/SetPolicy", new { SeparateDuties = false }));
        await admin.OkAsync("Approvals/Approval/SetPolicy", new { SeparateDuties = false });
        await DecideAsync(mona, await AskAsync(mona, task, [mona.UserId]), 1, "approved");
        Assert.Contains("SeparateDuties", await own.Database.ReadAsync<string>("""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = 'Settings.Company'"""), StringComparison.Ordinal);
    }

    /// <summary>A project whose workflow asks for an approval before "done".</summary>
    private async Task<(int Project, int Status, int Open)> NeedingAsync(Colleague admin)
    {
        await server.RunSqlAsync("""
            WITH w AS (INSERT INTO "TaskWorkflows" ("CompanyId", "ArabicName", "IsDefault", "InsertDate", "InsertUserId") SELECT min("CompanyId"), 'بموافقة', false, now(), 1 FROM "Companies" RETURNING "WorkflowId")
            INSERT INTO "TaskStatuses" ("WorkflowId", "ArabicName", "Category", "Tone", "Position", "IsDefault", "NeedsApproval")
            SELECT "WorkflowId", 'للتنفيذ', 'todo', 'neutral', 1, true, false FROM w UNION ALL SELECT "WorkflowId", 'مكتملة', 'done', 'success', 2, false, true FROM w
            """);
        var workflow = await server.Database.ReadAsync<int>("""SELECT max("WorkflowId") FROM "TaskWorkflows" """);
        var project = await admin.ProjectAsync(new { WorkflowId = workflow, Visibility = "company" });
        await server.RunSqlAsync($"""INSERT INTO "ProjectMembers" ("ProjectId", "UserId", "Role") SELECT {project}, "UserId", 'member' FROM "Users" WHERE "Username" LIKE 'test-together-%'""");
        return (project, await IdAsync("done"), await IdAsync("todo"));

        Task<int> IdAsync(string category) => server.Database.ReadAsync<int>($"""SELECT "StatusId" FROM "TaskStatuses" WHERE "WorkflowId" = {workflow} AND "Category" = '{category}'""");
    }

    private async Task<string?> FinishAsync(Colleague person, int task, int status)
    {
        var version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {task}""");
        using var answer = await AdminServer.CallAsync(person.Browser, "/Services/Tasks/Task/Update", JsonSerializer.Serialize(new { TaskId = task, Version = version, Entity = new { StatusId = status } }));
        var text = await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return answer.IsSuccessStatusCode ? null : JsonDocument.Parse(text).RootElement.GetProperty("Error").Text("Code");
    }

    private static object Question(int task, int[] people, bool inOrder, string? note) => new { RequestId = Guid.NewGuid(), Subject = "task", SubjectId = task, UserIds = people, InOrder = inOrder, Note = note };

    private static async Task<JsonElement> AskAsync(Colleague person, int task, int[] people, bool inOrder = false, string? note = null) =>
        (await person.OkAsync("Approvals/Approval/Ask", Question(task, people, inOrder, note))).List("Approvals")[0];

    private static Task<string?> RefusedAsync(Colleague person, int task, int[] people) => person.RefusedAsync("Approvals/Approval/Ask", Question(task, people, false, null));

    private static Task<JsonElement> DecideAsync(Colleague person, JsonElement approval, int position, string decision, string? comment = null) =>
        person.OkAsync("Approvals/Approval/Decide", new { ApprovalId = approval.Number("ApprovalId"), Position = position, Decision = decision, Comment = comment });

    private static Task<string?> DecideRefusedAsync(Colleague person, JsonElement approval, int position, string decision) =>
        person.RefusedAsync("Approvals/Approval/Decide", new { ApprovalId = approval.Number("ApprovalId"), Position = position, Decision = decision });

    private static async Task<List<JsonElement>> ListAsync(Colleague person, int task) => (await person.OkAsync("Approvals/Approval/List", new { Subject = "task", SubjectId = task })).List("Approvals");

    private static async Task<int> WaitingAsync(Colleague person, int task) => (await person.OkAsync("Approvals/Approval/Waiting", new { })).List("Decisions").Count(one => one.Number("SubjectId") == task);

    private Task<string> KindsAsync(Colleague person) => server.Database.ReadAsync<string>($"""SELECT COALESCE(string_agg("Kind", ' ' ORDER BY "NoticeId"), '') FROM "Notices" WHERE "UserId" = {person.UserId}""")!;
}
