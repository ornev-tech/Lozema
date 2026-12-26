using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class TaskChoicesRequest : ServiceRequest
{
    /// <summary>The project that is chosen in the form, which may not be stored yet.</summary>
    public int? ProjectId { get; set; }
}

public sealed class TaskChoice
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Code { get; set; }
}

public sealed class TaskChoicesResponse : ServiceResponse
{
    /// <summary>In which the person may work.</summary>
    public required IReadOnlyList<TaskChoice> Projects { get; init; }
    /// <summary>Of the project. Empty when the person may not see it.</summary>
    public required IReadOnlyList<TaskChoice> Sections { get; init; }
    public required IReadOnlyList<TaskChoice> Milestones { get; init; }
    /// <summary>That the person may give a task to.</summary>
    public required IReadOnlyList<TaskChoice> Teams { get; init; }
    public required IReadOnlyList<TaskChoice> Categories { get; init; }
    /// <summary>Empty for whoever may not give a task to somebody else.</summary>
    public required IReadOnlyList<PersonChoice> People { get; init; }
}

/// <summary>What the fields of a task offer. It is the same that <see cref="TaskDesk"/> accepts.</summary>
[Route("Services/Tasks/Choices/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class ChoicesEndpoint(TaskActors actors) : ServiceEndpoint
{
    private const int Most = 1000;

    [HttpPost]
    public TaskChoicesResponse List(IDbConnection connection, TaskChoicesRequest request, [FromServices] Notices.NoticeStore people)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(people);
        var actor = actors.Current;
        var name = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? "COALESCE(x.\"EnglishName\", x.\"ArabicName\")" : "x.\"ArabicName\"";
        var ofProject = $"""x."ProjectId" = @ProjectId AND EXISTS (SELECT 1 FROM "Projects" p WHERE p."ProjectId" = x."ProjectId" AND {TaskAccess.SeesProject(actor, "p")})""";
        return new()
        {
            Projects = Read($"""SELECT p."ProjectId" AS "Id", p."Name", p."Code" FROM "Projects" p WHERE p."ArchivedDate" IS NULL AND {TaskAccess.WorksIn(actor, "p")} ORDER BY p."Name", p."ProjectId" """),
            Sections = Read($"""SELECT x."SectionId" AS "Id", x."Name" FROM "ProjectSections" x WHERE {ofProject} ORDER BY x."Position", x."SectionId" """),
            Milestones = Read($"""SELECT x."MilestoneId" AS "Id", x."Name" FROM "ProjectMilestones" x WHERE {ofProject} ORDER BY x."DueDate", x."MilestoneId" """),
            Teams = Read($"""
                SELECT x."TeamId" AS "Id", {name} AS "Name" FROM "Teams" x WHERE x."CompanyId" = @CompanyId AND x."IsActive" = 1
                    AND (@any OR EXISTS (SELECT 1 FROM "TeamMembers" m WHERE m."TeamId" = x."TeamId" AND m."UserId" = @UserId)) ORDER BY 2, 1
                """),
            Categories = Read($"""SELECT x."CategoryId" AS "Id", {name} AS "Name" FROM "TaskCategories" x WHERE x."CompanyId" = @CompanyId ORDER BY 2, 1"""),
            People = actor.Has(TaskPermissions.Assign) ? TaskDesk.Choices(connection, people) : [],
        };

        List<TaskChoice> Read(string query) =>
            [.. connection.Query<TaskChoice>($"{query} LIMIT {Most}", new { request.ProjectId, actor.CompanyId, actor.UserId, any = actor.HasAll || actor.Has(TaskPermissions.Assign) })];
    }
}
