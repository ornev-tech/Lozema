using System.Text.Json;
using Lozema.Admin.Notices;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Data;
using Xunit;
using static Lozema.Admin.Tests.Together;

namespace Lozema.Admin.Tests;

/// <summary>TM-09.1 and TM-09.3: what people say about a task, who reads it, and what is new for them.</summary>
public sealed class TaskCommentTests(AdminServer server)
{
    [Fact]
    public async Task A_comment_is_written_answered_changed_and_removed()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "عقد", AssigneeId = omar.UserId });
        var first = await mona.SayAsync(task, "<p onclick=\"x()\">راجع <strong>البند</strong></p><script>x()</script>", new { Mentions = new[] { omar.UserId } });
        Assert.Equal("<p>راجع <strong>البند</strong></p>", first.Text("Html"));
        var id = first.Number("CommentId");
        var answer = await omar.SayAsync(task, "<p>تم</p>", new { ParentId = id });
        // An answer to an answer stands under the same comment.
        var second = await mona.SayAsync(task, "<p>شكرًا</p>", new { ParentId = answer.Number("CommentId") });
        Assert.Equal((id, id), (answer.Number("ParentId"), second.Number("ParentId")));

        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Edit", new { CommentId = id, Version = 1, Html = "<p>x</p>" }));
        Assert.Equal("ConcurrencyConflict", await mona.RefusedAsync("Comment/Edit", new { CommentId = id, Version = 9, Html = "<p>x</p>" }));
        var changed = (await mona.OkAsync("Comment/Edit", new { CommentId = id, Version = 1, Html = "<p>راجع البند الثالث</p>" })).GetProperty("Comment");
        Assert.Equal(2, changed.Number("Version"));
        Assert.NotNull(changed.Text("EditedDate"));
        Assert.Empty(changed.List("Mentions"));
        Assert.Contains("البند</strong>", Assert.Single((await omar.OkAsync("Comment/Versions", new { CommentId = id })).List("Versions")).Text("Html"), StringComparison.Ordinal);

        var agreed = (await omar.OkAsync("Comment/React", new { CommentId = id, Reaction = "agree", On = true })).GetProperty("Comment").List("Reactions");
        Assert.Equal(("agree", "True"), (Assert.Single(agreed).Text("Reaction"), agreed[0].Text("IsMine")));
        Assert.Equal("WrongValue", await omar.RefusedAsync("Comment/React", new { CommentId = id, Reaction = "hate", On = true }));

        // Removing takes the words and everything around them, and the answers keep their place.
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Remove", new { CommentId = id }));
        await mona.OkAsync("Comment/Remove", new { CommentId = id });
        var left = await omar.CommentsAsync(task);
        Assert.Equal(3, left.Count);
        Assert.Null(left[0].Text("Html"));
        Assert.NotNull(left[0].Text("RemovedDate"));
        Assert.Empty((await omar.OkAsync("Comment/Versions", new { CommentId = id })).List("Versions"));
        Assert.Equal(0L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "TaskCommentReactions" WHERE "CommentId" = {id}"""));
        Assert.Equal("IsRemoved", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", ParentId = id } }));
        // Without answers nothing is left to see.
        foreach (var one in new[] { (omar, answer), (mona, second) })
            await one.Item1.OkAsync("Comment/Remove", new { CommentId = one.Item2.Number("CommentId") });
        Assert.Empty(await omar.CommentsAsync(task));

        var log = await server.Database.ReadAsync<string>($"""SELECT string_agg("Changes"::text, ' ') FROM "AuditEntries" WHERE "RecordType" = '{TaskRow.Fields.RowIdentifier}' AND "RecordId" = '{task}'""");
        Assert.Contains("CommentRemoved", log, StringComparison.Ordinal);
        Assert.DoesNotContain("البند", log, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("", "TextNeeded")]
    [InlineData("<p> </p><script>x</script>", "TextNeeded")]
    public async Task An_empty_comment_is_refused(string html, string code)
    {
        using var mona = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "x" });
        Assert.Equal(code, await mona.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = html } }));
        Assert.Equal(code, await mona.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = $"<p>{new string('x', TaskComments.LongestText + 1)}</p>" } }));
    }

    [Fact]
    public async Task Comments_are_as_closed_as_their_task()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var reader = await server.PersonAsync(TaskPermissions.View);
        using var admin = await server.AdministratorAsync();
        var task = await mona.AddAsync(new { Title = "خاصة" });
        var comment = (await mona.SayAsync(task, "<p>سر</p>")).Number("CommentId");
        foreach (var person in new[] { omar, admin, reader })
        {
            Assert.Equal("EntityNotFound", await person.RefusedAsync("Comment/List", new { TaskId = task }));
            Assert.Equal("EntityNotFound", await person.RefusedAsync("Comment/People", new { TaskId = task }));
            foreach (var (service, request) in new (string, object)[]
            {
                ("Versions", new { CommentId = comment }), ("MarkRead", new { CommentId = comment }), ("Remove", new { CommentId = comment }), ("Pin", new { CommentId = comment, Pin = true }),
                ("React", new { CommentId = comment, Reaction = "agree", On = true }), ("Edit", new { CommentId = comment, Version = 1, Html = "<p>x</p>" }),
            })
                Assert.Equal((service, "EntityNotFound"), (service, await person.RefusedAsync($"Comment/{service}", request)));
        }
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>" } }));

        // Whoever only looks may read and not write, and nobody writes into the archive.
        var open = await mona.AddAsync(new { Title = "معلنة", Visibility = "company" });
        var words = (await mona.SayAsync(open, "<p>للجميع</p>")).Number("CommentId");
        Assert.Single(await reader.CommentsAsync(open));
        Assert.Equal("AccessDenied", await reader.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = open, Comment = new { Html = "<p>x</p>" } }));
        Assert.Equal("AccessDenied", await reader.RefusedAsync("Comment/React", new { CommentId = words, Reaction = "agree", On = true }));
        // Seeing a task is enough to speak, and not enough to pin or to remove.
        await omar.SayAsync(open, "<p>سؤال</p>");
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Pin", new { CommentId = words, Pin = true }));
        await mona.OkAsync("Task/Archive", new { TaskIds = new[] { open } });
        Assert.Equal("IsArchived", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = open, Comment = new { Html = "<p>x</p>" } }));
        Assert.Equal("IsArchived", await mona.RefusedAsync("Comment/Edit", new { CommentId = words, Version = 1, Html = "<p>x</p>" }));
        Assert.Equal(2, (await omar.CommentsAsync(open)).Count);

        // A comment of one task cannot be answered in another.
        var other = await mona.AddAsync(new { Title = "أخرى" });
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = other, Comment = new { Html = "<p>x</p>", ParentId = comment } }));
    }

    [Fact]
    public async Task An_internal_note_is_not_even_counted_for_others()
    {
        using var mona = await server.PersonAsync([.. Employee, TaskCommentPermissions.Internal]);
        using var sara = await server.PersonAsync(TaskPermissions.View, TaskCommentPermissions.Internal);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "عميل", Visibility = "company" });
        await mona.SayAsync(task, "<p>معلن</p>");
        var note = (await mona.SayAsync(task, "<p>داخلي</p>", new { IsInternal = true })).Number("CommentId");
        var answer = await sara.SayAsync(task, "<p>رد</p>", new { ParentId = note });
        Assert.Equal("True", answer.Text("IsInternal"));

        var forOmar = await omar.OkAsync("Comment/List", new { TaskId = task });
        Assert.Single(forOmar.List("Comments"));
        Assert.Equal((1, 1), (forOmar.GetProperty("Counts").Number("Comments"), forOmar.GetProperty("Counts").Number("New")));
        Assert.Equal("False", forOmar.Text("MayWriteInternal"));
        Assert.Equal(3, (await sara.CommentsAsync(task)).Count);
        foreach (var service in new[] { "Versions", "MarkRead", "Remove" })
            Assert.Equal("EntityNotFound", await omar.RefusedAsync($"Comment/{service}", new { CommentId = note }));
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", ParentId = note } }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", IsInternal = true } }));
        Assert.Equal("CannotMention", await mona.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", IsInternal = true, Mentions = new[] { omar.UserId } } }));
        // The history of the task is read by everybody, so it says nothing about notes.
        var kinds = (await sara.OkAsync("Task/History", new { TaskId = task })).List("Events").Select(one => one.Text("Kind"));
        Assert.Equal(["commented", "created"], kinds);
    }

    [Fact]
    public async Task Only_people_who_see_the_task_can_be_mentioned()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var stranger = await server.PersonAsync(Employee);
        using var nobody = await server.PersonAsync();
        var task = await mona.AddAsync(new { Title = "بيننا", AssigneeId = omar.UserId });
        var people = (await mona.OkAsync("Comment/People", new { TaskId = task })).List("People").Select(one => one.Number("UserId")).ToList();
        Assert.Contains(mona.UserId, people);
        Assert.Contains(omar.UserId, people);
        Assert.DoesNotContain(stranger.UserId, people);
        Assert.DoesNotContain(nobody.UserId, people);
        foreach (var other in new[] { stranger.UserId, nobody.UserId, 999_999 })
            Assert.Equal("CannotMention", await mona.RefusedAsync("Comment/Add", new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>x</p>", Mentions = new[] { other } } }));
        // Somebody who has left since stays named in the old text, and the text can still be changed.
        var comment = await mona.SayAsync(task, "<p>عمر</p>", new { Mentions = new[] { omar.UserId } });
        await mona.ChangeAsync(task, new { AssigneeId = (int?)null });
        await mona.OkAsync("Comment/Edit", new { CommentId = comment.Number("CommentId"), Version = 1, Html = "<p>عمر كان هنا</p>", Mentions = new[] { omar.UserId } });
    }

    /// <summary>TaskAccess has the same rules in two forms: which tasks a person sees, and who sees a task.</summary>
    [Fact]
    public async Task Both_ways_to_ask_who_sees_a_task_agree()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        using var sara = await server.PersonAsync(Employee);
        using var chief = await server.PersonAsync(TaskPermissions.All);
        using var nobody = await server.PersonAsync();
        using var admin = await server.AdministratorAsync();
        var team = (await admin.OkAsync("Team/Save", new { Entity = new { ArabicName = Unique("فريق"), Members = new[] { new { sara.UserId }, new { mona.UserId } } } })).GetProperty("Entity").Number("TeamId");
        var tasks = new List<int>();
        foreach (var visibility in new[] { "personal", "private", "team", "company" })
        {
            var isPersonal = visibility == "personal";
            var project = await mona.ProjectAsync(new { Visibility = visibility, Members = isPersonal ? [] : new[] { new { omar.UserId, Role = "viewer" } }, Teams = isPersonal ? [] : new[] { new { TeamId = team, Role = "member" } } });
            tasks.Add(await mona.AddAsync(new { Title = "x", ProjectId = project }));
            tasks.Add(await mona.AddAsync(new { Title = "x", ProjectId = project, Visibility = "people", FollowerIds = new[] { omar.UserId } }));
        }
        tasks.Add(await mona.AddAsync(new { Title = "x", TeamId = team, FollowerIds = new[] { omar.UserId } }));
        tasks.Add(await mona.AddAsync(new { Title = "x", TeamId = team, ReviewerIds = new[] { omar.UserId } }));
        tasks.Add(await mona.AddAsync(new { Title = "x", Visibility = "company" }));
        tasks.Add(await mona.AddAsync(new { Title = "x", AssigneeId = omar.UserId, AssigneeIds = new[] { sara.UserId } }));
        tasks.Add(await mona.AddAsync(new { Title = "x", Visibility = "people" }));
        tasks.Add(await mona.AddAsync(new { Title = "x" }));

        using var connection = server.Services.GetRequiredService<ISqlConnections>().NewByKey("Default");
        var (store, actors) = (server.Services.GetRequiredService<NoticeStore>(), server.Services.GetRequiredService<TaskActors>());
        var people = new[] { mona, omar, sara, chief, nobody, admin };
        var answers = new HashSet<string>();
        foreach (var task in tasks)
        {
            var seeing = TaskAccess.WhoSees(connection, 1, task, store.PeopleWith(connection, TaskPermissions.View), store.PeopleWith(connection, TaskPermissions.All));
            var expected = people.Where(person => actors.Of(connection, person.UserId) is var actor && actor.Has(TaskPermissions.View) && TaskAccess.RightsTo(connection, actor, [task]).Count == 1).Select(person => person.UserId).ToList();
            Assert.Equal(expected.Order(), seeing.Intersect(people.Select(person => person.UserId)).Order());
            answers.Add(string.Join(',', expected));
        }
        Assert.True(answers.Count >= 5, $"The tasks are too much alike to prove anything: {string.Join(" | ", answers)} of {string.Join(',', people.Select(one => one.UserId))}");
    }

    [Fact]
    public async Task A_named_task_shows_its_title_only_to_those_who_see_it()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var secret = await mona.AddAsync(new { Title = "عنوان سري" });
        var task = await mona.AddAsync(new { Title = "مشتركة", AssigneeId = omar.UserId });
        await mona.SayAsync(task, $"<p>انظر T-{secret} وT-{task}، وليس XT-{secret} أو T-999999999</p>");
        Assert.Equal([secret, task], (await mona.OkAsync("Comment/List", new { TaskId = task })).List("Tasks").Select(one => one.Number("TaskId")));
        var forOmar = await omar.OkAsync("Comment/List", new { TaskId = task });
        Assert.Equal([task], forOmar.List("Tasks").Select(one => one.Number("TaskId")));
        Assert.DoesNotContain("سري", forOmar.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task What_is_new_is_counted_for_each_person_alone()
    {
        using var mona = await server.PersonAsync(Employee);
        using var omar = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "نقاش", AssigneeId = omar.UserId });
        var first = (await mona.SayAsync(task, "<p>1</p>")).Number("CommentId");
        var second = (await mona.SayAsync(task, "<p>2</p>")).Number("CommentId");
        Assert.Equal((2, 0), (await NewAsync(omar), await NewAsync(mona)));
        await omar.OkAsync("Comment/MarkRead", new { CommentId = second });
        // Looking at an old one again does not make the others new.
        await omar.OkAsync("Comment/MarkRead", new { CommentId = first });
        Assert.Equal(0, await NewAsync(omar));
        await omar.SayAsync(task, "<p>3</p>");
        Assert.Equal((0, 1), (await NewAsync(omar), await NewAsync(mona)));
        // No answer says how far somebody else has read.
        Assert.DoesNotContain("Read", string.Join(' ', (await mona.CommentsAsync(task)).Select(one => one.GetRawText())), StringComparison.Ordinal);

        async Task<int> NewAsync(Colleague person) => (await person.OkAsync("Comment/List", new { TaskId = task })).GetProperty("Counts").Number("New");
    }

    [Fact]
    public async Task Long_talks_come_in_pages_and_pinned_comments_first()
    {
        using var mona = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "طويلة" });
        await server.RunSqlAsync($"""
            INSERT INTO "TaskComments" ("TaskId", "UserId", "Html", "Text", "InsertDate") SELECT {task}, {mona.UserId}, '<p>' || n || '</p>', n::text, now() FROM generate_series(1, {TaskComments.OnePage + 5}) n
            """);
        var oldest = await server.Database.ReadAsync<int>($"""SELECT min("CommentId") FROM "TaskComments" WHERE "TaskId" = {task}""");
        for (var i = 0; i < TaskComments.MostPinned; i++)
            await mona.OkAsync("Comment/Pin", new { CommentId = oldest + i, Pin = true });
        Assert.Equal("OnlyFirst", await mona.RefusedAsync("Comment/Pin", new { CommentId = oldest + TaskComments.MostPinned, Pin = true }));
        var page = await mona.OkAsync("Comment/List", new { TaskId = task });
        Assert.Equal((TaskComments.OnePage, TaskComments.MostPinned, "True"), (page.List("Comments").Count, page.List("Pinned").Count, page.Text("HasOlder")));
        Assert.Equal(oldest + 5, page.List("Comments")[0].Number("CommentId"));
        page = await mona.OkAsync("Comment/List", new { TaskId = task, Before = oldest + 5 });
        Assert.Equal((5, 0, "False"), (page.List("Comments").Count, page.List("Pinned").Count, page.Text("HasOlder")));
    }

    [Fact]
    public async Task The_same_request_twice_writes_one_comment()
    {
        using var mona = await server.PersonAsync(Employee);
        var task = await mona.AddAsync(new { Title = "مرة" });
        var request = new { RequestId = Guid.NewGuid(), TaskId = task, Comment = new { Html = "<p>مرة</p>" } };
        var both = await Task.WhenAll(mona.OkAsync("Comment/Add", request), mona.OkAsync("Comment/Add", request));
        Assert.Equal(both[0].GetProperty("Comment").Number("CommentId"), both[1].GetProperty("Comment").Number("CommentId"));
        Assert.Single(await mona.CommentsAsync(task));
    }
}
