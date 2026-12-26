using System.Data;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>Open tasks of the team that one member is responsible for, in the order of the names. Never an order of rank.</summary>
public sealed class TeamMemberWork
{
    public int UserId { get; set; }
    public string Name { get; set; } = "";
    public bool IsLead { get; set; }
    public int Open { get; set; }
    public int Overdue { get; set; }
}

/// <summary>What a team has to do, counted from the tasks that the reader sees.</summary>
public sealed class TeamWork
{
    public required IReadOnlyList<TeamMemberWork> Members { get; init; }
    public required int Open { get; init; }
    public required int Overdue { get; init; }
    /// <summary>Open tasks of the team that nobody has, or somebody who is not in it.</summary>
    public required int WithOthers { get; init; }

    public static TeamWork Of(IDbConnection connection, TaskActor actor, int teamId, string? timeZone, DateTimeOffset now)
    {
        var overdue = TaskDue.Condition(TaskDue.Overdue, ReaderZone.Of(timeZone), now, "t");
        var counts = connection.Query<TeamMemberWork>($"""
            SELECT COALESCE(t."AssigneeId", 0) AS "UserId", count(*)::int AS "Open", count(*) FILTER (WHERE {overdue})::int AS "Overdue" FROM "Tasks" t
            WHERE t."TeamId" = @teamId AND t."ArchivedDate" IS NULL AND t."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND {TaskAccess.SeesTask(actor, "t")} GROUP BY 1
            """, new { teamId }).ToDictionary(one => one.UserId);
        var members = connection.Query<TeamMemberWork>("""
            SELECT m."UserId", u."DisplayName" AS "Name", m."IsLead" FROM "TeamMembers" m JOIN "Users" u USING ("UserId") WHERE m."TeamId" = @teamId ORDER BY u."DisplayName", m."UserId"
            """, new { teamId }).ToList();
        foreach (var member in members)
            if (counts.TryGetValue(member.UserId, out var own))
                (member.Open, member.Overdue) = (own.Open, own.Overdue);
        var open = counts.Values.Sum(one => one.Open);
        return new() { Members = members, Open = open, Overdue = counts.Values.Sum(one => one.Overdue), WithOthers = open - members.Sum(one => one.Open) };
    }
}
