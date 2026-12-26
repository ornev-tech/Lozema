using System.Data;
using System.Reflection;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class QuickProject
{
    public int ProjectId { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Visibility { get; set; } = "";
}

public sealed class QuickFormResponse : ServiceResponse
{
    /// <summary>The names of <see cref="QuickTexts"/>, in the language of the reader.</summary>
    public required IReadOnlyDictionary<string, string> Words { get; init; }
    public required IReadOnlyDictionary<string, string> Priorities { get; init; }
    public required IReadOnlyDictionary<string, string> Visibilities { get; init; }
    /// <summary>The projects in which the person may add a task.</summary>
    public required IReadOnlyList<QuickProject> Projects { get; init; }
    /// <summary>Empty for whoever may not give a task to somebody else.</summary>
    public required IReadOnlyList<PersonChoice> People { get; init; }
    public required int Me { get; init; }
}

/// <summary>All that the form for a new task needs, in one answer, because it opens over pages that know nothing of tasks.</summary>
[Route("Services/Tasks/Quick/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.Create)]
public sealed class QuickEndpoint(TaskActors actors, ITextLocalizer texts) : ServiceEndpoint
{
    private const int MostProjects = 1000;

    [HttpPost]
    public QuickFormResponse Form(IDbConnection connection, ServiceRequest request, [FromServices] Notices.NoticeStore people)
    {
        ArgumentNullException.ThrowIfNull(people);
        var actor = actors.Current;
        return new()
        {
            Me = actor.UserId,
            Words = typeof(QuickTexts).GetFields(BindingFlags.Public | BindingFlags.Static).ToDictionary(field => field.Name, field => ((LocalText)field.GetValue(null)!).ToString(texts)),
            Priorities = EnumNames.Of(typeof(TaskPriority), texts),
            Visibilities = EnumNames.Of(typeof(TaskVisibility), texts),
            Projects = connection.Query<QuickProject>($"""
                SELECT p."ProjectId", p."Code", p."Name", p."Visibility" FROM "Projects" p WHERE p."ArchivedDate" IS NULL AND {TaskAccess.WorksIn(actor, "p")} ORDER BY p."Name", p."ProjectId" LIMIT {MostProjects}
                """).ToList(),
            People = actor.Has(TaskPermissions.Assign) ? TaskDesk.Choices(connection, people) : [],
        };
    }
}
