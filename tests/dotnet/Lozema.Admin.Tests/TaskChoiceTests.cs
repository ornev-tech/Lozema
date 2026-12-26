using System.Text.Json;
using Lozema.Admin.Tasks;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>TM-05: what the fields of an open task offer.</summary>
public sealed class TaskChoiceTests(AdminServer server)
{
    private static readonly string[] Employee = [TaskPermissions.Create, TaskPermissions.EditOwn, TaskPermissions.EditProject, TaskPermissions.Assign, TaskPermissions.Projects];

    [Fact]
    public async Task The_fields_offer_only_what_the_person_may_see_and_choose()
    {
        using var mona = await TaskPerson.OfAsync(server, Employee);
        using var omar = await TaskPerson.OfAsync(server, TaskPermissions.Create);
        var parts = new { Sections = new[] { new { Name = "سر القسم" } }, Milestones = new[] { new { Name = "سر المرحلة", DueDate = "2027-03-01" } } };
        var hidden = await mona.ProjectAsync(new { Visibility = "private", parts.Sections, parts.Milestones });
        var shared = await mona.ProjectAsync(new { Visibility = "private", parts.Sections, parts.Milestones, Members = new[] { new { omar.UserId, Role = "member" } } });
        var watched = await mona.ProjectAsync(new { Visibility = "private", Members = new[] { new { omar.UserId, Role = "viewer" } } });

        var ofHidden = await omar.OkAsync("Choices/List", new { ProjectId = hidden });
        var offered = Ids(ofHidden, "Projects");
        Assert.Contains(shared, offered);
        Assert.DoesNotContain(hidden, offered);
        Assert.DoesNotContain(watched, offered);
        Assert.Empty(Ids(ofHidden, "Sections"));
        Assert.Empty(Ids(ofHidden, "Milestones"));
        Assert.Empty(ofHidden.GetProperty("People").EnumerateArray());

        var ofShared = await omar.OkAsync("Choices/List", new { ProjectId = shared });
        var (section, milestone) = (Assert.Single(Ids(ofShared, "Sections")), Assert.Single(Ids(ofShared, "Milestones")));
        await omar.AddAsync(new { Title = "من الحقول", ProjectId = shared, SectionId = section, MilestoneId = milestone });

        Assert.NotEmpty((await mona.OkAsync("Choices/List", new { })).GetProperty("People").EnumerateArray());
        Assert.Empty(Ids(await mona.OkAsync("Choices/List", new { }), "Sections"));
    }

    private static int[] Ids(JsonElement answer, string list) => [.. answer.GetProperty(list).EnumerateArray().Select(one => one.GetProperty("Id").GetInt32())];
}
