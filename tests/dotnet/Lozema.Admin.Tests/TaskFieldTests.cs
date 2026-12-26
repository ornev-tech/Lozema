using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;
using static Lozema.Admin.Tests.ProjectPerson;

namespace Lozema.Admin.Tests;

/// <summary>TM-18.3: own fields and categories.</summary>
public sealed class TaskFieldTests(AdminServer server)
{
    private static readonly string[] keeper = [.. Employee, TaskPermissions.Settings, TaskPermissions.Export];
    private static readonly string[] wrongOrder = ["Own:1); DROP TABLE x"];
    private static readonly object[] sizes = [new { ArabicName = "صغير", EnglishName = "Small" }, new { ArabicName = "كبير" }];

    private static async Task<JsonElement> AddAsync(ProjectPerson person, string kind, int? projectId = null, string? name = null, object[]? choices = null)
    {
        var answer = await person.OkAsync("Field/Save", new { Entity = new { Kind = kind, ArabicName = name ?? Unique("حقل"), ProjectId = projectId, Choices = choices ?? [] } });
        return answer.List("Fields").Single(one => one.Number("FieldId") == answer.Number("SavedId"));
    }

    private static Dictionary<string, object?> Values(params (int Field, object? Value)[] values) => values.ToDictionary(one => $"{one.Field}", one => one.Value);

    private async Task<string?> SetAsync(ProjectPerson person, int task, params (int Field, object? Value)[] values)
    {
        var request = new { TaskId = task, Version = await server.Database.ReadAsync<int>($"""SELECT "Version" FROM "Tasks" WHERE "TaskId" = {task}"""), Values = Values(values) };
        using var answer = await person.SendAsync("Field/SetValues", request);
        return answer.IsSuccessStatusCode ? null : JsonDocument.Parse(await answer.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).RootElement.GetProperty("Error").Text("Code");
    }

    [Fact]
    public async Task Each_kind_keeps_its_values_and_refuses_those_of_another()
    {
        using var mona = await NewAsync(server, keeper);
        using var blind = await NewAsync(server);
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        var ids = new Dictionary<string, int>();
        var choice = 0;
        foreach (var kind in new[] { "text", "number", "date", "choice", "person", "yesno" })
        {
            var field = await AddAsync(mona, kind, project, choices: kind == "choice" ? sizes : null);
            ids[kind] = field.Number("FieldId");
            choice = kind == "choice" ? field.List("Choices")[1].Number("ChoiceId") : choice;
        }
        var task = await mona.AddTaskAsync(new { Title = "بقيم", ProjectId = project });
        Assert.Null(await SetAsync(mona, task, (ids["text"], " عقد "), (ids["number"], 12.5), (ids["date"], "2027-01-31"), (ids["choice"], choice), (ids["person"], mona.UserId), (ids["yesno"], false)));
        var stored = (await mona.OkAsync("Field/OfTask", new { TaskId = task })).GetProperty("Values");
        Assert.Equal(("عقد", "12.5", "2027-01-31", choice, mona.UserId, false), (stored.Text($"{ids["text"]}"), stored.Text($"{ids["number"]}"), stored.Text($"{ids["date"]}"), stored.Number($"{ids["choice"]}"), stored.Number($"{ids["person"]}"), stored.GetProperty($"{ids["yesno"]}").GetBoolean()));

        using var nobody = await PersonWithoutTasksAsync();
        foreach (var (kind, wrong) in new (string, object)[]
        {
            ("text", 5), ("text", new string('ب', 1001)), ("number", "12"), ("number", 1e20), ("date", "31/01/2027"), ("date", "2027-02-30"), ("choice", 999999), ("choice", "كبير"),
            ("person", 999999), ("person", nobody.UserId), ("yesno", 1), ("yesno", "true"),
        })
            Assert.Equal((kind, "WrongKind"), (kind, await SetAsync(mona, task, (ids[kind], wrong))));
        Assert.Equal("NoSuchField", await SetAsync(mona, task, (999999, "x")));

        // Null and an empty text empty a field. What is not named stays.
        Assert.Null(await SetAsync(mona, task, (ids["text"], " "), (ids["number"], null)));
        Assert.Equal(4, (await mona.OkAsync("Field/OfTask", new { TaskId = task })).GetProperty("Values").EnumerateObject().Count());
        Assert.Equal("ConcurrencyConflict", await mona.RefusedAsync("Field/SetValues", new { TaskId = task, Version = 1, Values = Values((ids["yesno"], true)) }));
        Assert.Equal("Required", await mona.RefusedAsync("Field/SetValues", new { TaskId = task, Values = Values((ids["yesno"], true)) }));

        Task<ProjectPerson> PersonWithoutTasksAsync() => NewAsync(server, Sales.ProductPermissions.View);
    }

