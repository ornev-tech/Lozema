using System.Data;

namespace Lozema.Admin.Tasks;

/// <summary>What one person may do with one task.</summary>
public sealed class TaskRights
{
    public int TaskId { get; init; }
    public bool MayEdit { get; init; }
    public bool MayAssign { get; init; }
    /// <summary>Change who sees it.</summary>
    public bool MayShare { get; init; }
    public bool MayArchive { get; init; }
    public bool MayRestore { get; init; }
    public bool MayDelete { get; init; }
}

/// <summary>What a person may do in a project. Every higher one holds the lower ones.</summary>
public enum ProjectLevel
{
    /// <summary>Nothing, or only looking because everybody may.</summary>
    None = 0,
    Viewer = 1,
    Member = 2,
    Manager = 3,
}

/// <summary>
/// SEC-05 for tasks: the only place that says who sees which task and which project. Every query of the module, also counts, reports, searches
/// and notices, puts one of these conditions into its WHERE. They hold numbers of the server only, so they can stand in the text of a query.
/// The rules in words: docs/tasks/permissions.md.
/// </summary>
public static class TaskAccess
{
    /// <summary>The projects that the person may see.</summary>
    /// <param name="alias">The name of "Projects" in the query.</param>
    public static string SeesProject(TaskActor actor, string alias)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var me = actor.UserId;
        return $"""
            ({alias}."CompanyId" = {actor.CompanyId} AND ({alias}."OwnerId" = {me} OR {alias}."ManagerId" = {me} OR {alias}."Visibility" = '{ProjectVisibility.Company}'
                {(actor.HasAll ? $"""OR {alias}."Visibility" <> '{ProjectVisibility.Personal}'""" : "")}
                OR ({alias}."Visibility" <> '{ProjectVisibility.Personal}' AND {alias}."ProjectId" IN (SELECT m."ProjectId" FROM "ProjectMembers" m WHERE m."UserId" = {me}))
                OR ({alias}."Visibility" = '{ProjectVisibility.Team}' AND {alias}."ProjectId" IN
                    (SELECT l."ProjectId" FROM "ProjectTeams" l JOIN "TeamMembers" m ON m."TeamId" = l."TeamId" WHERE m."UserId" = {me}))))
            """;
    }

    /// <summary>
    /// The tasks that the person may see. Following one of a team, a project or the company opens nothing: anybody who sees a task can follow
    /// it, and would keep it after leaving.
    /// </summary>
    /// <param name="alias">The name of "Tasks" in the query.</param>
    public static string SeesTask(TaskActor actor, string alias)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var me = actor.UserId;
        return $"""
            ({alias}."CompanyId" = {actor.CompanyId} AND ({alias}."OwnerId" = {me} OR ({alias}."Visibility" <> '{TaskVisibility.Private}' AND (
                {(actor.HasAll ? "true" : $"""
                {alias}."Visibility" = '{TaskVisibility.Company}' OR {alias}."AssigneeId" = {me}
                OR {alias}."TaskId" IN (SELECT m."TaskId" FROM "TaskPeople" m WHERE m."UserId" = {me} AND m."Role" <> '{TaskPersonRole.Follower}')
                OR ({alias}."Visibility" = '{TaskVisibility.People}' AND {alias}."TaskId" IN (SELECT m."TaskId" FROM "TaskPeople" m WHERE m."UserId" = {me}))
                OR ({alias}."Visibility" = '{TaskVisibility.Team}' AND {alias}."TeamId" IN (SELECT m."TeamId" FROM "TeamMembers" m WHERE m."UserId" = {me}))
                OR ({alias}."Visibility" = '{TaskVisibility.Project}' AND {alias}."ProjectId" IN (SELECT p."ProjectId" FROM "Projects" p WHERE {SeesProject(actor, "p")}))
                """)}))))
            """;
    }

    /// <summary>
    /// The other way round: who sees this one task, for a list of people to name and for notices. The same rules as <see cref="SeesTask"/>,
    /// asked once for everybody; a test compares both.
    /// </summary>
    /// <param name="mayView">Those with <see cref="TaskPermissions.View"/>. Nobody else is in the answer.</param>
    /// <param name="haveAll">Those with <see cref="TaskPermissions.All"/>.</param>
    public static IReadOnlyList<int> WhoSees(IDbConnection connection, int companyId, int taskId, IEnumerable<int> mayView, IEnumerable<int> haveAll) => [.. connection.Query<int>($"""
        SELECT u.id FROM unnest(@view) u(id) JOIN "Tasks" t ON t."TaskId" = @taskId AND t."CompanyId" = @companyId LEFT JOIN "Projects" p ON p."ProjectId" = t."ProjectId"
        WHERE t."OwnerId" = u.id OR (t."Visibility" <> '{TaskVisibility.Private}' AND (
            u.id = ANY(@all) OR t."Visibility" = '{TaskVisibility.Company}' OR t."AssigneeId" = u.id
            OR EXISTS (SELECT 1 FROM "TaskPeople" m WHERE m."TaskId" = t."TaskId" AND m."UserId" = u.id AND (m."Role" <> '{TaskPersonRole.Follower}' OR t."Visibility" = '{TaskVisibility.People}'))
            OR (t."Visibility" = '{TaskVisibility.Team}' AND EXISTS (SELECT 1 FROM "TeamMembers" m WHERE m."TeamId" = t."TeamId" AND m."UserId" = u.id))
            OR (t."Visibility" = '{TaskVisibility.Project}' AND (p."OwnerId" = u.id OR p."ManagerId" = u.id OR p."Visibility" = '{ProjectVisibility.Company}'
                OR (p."Visibility" <> '{ProjectVisibility.Personal}' AND EXISTS (SELECT 1 FROM "ProjectMembers" m WHERE m."ProjectId" = p."ProjectId" AND m."UserId" = u.id))
                OR (p."Visibility" = '{ProjectVisibility.Team}' AND EXISTS (
                    SELECT 1 FROM "ProjectTeams" l JOIN "TeamMembers" m ON m."TeamId" = l."TeamId" WHERE l."ProjectId" = p."ProjectId" AND m."UserId" = u.id))))))
        ORDER BY u.id
        """, new { view = mayView.ToArray(), all = haveAll.ToArray(), taskId, companyId })];

    /// <summary>The level of a person in a project as a number, 0 when there is none.</summary>
    /// <param name="project">An expression with the key of the project. The tables in here have names that no other query uses, or the expression would mean one of them.</param>
    internal static string LevelIn(TaskActor actor, string project) => $"""
        COALESCE((SELECT max(l."Level") FROM (
            SELECT 3 AS "Level" FROM "Projects" lp WHERE lp."ProjectId" = {project} AND (lp."OwnerId" = {actor.UserId} OR lp."ManagerId" = {actor.UserId} {(actor.HasAll ? $"""OR lp."Visibility" <> '{ProjectVisibility.Personal}'""" : "")})
            UNION ALL SELECT {Level("lm")} FROM "ProjectMembers" lm WHERE lm."ProjectId" = {project} AND lm."UserId" = {actor.UserId}
            -- Without a join, for which the database would read every project again for each task.
            UNION ALL SELECT {Level("lt")} FROM "ProjectTeams" lt WHERE lt."ProjectId" = {project} AND lt."TeamId" IN (SELECT m."TeamId" FROM "TeamMembers" m WHERE m."UserId" = {actor.UserId})
                AND (SELECT lp."Visibility" FROM "Projects" lp WHERE lp."ProjectId" = {project}) IN ('{ProjectVisibility.Team}', '{ProjectVisibility.Company}')) l), 0)::int
        """;

    /// <summary>The projects in which the person may add tasks.</summary>
    /// <param name="alias">The name of "Projects" in the query.</param>
    public static string WorksIn(TaskActor actor, string alias) => $"""({SeesProject(actor, alias)} AND {LevelIn(actor, $"{alias}.\"ProjectId\"")} >= {(int)ProjectLevel.Member})""";

    private static string Level(string alias) => $"""CASE {alias}."Role" WHEN '{ProjectRole.Manager}' THEN 3 WHEN '{ProjectRole.Member}' THEN 2 ELSE 1 END""";

    private sealed class Facts
    {
        public int TaskId { get; set; }
        public bool IsOwner { get; set; }
        public bool IsPrivate { get; set; }
        public bool IsAssigned { get; set; }
        public bool InTeam { get; set; }
        public bool IsArchived { get; set; }
        public int Level { get; set; }
    }

    /// <summary>What the person may do with each of these tasks. One that is missing in the answer does not exist for this person.</summary>
    public static IReadOnlyDictionary<int, TaskRights> RightsTo(IDbConnection connection, TaskActor actor, IEnumerable<int> taskIds)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return connection.Query<Facts>($"""
            SELECT t."TaskId", t."OwnerId" = {actor.UserId} AS "IsOwner", t."Visibility" = '{TaskVisibility.Private}' AS "IsPrivate", t."ArchivedDate" IS NOT NULL AS "IsArchived",
                COALESCE(t."AssigneeId" = {actor.UserId}, false) OR EXISTS (SELECT 1 FROM "TaskPeople" m WHERE m."TaskId" = t."TaskId" AND m."UserId" = {actor.UserId} AND m."Role" = '{TaskPersonRole.Assignee}') AS "IsAssigned",
                EXISTS (SELECT 1 FROM "TeamMembers" m WHERE m."TeamId" = t."TeamId" AND m."UserId" = {actor.UserId}) AS "InTeam", {LevelIn(actor, "t.\"ProjectId\"")} AS "Level"
            FROM "Tasks" t WHERE t."TaskId" = ANY(@ids) AND {SeesTask(actor, "t")}
            """, new { ids = taskIds.Distinct().ToArray() }).Select(Decide).ToDictionary(rights => rights.TaskId);

        TaskRights Decide(Facts task)
        {
            var manages = !task.IsPrivate && (actor.HasAll || (task.Level >= (int)ProjectLevel.Manager && actor.Has(TaskPermissions.EditProject)));
            var edits = manages || ((task.IsOwner || task.IsAssigned) && actor.Has(TaskPermissions.EditOwn))
                || (!task.IsPrivate && ((task.InTeam && actor.Has(TaskPermissions.EditTeam)) || (task.Level >= (int)ProjectLevel.Member && actor.Has(TaskPermissions.EditProject))));
            return new()
            {
                TaskId = task.TaskId,
                MayEdit = edits && !task.IsArchived,
                MayAssign = edits && !task.IsArchived && actor.Has(TaskPermissions.Assign),
                MayShare = (manages || (task.IsOwner && edits)) && !task.IsArchived,
                MayArchive = edits && !task.IsArchived && actor.Has(TaskPermissions.Archive),
                MayRestore = edits && task.IsArchived && actor.Has(TaskPermissions.Restore),
                MayDelete = (manages || (task.IsOwner && edits)) && task.IsArchived && actor.Has(TaskPermissions.Delete),
            };
        }
    }

    /// <summary>Null when the project does not exist for this person.</summary>
    public static ProjectLevel? LevelOf(IDbConnection connection, TaskActor actor, int projectId) =>
        connection.Query<int?>($"""SELECT {LevelIn(actor, "q.\"ProjectId\"")} FROM "Projects" q WHERE q."ProjectId" = @projectId AND {SeesProject(actor, "q")}""", new { projectId }).FirstOrDefault() is int level
            ? (ProjectLevel)level : null;
}
