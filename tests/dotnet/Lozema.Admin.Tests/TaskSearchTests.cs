using System.Text.Json;
using Lozema.Admin.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>TM-06.3: conditions that somebody types, in both languages, and what they must not tell.</summary>
public sealed class TaskSearchTests(AdminServer server)
{
    private static int last;

    [Theory]
    [InlineData("status:open", "status=[open]")]
    [InlineData("  STATUS : Open  priority:HIGH ", "status=[open] priority=[high]")]
    [InlineData("الحالة:مفتوحة الأولوية:عالية", "status=[open] priority=[high]")]
    [InlineData("الاولويه:عاليه", "priority=[high]")]
    [InlineData("المسؤول:أنا", "assignee=[me]")]
    [InlineData("عقد status:open المورد", "عقد المورد|status=[open]")]
    [InlineData("priority:high,urgent", "priority=[high,urgent]")]
    [InlineData("project:\"حملة العيد\"", "project=[?حملة العيد]")]
    [InlineData("\"status:open\"", "status:open|")]
    [InlineData("blocked:true has:subtasks", "blocked=[true] has=[subtasks]")]
    [InlineData("due:2027-01-01..2027-01-31", "due=[?2027-01-01..2027-01-31]")]
    [InlineData("كلمات فقط", "كلمات فقط|")]
    [InlineData("", "|")]
    public void What_is_typed_is_understood(string typed, string expected)
    {
        var query = TaskQuery.Read(typed, server.Services.GetRequiredService<TaskWords>().Fields);
        Assert.Empty(query.Problems);
        var terms = string.Join(' ', query.Terms.Select(term => $"{term.Field.Id}=[{string.Join(',', term.Values.Select(value => value.Word ?? "?" + value.Typed))}]"));
        Assert.Equal(expected.Contains('|', StringComparison.Ordinal) ? expected : "|" + expected, $"{query.Text}|{terms}");
    }

