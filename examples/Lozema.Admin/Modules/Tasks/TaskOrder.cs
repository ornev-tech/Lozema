using System.Data;

namespace Lozema.Admin.Tasks;

/// <summary>
/// The place of a task on every board. There is one order for all tasks of a company, so a board may show any choice of them and still puts
/// a card exactly where it was dropped, also between cards that this person does not see.
/// </summary>
internal static class TaskOrder
{
    /// <summary>A half needs one more digit each time. After this many the places around are spread out again. The database counts zeros at the end as well, so they are taken off.</summary>
    private const int MostDigits = 15;
    private const int Around = 50;

    /// <summary>One at a time, or two cards would get the same place. Take it before any task is locked.</summary>
    public static void Lock(IDbConnection connection, TaskActor actor) =>
        connection.Execute("""SELECT pg_advisory_xact_lock(hashtext('Tasks.Position'), @CompanyId)""", new { actor.CompanyId });

    /// <summary>Puts the task directly behind one task or directly before another. The numbers never leave the database, which alone keeps all their digits.</summary>
    public static void Put(IDbConnection connection, TaskActor actor, int taskId, int? after, int? before)
    {
        var (beside, next, sign, order) = after is int one ? (one, ">", "+", "ASC") : (before!.Value, "<", "-", "DESC");
        var digits = connection.Query<int>($"""
            UPDATE "Tasks" t SET "Position" = trim_scale(COALESCE((b."Position" + (
                SELECT n."Position" FROM "Tasks" n WHERE n."CompanyId" = @CompanyId AND n."Position" {next} b."Position" AND n."TaskId" <> @taskId ORDER BY n."Position" {order} LIMIT 1)) * 0.5, b."Position" {sign} 1024))
            FROM "Tasks" b WHERE t."TaskId" = @taskId AND b."TaskId" = @beside RETURNING scale(t."Position")
            """, new { actor.CompanyId, taskId, beside }).Single();
        if (digits > MostDigits)
            Spread(connection, actor, taskId);
    }

    private static void Spread(IDbConnection connection, TaskActor actor, int taskId) => connection.Execute($"""
        WITH here AS (SELECT "Position" FROM "Tasks" WHERE "TaskId" = @taskId),
        near AS (
            (SELECT t."TaskId", t."Position" FROM "Tasks" t, here WHERE t."CompanyId" = @CompanyId AND t."Position" <= here."Position" ORDER BY t."Position" DESC LIMIT {Around})
            UNION ALL
            (SELECT t."TaskId", t."Position" FROM "Tasks" t, here WHERE t."CompanyId" = @CompanyId AND t."Position" > here."Position" ORDER BY t."Position" LIMIT {Around})),
        ends AS (SELECT min("Position") AS first, max("Position") AS last, count(*) AS many FROM near),
        placed AS (SELECT n."TaskId", trim_scale(round(e.first + (e.last - e.first) * (row_number() OVER (ORDER BY n."Position", n."TaskId") - 1) / greatest(e.many - 1, 1), 6)) AS "Position" FROM near n, ends e)
        UPDATE "Tasks" t SET "Position" = p."Position" FROM placed p WHERE p."TaskId" = t."TaskId" AND p."Position" <> t."Position"
        """, new { actor.CompanyId, taskId });
}
