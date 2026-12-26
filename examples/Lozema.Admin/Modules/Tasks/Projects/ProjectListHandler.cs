using Lozema.Admin.Host.Services;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Tasks;

/// <summary>What a list of projects can be asked for besides the values of its fields.</summary>
public sealed class ProjectFilter
{
    /// <summary>Only projects that the reader owns, manages or belongs to, also by a team.</summary>
    public bool Mine { get; set; }
    /// <summary>Projects that this team works on.</summary>
    public int? TeamId { get; set; }
    /// <summary>Every one of these tags.</summary>
    public List<string>? Tags { get; set; }
}

public sealed class ProjectListRequest : ListRequest
{
    /// <summary>Null leaves the archive out, true shows only it.</summary>
    public bool? Archived { get; set; }
    public ProjectFilter? Filter { get; set; }
}

public interface IProjectListHandler : IListHandlerAsync<ProjectRow>
{
    TaskActor? Actor { get; set; }
    bool? Archived { get; set; }
    ProjectFilter Filter { get; set; }
}

/// <summary>Only the projects that the actor may see, with counts of the tasks in them that the actor may see.</summary>
public sealed class ProjectListHandler(IRequestContext context, TaskActors actors, TimeProvider clock) : SearchListHandler<ProjectRow>(context), IProjectListHandler
{
    private static readonly ProjectRow.RowFields F = ProjectRow.Fields;

    public TaskActor? Actor { get; set; }
    public bool? Archived { get; set; }
    public ProjectFilter Filter { get; set; } = new();

    private TaskActor For => Actor ??= actors.Current;

    protected override bool HasSearchText => true;

    protected override string? MapFieldExpression(IField field, SqlQuery query) =>
        ReferenceEquals(field, F.Tasks) ? OfTasks("count(*)::int", "") : ReferenceEquals(field, F.TasksDone) ? OfTasks("count(*)::int", $"""AND x."State" = '{TaskState.Done}'""")
        : ReferenceEquals(field, F.TasksMinutes) ? OfTasks("""sum(x."EstimatedMinutes")::int""", "")
        : ReferenceEquals(field, F.TasksOverdue) && Request.TimeZone is { Length: > 0 } zone ? OfTasks("count(*)::int", $"AND {TaskDue.Condition(TaskDue.Overdue, ReaderZone.Of(zone), clock.GetUtcNow(), "x")}")
        : base.MapFieldExpression(field, query);

    private string OfTasks(string what, string more) => $"""
        (SELECT {what} FROM "Tasks" x WHERE x."ProjectId" = T0."ProjectId" AND x."ArchivedDate" IS NULL AND x."State" <> '{TaskState.Cancelled}' {more} AND {TaskAccess.SeesTask(For, "x")})
        """;

    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        query.Where(TaskAccess.SeesProject(For, "T0")).Where($"""T0."ArchivedDate" IS {(Archived == true ? "NOT NULL" : "NULL")}""");
        if (Filter.Mine)
            query.Where($"""
                (T0."OwnerId" = {For.UserId} OR T0."ManagerId" = {For.UserId} OR T0."ProjectId" IN (SELECT m."ProjectId" FROM "ProjectMembers" m WHERE m."UserId" = {For.UserId})
                    OR T0."ProjectId" IN (SELECT l."ProjectId" FROM "ProjectTeams" l JOIN "TeamMembers" m USING ("TeamId") WHERE m."UserId" = {For.UserId}))
                """);
        if (Filter.TeamId is int team)
            query.Where($"""T0."ProjectId" IN (SELECT l."ProjectId" FROM "ProjectTeams" l WHERE l."TeamId" = {team})""");
        if (Filter.Tags is not { Count: > 0 } tags)
            return;
        if (tags.Count > TaskDesk.MostTags)
            throw new ValidationError("InvalidFilter", nameof(ProjectFilter.Tags), "Tags has too many values.");
        foreach (var tag in tags)
            query.Where($"""
                T0."ProjectId" IN (SELECT l."ProjectId" FROM "ProjectTagLinks" l JOIN "TaskTags" g USING ("TagId") WHERE {ArabicSearch.TextFunction}(g."Name") = {ArabicSearch.TextFunction}({query.AddParam(tag).Name}))
                """);
    }
}