    [Theory]
    [InlineData("colour:red", "colour")]
    [InlineData("اللون:أحمر", "اللون")]
    [InlineData("priority:highest", "highest")]
    [InlineData("status:", "الحالة")]
    [InlineData("due:32/13/2027", "32/13/2027")]
    [InlineData("due:2027-02-01..2027-01-01", "2027-02-01..2027-01-01")]
    [InlineData("project:لا_يوجد_أبدا", "لا_يوجد_أبدا")]
    [InlineData("assignee:لا_يوجد_أبدا", "لا_يوجد_أبدا")]
    public async Task What_is_not_understood_is_named_and_never_left_out(string typed, string part)
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var Filter = new { Query = typed };
        foreach (var (service, request) in new (string, object)[] { ("Task/List", new { Filter }), ("View/Groups", new { By = "status", Filter }), ("Board/Read", new { Filter }) })
        {
            var error = await mona.ErrorAsync(service, request);
            Assert.Equal("WrongSearch", Text(error, "Code"));
            Assert.Contains(part, Text(error, "Message"), StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task Every_condition_finds_what_it_says_in_both_languages_with_and_without_other_words()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        await server.WriteAsync($"""UPDATE "Users" SET "DisplayName" = 'عمر {omar.UserId}س' WHERE "UserId" = {omar.UserId}""");
        var word = Unique("بحث");
        var project = await mona.ProjectAsync(new { Name = $"تسويق {word}", Members = new[] { new { omar.UserId, Role = "member" } }, Milestones = new[] { new { Name = $"إطلاق {word}" } } });
        var milestone = await server.Database.ReadAsync<int>($"""SELECT "MilestoneId" FROM "ProjectMilestones" WHERE "ProjectId" = {project}""");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var late = await mona.AddAsync(new { Title = $"{word} متأخرة", ProjectId = project, Priority = "high", AssigneeId = mona.UserId, DueDate = Day(today.AddDays(-3)), Tags = new[] { word } });
        var now = await mona.AddAsync(new { Title = $"{word} اليوم", ProjectId = project, Priority = "urgent", AssigneeId = omar.UserId, DueDate = Day(today), MilestoneId = milestone });
        var stuck = await mona.AddAsync(new { Title = $"{word} عالقة", ProjectId = project, StatusId = await server.StatusAsync("blocked"), DueDate = Day(today.AddDays(20)) });
        var done = await mona.AddAsync(new { Title = $"{word} تمت", ProjectId = project, StatusId = await server.StatusAsync("done"), Kind = "issue" });
        var theirs = await omar.AddAsync(new { Title = $"{word} لعمر", ProjectId = project });
        var above = await mona.AddAsync(new { Title = $"{word} رئيسية", ProjectId = project });
        var below = await mona.AddAsync(new { Title = $"{word} فرعية", ProjectId = project, ParentId = above });
        var alone = await mona.AddAsync(new { Title = $"{word} وحدها" });

        foreach (var (arabic, english, expected) in new (string, string, int[])[]
        {
            ("الحالة:مفتوحة", "status:open", [late, now, stuck, theirs, above, below, alone]),
            ("الحالة:منتهية", "status:closed", [done]),
            ("الأولوية:عالية", "priority:high", [late]),
            ("الأولوية:عالية،عاجلة", "priority:high,urgent", [late, now]),
            ("المسؤول:أنا", "assignee:me", [late]),
            ("المسؤول:\"عمر " + omar.UserId + "س\"", "assignee:\"عمر " + omar.UserId + "س\"", [now]),
            ("الاستحقاق:اليوم", "due:today", [now]),
            ("الاستحقاق:متأخرة", "due:overdue", [late]),
            ($"الاستحقاق:{Day(today.AddDays(19))}..{Day(today.AddDays(21))}", $"due:{Day(today.AddDays(19))}..", [stuck]),
            ($"المشروع:\"تسويق {word}\"", $"project:\"تسويق {word}\"", [late, now, stuck, done, theirs, above, below]),
            ("المشروع:بلا", "project:none", [alone]),
            ($"المرحلة:\"إطلاق {word}\"", $"milestone:\"إطلاق {word}\"", [now]),
            ("المنشئ:أنا", "created:me", [late, now, stuck, done, above, below, alone]),
            ("عالقة:نعم", "blocked:true", [stuck]),
            ("عالقة:لا", "blocked:false", [late, now, done, theirs, above, below, alone]),
            ("لها:مهام فرعية", "has:subtasks", [above]),
            ($"الوسم:{word}", $"tag:{word}", [late]),
            ("النوع:مشكلة", "type:issue", [done]),
        })
            foreach (var typed in new[] { arabic, english })
            {
                Assert.True(Same(expected, await FindAsync(mona, $"{word} {typed}")), typed);
                // Without the word other tasks may be found too, but none of these is missing.
                Assert.True(expected.All((await FindAsync(mona, typed)).Contains), $"{typed} alone");
            }

        Assert.True(Same([late], await FindAsync(mona, $"priority:high {word} status:open assignee:me")));
        Assert.True(Same([late], await FindAsync(mona, $"T-{late}")));
        // The plain box of the framework stays what it was: words, and no conditions.
        Assert.Equal(0, (await mona.OkAsync("Task/List", new { ContainsText = $"{word} status:open" })).GetProperty("TotalCount").GetInt32());
    }

    [Fact]
    public async Task A_hidden_project_person_or_tag_answers_like_one_that_does_not_exist()
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        using var omar = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        var word = Unique("سري");
        var project = await mona.ProjectAsync(new { Name = word, Visibility = "private", Milestones = new[] { new { Name = word } } });
        await mona.AddAsync(new { Title = word, ProjectId = project, Tags = new[] { word } });
        var shared = await mona.AddAsync(new { Title = "عامة", ProjectId = project, AssigneeId = omar.UserId, Visibility = "people" });

        foreach (var field in Of("project", "milestone"))
        {
            var hidden = await omar.ErrorAsync("Task/List", new { Filter = new { Query = $"{field}:{word}" } });
            var missing = await omar.ErrorAsync("Task/List", new { Filter = new { Query = $"{field}:{word}ص" } });
            Assert.Equal(Text(missing, "Message")!.Replace(word + "ص", word, StringComparison.Ordinal), Text(hidden, "Message"));
        }
        Assert.Empty(await FindAsync(omar, $"tag:{word}"));
        Assert.Empty(await FindAsync(omar, $"tag:{word}ص"));
        // The shared task belongs to a project that Omar may not know, so for Omar it has none.
        Assert.Contains(shared, await FindAsync(omar, "project:none"));
        Assert.DoesNotContain(shared, await FindAsync(mona, "project:none"));
    }

    [Theory]
    [InlineData("tag:\"x'; DROP TABLE \\\"Tasks\\\"; --\"")]
    [InlineData("tag:\"%\"")]
    [InlineData("'\"; SELECT 1 --")]
    [InlineData("tag:@p1")]
    public async Task Typed_text_never_becomes_a_part_of_the_query(string typed)
    {
        using var mona = await TaskPerson.WithAsync(server, TaskPerson.Employee);
        await mona.AddAsync(new { Title = "عادية", Tags = Of("عادي") });
        Assert.Empty(await FindAsync(mona, typed));
        Assert.True(await server.Database.ReadAsync<long>("""SELECT count(*) FROM "Tasks" """) > 0);
    }

    private static async Task<int[]> FindAsync(TaskPerson person, string typed) =>
        [.. (await person.OkAsync("Task/List", new { Filter = new { Query = typed }, TimeZone = "UTC" })).GetProperty("Entities").EnumerateArray().Select(task => task.GetProperty("TaskId").GetInt32())];

    private static string[] Of(params string[] words) => words;
    private static bool Same(int[] expected, int[] found) => expected.Order().SequenceEqual(found.Order());
    private static string Day(DateOnly day) => day.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
    private static string Unique(string word) => $"{word}{Interlocked.Increment(ref last)}x{Guid.NewGuid():N}"[..(word.Length + 10)];
    private static string? Text(JsonElement from, string name) => from.TryGetProperty(name, out var value) && value.ValueKind != JsonValueKind.Null ? value.ToString() : null;
}