    [Fact]
    public async Task Values_follow_the_rights_of_the_task_and_stand_in_its_history_without_what_they_hold()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        var field = (await AddAsync(mona, "text")).Number("FieldId");
        var (secret, word) = (await mona.AddTaskAsync(new { Title = "خاصة", Visibility = "private" }), Unique("قيمة"));
        var open = await mona.AddTaskAsync(new { Title = "معلنة", Visibility = "company" });
        Assert.Null(await SetAsync(mona, secret, (field, word)));
        Assert.Null(await SetAsync(mona, open, (field, word)));
        Assert.Equal("EntityNotFound", await SetAsync(omar, secret, (field, "x")));
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Field/OfTask", new { TaskId = secret }));
        Assert.Equal("AccessDenied", await SetAsync(omar, open, (field, "x")));
        var history = (await omar.OkAsync("Task/History", new { TaskId = open })).GetRawText();
        Assert.Contains($"Own:{field}", history, StringComparison.Ordinal);
        Assert.DoesNotContain(word, history, StringComparison.Ordinal);
        // The log has the value of the open task, and only the name of the field for the private one.
        Assert.Equal(1L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "AuditEntries" WHERE "Changes"::text LIKE '%{word}%'"""));
        Assert.Equal($"T-{secret}", await server.Database.ReadAsync<string>($"""SELECT "RecordName" FROM "AuditEntries" WHERE "RecordType" = 'Tasks.Task' AND "RecordId" = '{secret}' ORDER BY "AuditEntryId" DESC LIMIT 1"""));
        await mona.OkAsync("Task/Archive", new { TaskIds = new[] { open } });
        Assert.Equal("AccessDenied", await SetAsync(mona, open, (field, "x")));
        // The same value again changes nothing, so there is no new version.
        var version = (await mona.TaskAsync(secret)).Number("Version");
        Assert.Null(await SetAsync(mona, secret, (field, word)));
        Assert.Equal(version, (await mona.TaskAsync(secret)).Number("Version"));
    }

    [Fact]
    public async Task A_field_of_a_project_is_unknown_to_whoever_does_not_see_the_project()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, keeper);
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        var name = Unique("حقل سري");
        var field = (await AddAsync(mona, "number", project, name)).Number("FieldId");
        // Omar sees the task, because everybody does, and not its project.
        var tag = Unique("وسم");
        var (task, other) = (await mona.AddTaskAsync(new { Title = "أ", ProjectId = project, Visibility = "company", Tags = new[] { tag } }), await mona.AddTaskAsync(new { Title = "ب", ProjectId = project, Visibility = "company", Tags = new[] { tag } }));
        Assert.Null(await SetAsync(mona, task, (field, 7)));
        Assert.Null(await SetAsync(mona, other, (field, 3)));

        var list = new { Filter = new { Tags = new[] { tag } } };
        Assert.Equal(7, (await mona.OkAsync("Task/List", list)).GetProperty("OwnValues").GetProperty($"{task}").Number($"{field}"));
        var his = await omar.OkAsync("Task/List", list);
        Assert.Equal((2, 0), (his.Rows().Count, his.GetProperty("OwnValues").EnumerateObject().Count()));
        Assert.DoesNotContain(name, (await omar.OkAsync("Field/List", new { WithInactive = true })).GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain((await omar.OkAsync("Field/OfTask", new { TaskId = task })).List("Fields"), one => one.Number("FieldId") == field);

        // A filter, an order or a value for it answers exactly as for a field that does not exist.
        foreach (var id in new[] { field, 999999 })
        {
            Assert.Equal("InvalidFilter", await omar.RefusedAsync("Task/List", new { Filter = new { Fields = new[] { new { FieldId = id, Operator = "filled" } } } }));
            Assert.Equal("InvalidFilter", await omar.RefusedAsync("Task/List", new { Sort = new[] { $"Own:{id}" } }));
            Assert.Equal("EntityNotFound", await omar.RefusedAsync("Field/Delete", new { FieldId = id }));
            Assert.Equal("NoSuchField", await SetAsync(mona, await mona.AddTaskAsync(new { Title = "خارج المشروع" }), (id, 1)));
        }
        Assert.Equal("EntityNotFound", await omar.RefusedAsync("Field/Save", new { Entity = new { Kind = "text", ArabicName = "x", ProjectId = project } }));

        // Outside of the project the task does not have it. The value is there again when it comes back.
        await mona.ChangeTaskAsync(task, new { ProjectId = (int?)null });
        Assert.False((await mona.OkAsync("Task/List", list)).GetProperty("OwnValues").TryGetProperty($"{task}", out _));
        Assert.Equal([other], await FoundAsync(mona, tag, new { FieldId = field, Operator = "filled" }));
        Assert.Equal([task], await FoundAsync(mona, tag, new { FieldId = field, Operator = "empty" }));
        await mona.ChangeTaskAsync(task, new { ProjectId = project });
        Assert.Equal([task], await FoundAsync(mona, tag, new { FieldId = field, Operator = "from", Value = 5 }));
    }

    private static async Task<List<int>> FoundAsync(ProjectPerson person, string tag, params object[] fields) =>
        [.. (await person.OkAsync("Task/List", new { Filter = new { Tags = new[] { tag }, Fields = fields } })).Rows().Select(one => one.Number("TaskId")).Order()];

    [Fact]
    public async Task Lists_are_filtered_ordered_and_exported_by_own_fields()
    {
        using var mona = await NewAsync(server, keeper);
        var tag = Unique("وسم");
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        var ids = new List<int>();
        foreach (var title in new[] { "واحدة", "اثنتان", "ثلاث" })
            ids.Add(await mona.AddTaskAsync(new { Title = title, Tags = new[] { tag }, ProjectId = project }));
        var (text, number, date, yes) = ((await AddAsync(mona, "text", project)).Number("FieldId"), (await AddAsync(mona, "number", project)).Number("FieldId"), (await AddAsync(mona, "date", project)).Number("FieldId"), (await AddAsync(mona, "yesno", project)).Number("FieldId"));
        var choice = await AddAsync(mona, "choice", project, choices: sizes);
        var (size, small, large) = (choice.Number("FieldId"), choice.List("Choices")[0].Number("ChoiceId"), choice.List("Choices")[1].Number("ChoiceId"));
        Assert.Null(await SetAsync(mona, ids[0], (text, "أحمد 100%"), (number, 100), (date, "2027-01-02"), (size, large), (yes, true)));
        Assert.Null(await SetAsync(mona, ids[1], (text, "=1+1"), (number, 9.5), (date, "2026-12-31"), (size, small)));

        foreach (var (expected, filter) in new (int[], object)[]
        {
            ([ids[0]], new { FieldId = text, Operator = "contains", Value = "احمد" }), ([], new { FieldId = text, Operator = "contains", Value = "1_0" }), ([ids[0]], new { FieldId = text, Operator = "contains", Value = "0%" }),
            ([ids[0]], new { FieldId = number, Operator = "from", Value = 10 }), ([ids[1]], new { FieldId = number, Operator = "to", Value = 9.5 }), ([ids[1]], new { FieldId = number, Operator = "is", Value = 9.5 }),
            ([ids[1]], new { FieldId = date, Operator = "to", Value = "2026-12-31" }), ([ids[0], ids[1]], new { FieldId = size, Operator = "is", Value = new[] { small, large } }), ([ids[0]], new { FieldId = size, Operator = "is", Value = large }),
            ([ids[0]], new { FieldId = yes, Operator = "is", Value = true }), ([ids[1], ids[2]], new { FieldId = yes, Operator = "empty" }), ([ids[0], ids[1]], new { FieldId = text, Operator = "filled" }),
        })
            Assert.Equal(expected, await FoundAsync(mona, tag, filter));
        Assert.Equal([ids[1]], await FoundAsync(mona, tag, new { FieldId = size, Operator = "filled" }, new { FieldId = number, Operator = "to", Value = 50 }));
        foreach (var wrong in new object[]
        {
            new { FieldId = number, Operator = "contains", Value = 1 }, new { FieldId = number, Operator = "is", Value = "1) OR (1=1" }, new { FieldId = number, Operator = "is" }, new { FieldId = size, Operator = "is", Value = Array.Empty<int>() },
            new { FieldId = size, Operator = "is", Value = 999999 }, new { FieldId = text, Operator = "is; DROP", Value = "x" }, new { FieldId = text },
        })
            Assert.Equal("InvalidFilter", await mona.RefusedAsync("Task/List", new { Filter = new { Fields = new[] { wrong } } }));

        // A number by its size, a choice by its place in the list.
        Assert.Equal([ids[1], ids[0]], await OrderAsync($"Own:{number}"));
        Assert.Equal([ids[1], ids[0]], await OrderAsync($"Own:{size}"));
        Assert.Equal([ids[0], ids[1]], await OrderAsync($"Own:{date} DESC"));
        Assert.Equal("InvalidFilter", await mona.RefusedAsync("Task/List", new { Sort = wrongOrder }));

        using var file = await mona.SendAsync("Task/Export", new { Format = "csv", TimeZone = "Asia/Riyadh", EqualityFilter = new { ProjectId = project }, Filter = new { Tags = new[] { tag }, Fields = new[] { new { FieldId = text, Operator = "filled" } } }, Sort = new[] { $"Own:{number}" } });
        var lines = (await file.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
        Assert.True(lines.Length == 3, string.Join("|", lines));
        // A text that a spreadsheet would run is harmless here as well.
        Assert.EndsWith("'=1+1,9.5,2026-12-31,,صغير", lines[1], StringComparison.Ordinal);
        Assert.EndsWith("أحمد 100%,100,2027-01-02,نعم,كبير", lines[2], StringComparison.Ordinal);

        async Task<int[]> OrderAsync(string by) => [.. (await mona.OkAsync("Task/List", new { Sort = new[] { by }, Filter = new { Tags = new[] { tag }, Fields = new[] { new { FieldId = number, Operator = "filled" } } } })).Rows().Select(one => one.Number("TaskId"))];
    }

    [Fact]
    public async Task Fields_are_kept_by_the_right_people_and_never_lose_a_value()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Field/Save", new { Entity = new { Kind = "text", ArabicName = "x" } }));
        var project = await mona.AddProjectAsync(new { Visibility = "private", Members = new[] { new { omar.UserId, Role = "member" } } });
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Field/Save", new { Entity = new { Kind = "text", ArabicName = "x", ProjectId = project } }));
        var field = await AddAsync(mona, "choice", project, "مقاس", sizes);
        var id = field.Number("FieldId");
        var (small, large) = (field.List("Choices")[0].Number("ChoiceId"), field.List("Choices")[1].Number("ChoiceId"));
        var task = await omar.AddTaskAsync(new { Title = "أ", ProjectId = project });
        Assert.Null(await SetAsync(omar, task, (id, small)));

        Assert.Equal("NameTaken", await mona.RefusedAsync("Field/Save", new { Entity = new { Kind = "text", ArabicName = "مقاس", ProjectId = project } }));
        Assert.Equal("KindStays", await SaveAsync(new { Kind = "text", ArabicName = "مقاس" }));
        Assert.Equal("ChoicesNeeded", await SaveAsync(new { ArabicName = "مقاس" }));
        Assert.Equal("ChoiceInUse", await SaveAsync(new { ArabicName = "مقاس", Choices = new[] { new { ChoiceId = large, ArabicName = "كبير" } } }));
        Assert.Equal("WrongValue", await SaveAsync(new { ArabicName = "مقاس", Choices = new[] { new { ChoiceId = 999999, ArabicName = "كبير" } } }));
        Assert.Equal("FieldInUse", await mona.RefusedAsync("Field/Delete", new { FieldId = id }));
        // Both swap their names, and the field is switched off. Then nothing shows it, and the value waits.
        await mona.OkAsync("Field/Save", new { FieldId = id, Version = 1, Entity = new { ArabicName = "مقاس", IsActive = false, Choices = new[] { new { ChoiceId = large, ArabicName = "صغير" }, new { ChoiceId = small, ArabicName = "كبير" } } } });
        Assert.DoesNotContain((await omar.OkAsync("Field/OfTask", new { TaskId = task })).List("Fields"), one => one.Number("FieldId") == id);
        Assert.Equal("NoSuchField", await SetAsync(omar, task, (id, large)));
        Assert.Equal("ConcurrencyConflict", await SaveAsync(new { ArabicName = "مقاس", Choices = sizes }));
        Assert.Equal(1L, await server.Database.ReadAsync<long>($"""SELECT count(*) FROM "TaskFieldValues" WHERE "FieldId" = {id}"""));

        var second = (await AddAsync(mona, "text", project)).Number("FieldId");
        Assert.Equal("WrongOrder", await mona.RefusedAsync("Field/Sort", new { ProjectId = project, FieldIds = new[] { second } }));
        var sorted = (await mona.OkAsync("Field/Sort", new { ProjectId = project, FieldIds = new[] { second, id } })).List("Fields").Where(one => one.Text("ProjectId") == $"{project}");
        Assert.Equal([second, id], sorted.Select(one => one.Number("FieldId")));
        await mona.OkAsync("Field/Delete", new { FieldId = second });

        Task<string?> SaveAsync(object entity) => mona.RefusedAsync("Field/Save", new { FieldId = id, Version = 1, Entity = entity });
    }

    [Fact]
    public async Task A_copy_of_a_project_has_its_fields_and_values()
    {
        using var mona = await NewAsync(server, keeper);
        var company = (await AddAsync(mona, "number")).Number("FieldId");
        var project = await mona.AddProjectAsync(new { Visibility = "private" });
        var field = await AddAsync(mona, "choice", project, "مقاس", sizes);
        var person = (await AddAsync(mona, "person", project, "مراقب")).Number("FieldId");
        var task = await mona.AddTaskAsync(new { Title = "أ", ProjectId = project });
        Assert.Null(await SetAsync(mona, task, (company, 5), (field.Number("FieldId"), field.List("Choices")[1].Number("ChoiceId")), (person, mona.UserId)));

        foreach (var withPeople in new[] { true, false })
        {
            var copy = (await mona.OkAsync("Project/Copy", new { RequestId = Guid.NewGuid(), ProjectId = project, WithTasks = true, WithPeople = withPeople, Entity = new { Code = NewCode(), Name = "نسخة" } })).Number("ProjectId");
            var own = await mona.OkAsync("Field/OfTask", new { TaskId = (await mona.TasksOfAsync(copy))["أ"].Number("TaskId") });
            var (made, watcher) = (own.List("Fields").Single(one => one.Text("ArabicName") == "مقاس"), own.List("Fields").Single(one => one.Text("ArabicName") == "مراقب"));
            Assert.NotEqual(field.Number("FieldId"), made.Number("FieldId"));
            Assert.Equal((5, made.List("Choices")[1].Number("ChoiceId")), (own.GetProperty("Values").Number($"{company}"), own.GetProperty("Values").Number($"{made.Number("FieldId")}")));
            Assert.Equal(withPeople, own.GetProperty("Values").TryGetProperty($"{watcher.Number("FieldId")}", out _));
        }

        // The template of one task has only what every task can have.
        var template = (await mona.OkAsync("Template/Take", new { RequestId = Guid.NewGuid(), TaskId = task, Name = "x", WithPeople = true })).Number("TemplateId");
        var used = (await mona.OkAsync("Template/Use", new { RequestId = Guid.NewGuid(), TemplateId = template })).Number("Id");
        Assert.Equal($"{company}", Assert.Single((await mona.OkAsync("Field/OfTask", new { TaskId = used })).GetProperty("Values").EnumerateObject()).Name);
    }

    [Fact]
    public async Task Categories_are_kept_with_the_right_and_hand_their_tasks_on()
    {
        using var mona = await NewAsync(server, keeper);
        using var omar = await NewAsync(server, Employee);
        var (first, second) = (await CategoryAsync(Unique("تصنيف")), await CategoryAsync(Unique("تصنيف")));
        Assert.Contains((await omar.OkAsync("Category/List", new { })).List("Categories"), one => one.Number("CategoryId") == first);
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Category/Save", new { ArabicName = "x" }));
        Assert.Equal("AccessDenied", await omar.RefusedAsync("Category/Delete", new { CategoryId = first }));
        var task = await omar.AddTaskAsync(new { Title = "أ", CategoryId = first });
        Assert.Equal("NameTaken", await mona.RefusedAsync("Category/Save", new { CategoryId = first, ArabicName = await server.Database.ReadAsync<string>($"""SELECT "ArabicName" FROM "TaskCategories" WHERE "CategoryId" = {second}""") }));
        Assert.Equal("WrongValue", await mona.RefusedAsync("Category/Delete", new { CategoryId = first, ReplaceId = first }));
        Assert.Equal("EntityNotFound", await mona.RefusedAsync("Category/Delete", new { CategoryId = first, ReplaceId = 999999 }));
        await mona.OkAsync("Category/Delete", new { CategoryId = first, ReplaceId = second });
        Assert.Equal(second, (await omar.TaskAsync(task)).Number("CategoryId"));
        await mona.OkAsync("Category/Delete", new { CategoryId = second });
        Assert.Null((await omar.TaskAsync(task)).Text("CategoryId"));

        async Task<int> CategoryAsync(string name) => (await mona.OkAsync("Category/Save", new { ArabicName = name })).List("Categories").Single(one => one.Text("ArabicName") == name).Number("CategoryId");
    }
}
