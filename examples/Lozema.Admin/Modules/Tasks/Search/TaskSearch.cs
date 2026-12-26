using System.Data;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Notices;
using Lozema.AspNetCore.Search;

namespace Lozema.Admin.Tasks;

/// <summary>What somebody typed, understood for one reader.</summary>
/// <param name="Text">The words that are no condition.</param>
/// <param name="Conditions">On "Tasks" with the name T0. Each takes its texts into the query as parameters.</param>
public sealed record TaskSearched(string Text, IReadOnlyList<Func<SqlQuery, string>> Conditions);

/// <summary>
/// Turns the conditions that somebody typed into conditions on "Tasks". A project or a milestone is looked up only among those that the
/// reader may see, so a hidden one gives the same answer as one that does not exist.
/// </summary>
public sealed class TaskSearch(TaskWords words, NoticeStore notices, ITextLocalizer texts)
{
    private static readonly string[] DayForms = ["yyyy-M-d", "d/M/yyyy", "d-M-yyyy", "d.M.yyyy"];

    /// <summary>A condition that is not understood is refused by its name, and never left out.</summary>
    /// <param name="timeZone">Where the reader is. Only days need it.</param>
    public TaskSearched Read(IDbConnection connection, TaskActor actor, string? typed, string? timeZone, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(actor);
        if (typed?.Length > TaskQuery.Longest)
            throw Refuse(TaskSearchTexts.TooLong, TaskQuery.Longest);
        var query = TaskQuery.Read(typed, words.Fields);
        if (query.Problems is [var problem, ..])
            throw problem.Kind switch
            {
                TaskQueryProblemKind.Field => Refuse(TaskSearchTexts.NoField, problem.Part, NamesOf(words.Fields.Select(field => field.Name))),
                TaskQueryProblemKind.Missing => Refuse(TaskSearchTexts.Missing, Shown(problem.Field!.Name)),
                _ => WrongValue(problem.Field!, problem.Part),
            };
        return new(query.Text, [.. query.Terms.Select(term =>
        {
            var parts = term.Values.Select(value => One(term.Field, value)).ToList();
            return new Func<SqlQuery, string>(into => $"({string.Join(" OR ", parts.Select(part => part(into)))})");
        })]);

        Func<SqlQuery, string> One(TaskSearchField field, TaskTermValue value)
        {
            if (field.Id == TaskWords.Tag && value.Word is null)
                // One that nobody uses finds nothing and is not refused: that would tell whether somebody else has it.
                return into => $"""
                    T0."TaskId" IN (SELECT l."TaskId" FROM "TaskTagLinks" l JOIN "TaskTags" g USING ("TagId")
                        WHERE g."CompanyId" = {actor.CompanyId} AND {ArabicSearch.TextFunction}(g."Name") = {ArabicSearch.TextFunction}({into.AddParam(value.Typed).Name}))
                    """;
            var condition = value.Word is { } word ? Known(field.Id, word) : Named(field, value.Typed);
            return _ => condition;
        }

        string Known(string field, string word) => (field, word) switch
        {
            (TaskWords.Status, TaskWords.Open) => $"""T0."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}')""",
            (TaskWords.Status, TaskWords.Closed) => $"""T0."State" IN ('{TaskState.Done}', '{TaskState.Cancelled}')""",
            (TaskWords.Status, _) => $"""T0."State" = '{word}'""",
            (TaskWords.Priority, _) => $"""T0."Priority" = '{word}'""",
            (TaskWords.Type, _) => $"""T0."Kind" = '{word}'""",
            (TaskWords.Due, _) => TaskDue.Condition(word, ReaderZone.Of(timeZone), now, "T0")!,
            (TaskWords.Assignee, TaskWords.Me) => TaskScopes.Condition(TaskScopes.Assigned, actor.UserId, "T0")!,
            (TaskWords.Assignee, _) => """T0."AssigneeId" IS NULL""",
            (TaskWords.Created, _) => $"""T0."InsertUserId" = {actor.UserId}""",
            (TaskWords.Owner, _) => $"""T0."OwnerId" = {actor.UserId}""",
            // The project of a task may be hidden from somebody who sees the task. Then its row shows none, and so does this.
            (TaskWords.Project, _) => $"""(T0."ProjectId" IS NULL OR T0."ProjectId" NOT IN (SELECT p."ProjectId" FROM "Projects" p WHERE {TaskAccess.SeesProject(actor, "p")}))""",
            (TaskWords.Milestone, _) => $"""
                (T0."MilestoneId" IS NULL OR T0."ProjectId" NOT IN (SELECT p."ProjectId" FROM "Projects" p WHERE {TaskAccess.SeesProject(actor, "p")}))
                """,
            (TaskWords.Team, _) => """T0."TeamId" IS NULL""",
            (TaskWords.Tag, _) => """NOT EXISTS (SELECT 1 FROM "TaskTagLinks" l WHERE l."TaskId" = T0."TaskId")""",
            (TaskWords.Blocked, _) => (word == TaskWords.True ? "" : "NOT ") + Stuck(),
            (TaskWords.Has, _) => words.Facts.First(fact => fact.Word?.Id == word).Condition(actor, "T0"),
            _ => throw new InvalidOperationException($"{field}:{word}"),
        };

        string Stuck() => $"({string.Join(" OR ", words.Facts.Where(fact => fact.Blocks).Select(fact => fact.Condition(actor, "T0")).Prepend($"T0.\"State\" = '{TaskState.Blocked}'"))})";

        string Named(TaskSearchField field, string name) => field.Id switch
        {
            TaskWords.Due => Days(field, name),
            // The name of a status in some workflow.
            TaskWords.Status => connection.Query<int>($"""
                SELECT s."StatusId" FROM "TaskStatuses" s JOIN "TaskWorkflows" w USING ("WorkflowId")
                WHERE w."CompanyId" = @CompanyId AND {ArabicSearch.TextFunction}(@name) IN ({ArabicSearch.TextFunction}(s."ArabicName"), {ArabicSearch.TextFunction}(s."EnglishName"))
                """, new { name, actor.CompanyId }).ToList() is { Count: > 0 } ids ? Among("StatusId", ids) : throw WrongValue(field, name),
            TaskWords.Assignee => string.Join(" OR ", People(field, name).Select(id => TaskScopes.Condition(TaskScopes.Assigned, id, "T0"))),
            TaskWords.Created => Among("InsertUserId", People(field, name)),
            TaskWords.Owner => Among("OwnerId", People(field, name)),
            // A code alone means its project: "MKT" is not every project with these letters.
            TaskWords.Project => Among("ProjectId", Ids(field, name, $"""
                WITH seen AS (SELECT p."ProjectId", {ArabicSearch.TextFunction}(p."Code") = {ArabicSearch.TextFunction}(@name) AS "IsCode" FROM "Projects" p
                    WHERE p."SearchText" LIKE {ArabicSearch.PatternFunction}(@name) AND {TaskAccess.SeesProject(actor, "p")})
                SELECT "ProjectId" FROM seen WHERE "IsCode" OR NOT EXISTS (SELECT 1 FROM seen WHERE "IsCode")
                """)),
            TaskWords.Milestone => Among("MilestoneId", Ids(field, name, $"""
                SELECT m."MilestoneId" FROM "ProjectMilestones" m JOIN "Projects" p USING ("ProjectId") WHERE {Contains("m.\"Name\"")} AND {TaskAccess.SeesProject(actor, "p")}
                """)),
            TaskWords.Team => Among("TeamId", Ids(field, name, $"""SELECT t."TeamId" FROM "Teams" t WHERE t."CompanyId" = @CompanyId AND ({Contains("t.\"ArabicName\"")} OR {Contains("t.\"EnglishName\"")})""")),
            _ => throw WrongValue(field, name),
        };

        List<int> Ids(TaskSearchField field, string name, string query) =>
            connection.Query<int>(query, new { name, actor.CompanyId }).ToList() is { Count: > 0 } ids ? ids : throw Refuse(TaskSearchTexts.NobodyKnows, name, Shown(field.Name));

        // Somebody who has nothing to do with the tasks that this reader sees counts as unknown, or the search would tell who has an account.
        List<int> People(TaskSearchField field, string name)
        {
            var ids = Ids(field, name, $"""SELECT u."UserId" FROM "Users" u WHERE {Contains("u.\"DisplayName\"")}""");
            return notices.PeopleWith(connection, TaskPermissions.View).Intersect(ids).Any() || connection.Query<int>($"""
                SELECT 1 FROM "Tasks" t WHERE (t."AssigneeId" = ANY(@ids) OR t."OwnerId" = ANY(@ids) OR t."InsertUserId" = ANY(@ids) OR t."TaskId" IN (SELECT m."TaskId" FROM "TaskPeople" m WHERE m."UserId" = ANY(@ids)))
                    AND {TaskAccess.SeesTask(actor, "t")} LIMIT 1
                """, new { ids = ids.ToArray() }).Any() ? ids : throw Refuse(TaskSearchTexts.NobodyKnows, name, Shown(field.Name));
        }

        // A day, or two with ".." between them. One of the two may be missing.
        string Days(TaskSearchField field, string typed)
        {
            var ends = typed.Split("..");
            var days = ends.Select(end => Day(end.Trim())).ToList();
            if (ends.Length > 2 || days.All(day => day is null) || ends.Zip(days).Any(one => one.First.Trim().Length > 0 && one.Second is null) || days[0] > days[^1])
                throw WrongValue(field, typed);
            return TaskDue.Between(days[0], days[^1], ReaderZone.Of(timeZone), "T0");
        }
    }

    private static DateOnly? Day(string typed) => DateOnly.TryParseExact(PlainWords.Of(typed), DayForms, CultureInfo.InvariantCulture, DateTimeStyles.None, out var day) ? day : null;

    private static string Among(string column, List<int> ids) => $"""T0."{column}" IN ({string.Join(", ", ids)})""";

    private static string Contains(string column) => $"{ArabicSearch.TextFunction}({column}) LIKE {ArabicSearch.PatternFunction}(@name)";

    private static string Shown(TaskWord word) => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? word.English : word.Arabic;

    private static string NamesOf(IEnumerable<TaskWord> names) => string.Join(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en" ? ", " : "، ", names.Select(Shown));

    private ValidationError WrongValue(TaskSearchField field, string part) => Refuse(TaskSearchTexts.WrongValue, part, Shown(field.Name), NamesOf(field.Takes));

    private ValidationError Refuse(LocalText text, params object[] parts) => new("WrongSearch", nameof(TaskFilter.Query), string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

[NestedLocalTexts(Prefix = "Site.TaskSearch.")]
public static class TaskSearchTexts
{
    public static readonly LocalText TooLong = "البحث {0} حرف بحد أقصى.";
    public static readonly LocalText NoField = "لا يوجد شرط اسمه \"{0}\". الشروط المتاحة: {1}. للبحث عن النص نفسه ضعه بين علامتي تنصيص.";
    public static readonly LocalText Missing = "اكتب قيمة بعد \"{0}\".";
    public static readonly LocalText WrongValue = "القيمة \"{0}\" غير معروفة في \"{1}\". القيم المتاحة: {2}";
    /// <summary>The same for what does not exist and for what the reader may not see.</summary>
    public static readonly LocalText NobodyKnows = "لا يوجد \"{0}\" في \"{1}\"، أو لا يمكنك رؤيته.";
}
