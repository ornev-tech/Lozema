using System.Data;

namespace Lozema.Admin.Tasks;

/// <param name="All">Such as every point of a checklist.</param>
/// <param name="Done">Those that are finished, or null where nothing is ever finished, as for a comment.</param>
public sealed record TaskCount(int All, int? Done = null);

/// <summary>
/// What another part of the module knows about tasks: that one has files, comments or a checklist, or waits for another task. The search asks
/// it as <c>has:attachment</c> and <c>blocked:true</c>, and the cards of the board show its numbers. Register it with
/// <c>AddSingleton&lt;ITaskFact, …&gt;</c>. Until somebody does, the search says that it does not know the word.
/// </summary>
public interface ITaskFact
{
    /// <summary>The name in an answer, such as "attachments". It never changes, because saved views and layouts name it.</summary>
    string Key { get; }
    /// <summary>What people type after <c>has:</c>. Null for a fact that is only counted.</summary>
    TaskWord? Word { get; }
    /// <summary>A task with it cannot go on, so <c>blocked:true</c> finds it as well.</summary>
    bool Blocks => false;
    /// <summary>In SQL, whether a task has it. It holds numbers of the server only, and nothing that this actor may not see counts.</summary>
    /// <param name="table">The name of "Tasks" in the query.</param>
    string Condition(TaskActor actor, string table);
    /// <summary>For all these tasks with one question to the database. The actor may see each of them. One without any may be missing.</summary>
    IReadOnlyDictionary<int, TaskCount> Count(IDbConnection connection, TaskActor actor, IReadOnlyCollection<int> taskIds);
}

/// <summary>Subtasks that the reader may see. Cancelled and archived ones do not count, as everywhere.</summary>
public sealed class SubtaskFact : ITaskFact
{
    private sealed class Counted
    {
        public int TaskId { get; set; }
        public int All { get; set; }
        public int Done { get; set; }
    }

    public string Key => "subtasks";
    public TaskWord Word { get; } = new("subtasks", "مهام فرعية", "subtasks");

    public string Condition(TaskActor actor, string table) => $"""{table}."TaskId" IN (SELECT x."ParentId" FROM "Tasks" x WHERE {Counts(actor)})""";

    public IReadOnlyDictionary<int, TaskCount> Count(IDbConnection connection, TaskActor actor, IReadOnlyCollection<int> taskIds) => connection.Query<Counted>($"""
        SELECT x."ParentId" AS "TaskId", count(*)::int AS "All", count(*) FILTER (WHERE x."State" = '{TaskState.Done}')::int AS "Done"
        FROM "Tasks" x WHERE x."ParentId" = ANY(@ids) AND {Counts(actor)} GROUP BY 1
        """, new { ids = taskIds.ToArray() }).ToDictionary(one => one.TaskId, one => new TaskCount(one.All, one.Done));

    private static string Counts(TaskActor actor) =>
        $"""x."ParentId" IS NOT NULL AND x."ArchivedDate" IS NULL AND x."State" <> '{TaskState.Cancelled}' AND {TaskAccess.SeesTask(actor, "x")}""";
}
