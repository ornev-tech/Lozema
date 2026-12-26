using System.Data;
using System.Text.RegularExpressions;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

public sealed class CommentWish
{
    /// <summary>HTML with the tags of <see cref="RichText"/>. Everything else is taken out.</summary>
    public string? Html { get; set; }
    /// <summary>The comment that is answered. An answer to an answer goes to the same comment.</summary>
    public int? ParentId { get; set; }
    /// <summary>The people who are named in the text.</summary>
    public List<int>? Mentions { get; set; }
    public bool IsInternal { get; set; }
    /// <summary>Files that this person sent before as drafts, see <see cref="TaskFiles"/>.</summary>
    public List<int>? FileIds { get; set; }
}

/// <summary>A comment as one reader sees it.</summary>
public sealed class TaskComment
{
    public int CommentId { get; set; }
    public int TaskId { get; set; }
    public int? ParentId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = "";
    public bool ByRule { get; set; }
    public bool IsInternal { get; set; }
    /// <summary>Null for one that was removed. It stays in the list only while it has answers.</summary>
    public string? Html { get; set; }
    public DateTime InsertDate { get; set; }
    public DateTime? EditedDate { get; set; }
    public DateTime? RemovedDate { get; set; }
    public DateTime? PinnedDate { get; set; }
    public int Version { get; set; }
    public IReadOnlyList<int> Mentions { get; set; } = [];
    public IReadOnlyList<CommentReactions> Reactions { get; set; } = [];
    public IReadOnlyList<TaskFile> Files { get; set; } = [];
    public bool MayEdit { get; set; }
    public bool MayRemove { get; set; }
}

/// <param name="People">Their names, the earliest first.</param>
/// <param name="IsMine">Whether the reader is one of them.</param>
public sealed record CommentReactions(string Reaction, IReadOnlyList<string> People, bool IsMine);

public sealed record CommentVersion(int Version, string Html, DateTime WrittenDate);

/// <summary>A task that a comment names, such as T-1042, for a reader who sees it.</summary>
public sealed record NamedTask(int TaskId, string Title, string State);

/// <summary>What was said and what happened to it, for whoever takes part, such as the notices. Runs in the transaction of the comment.</summary>
public interface ITaskCommentListener
{
    /// <param name="mentioned">Only those who were not named in it before.</param>
    /// <param name="isNew">False when it was changed.</param>
    void Said(IUnitOfWork uow, TaskActor actor, TaskRow task, TaskComment comment, IReadOnlyList<int> mentioned, bool isNew);
}

/// <summary>
/// TM-09.1. The only place that writes comments. Who sees a comment is who sees its task, and for an internal note also has the right for
/// those: <see cref="Sees"/> stands in every query. Neither a count nor a refusal tells that a note exists.
/// </summary>
public sealed partial class TaskComments(TaskDesk desk, TaskEvents events, TaskFiles files, AuditLog log, NoticeStore people, IEnumerable<ITaskCommentListener> listeners, ITextLocalizer texts, TimeProvider clock)
{
    public const int LongestHtml = 40_000, LongestText = 10_000, MostMentions = 50, MostPinned = 5, OnePage = 30;
    private const int MostNamedTasks = 50;

    private readonly ITaskCommentListener[] all = [.. listeners];

    /// <summary>Which comments of a task that the actor sees are open to them. Ask <see cref="TaskAccess"/> for the task as well.</summary>
    /// <param name="alias">The name of "TaskComments" or "TaskFiles" in the query.</param>
    internal static string Sees(TaskActor actor, string alias) => actor.Has(TaskCommentPermissions.Internal) ? "true" : $"""NOT {alias}."IsInternal" """;

    /// <summary>The number of comments of a task, for a list of tasks.</summary>
    /// <param name="task">An expression with the key of the task.</param>
    internal static string CountOf(TaskActor actor, string task) =>
        $"""(SELECT count(*)::int FROM "TaskComments" xc WHERE xc."TaskId" = {task} AND xc."RemovedDate" IS NULL AND {Sees(actor, "xc")})""";

    /// <summary>The number of those that came after the reader looked last. Own ones are never new.</summary>
    internal static string NewOf(TaskActor actor, string task) => $"""
        (SELECT count(*)::int FROM "TaskComments" xn WHERE xn."TaskId" = {task} AND xn."RemovedDate" IS NULL AND xn."UserId" <> {actor.UserId} AND {Sees(actor, "xn")}
            AND xn."CommentId" > COALESCE((SELECT xr."CommentId" FROM "TaskReads" xr WHERE xr."UserId" = {actor.UserId} AND xr."TaskId" = xn."TaskId"), 0))
        """;

    private sealed class Stored
    {
        public int CommentId { get; set; }
        public int TaskId { get; set; }
        public int? ParentId { get; set; }
        public int UserId { get; set; }
        public bool ByRule { get; set; }
        public bool IsInternal { get; set; }
        public string? Html { get; set; }
        public DateTime InsertDate { get; set; }
        public DateTime? EditedDate { get; set; }
        public DateTime? RemovedDate { get; set; }
        public DateTime? PinnedDate { get; set; }
        public int Version { get; set; }
    }

    private const string Columns = """
        c."CommentId", c."TaskId", c."ParentId", c."UserId", c."ByRule", c."IsInternal", c."Html", c."InsertDate", c."EditedDate", c."RemovedDate", c."PinnedDate", c."Version"
        """;

    /// <param name="byRule">A rule writes it with the rights of its owner.</param>
    public int Add(IUnitOfWork uow, TaskActor actor, int taskId, CommentWish wish, bool byRule = false)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var connection = uow.Connection;
        var task = Open(connection, actor, taskId);
        var (parentId, isInternal) = ((int?)null, wish.IsInternal);
        if (wish.ParentId is int answered)
        {
            var parent = Locked(connection, actor, answered);
            if (parent.TaskId != taskId)
                throw Refuse("EntityNotFound", nameof(CommentWish.ParentId), TaskCommentTexts.NoSuchComment);
            if (parent.RemovedDate is not null)
                throw Refuse("IsRemoved", nameof(CommentWish.ParentId), TaskCommentTexts.IsRemoved);
            (parentId, isInternal) = (parent.ParentId ?? parent.CommentId, parent.IsInternal);
        }
        if (isInternal && !actor.Has(TaskCommentPermissions.Internal))
            throw Refuse("AccessDenied", nameof(CommentWish.IsInternal), TaskRuleTexts.NoRight);
        var (html, text) = Cleaned(wish.Html, isEmptyAllowed: wish.FileIds is { Count: > 0 });
        var mentions = Mentionable(connection, actor, task, wish.Mentions, [], isInternal);
        var id = connection.Query<int>("""
            INSERT INTO "TaskComments" ("TaskId", "ParentId", "UserId", "ByRule", "IsInternal", "Html", "Text", "InsertDate")
            VALUES (@taskId, @parentId, @user, @byRule, @isInternal, @html, @text, @now) RETURNING "CommentId"
            """, new { taskId, parentId, user = actor.UserId, byRule, isInternal, html, text, now = clock.GetUtcNow() }).Single();
        WriteMentions(connection, id, mentions);
        files.Attach(uow, actor, task, id, isInternal, wish.FileIds);
        // Whoever writes has read what stands above.
        if (!byRule)
            Remember(connection, actor, taskId, id);
        Log(connection, task, nameof(AuditFieldTexts.CommentAdded));
        if (!isInternal)
            events.Tell(uow, actor, task, [(TaskCommentEvents.Commented, new() { To = Text(id) })]);
        Tell(uow, actor, task, id, mentions, isNew: true);
        return id;
    }

    /// <param name="version">Of the comment as the person saw it.</param>
    public void Edit(IUnitOfWork uow, TaskActor actor, int commentId, int version, string? html, IReadOnlyCollection<int>? mentions)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var comment = Locked(connection, actor, commentId);
        var task = Open(connection, actor, comment.TaskId);
        if (comment.RemovedDate is not null)
            throw Refuse("IsRemoved", null, TaskCommentTexts.IsRemoved);
        if (comment.UserId != actor.UserId || comment.ByRule)
            throw Refuse("AccessDenied", null, TaskCommentTexts.OnlyAuthor);
        if (comment.Version != version)
            throw DataValidation.ConcurrencyConflictError(texts);
        var (next, text) = Cleaned(html, isEmptyAllowed: TaskFiles.HasAny(connection, commentId));
        var before = connection.Query<int>("""SELECT "UserId" FROM "TaskCommentMentions" WHERE "CommentId" = @commentId""", new { commentId }).ToList();
        var named = Mentionable(connection, actor, task, mentions, before, comment.IsInternal);
        if (next != comment.Html)
        {
            connection.Execute("""
                INSERT INTO "TaskCommentVersions" ("CommentId", "Version", "Html", "WrittenDate") SELECT "CommentId", "Version", "Html", COALESCE("EditedDate", "InsertDate") FROM "TaskComments" WHERE "CommentId" = @commentId
                """, new { commentId });
            connection.Execute("""UPDATE "TaskComments" SET "Html" = @next, "Text" = @text, "EditedDate" = @now WHERE "CommentId" = @commentId""", new { commentId, next, text, now = clock.GetUtcNow() });
            Log(connection, task, nameof(AuditFieldTexts.CommentEdited));
        }
        connection.Execute("""DELETE FROM "TaskCommentMentions" WHERE "CommentId" = @commentId AND "UserId" <> ALL(@named)""", new { commentId, named = named.ToArray() });
        var added = named.Except(before).ToList();
        WriteMentions(connection, commentId, added);
        if (added.Count > 0)
            Tell(uow, actor, task, commentId, added, isNew: false);
    }

    /// <summary>Takes away the words, all their earlier versions and the files. That somebody wrote here, and who removed it, stays.</summary>
    public void Remove(IUnitOfWork uow, TaskActor actor, int commentId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var comment = Locked(connection, actor, commentId);
        var task = Open(connection, actor, comment.TaskId);
        if (comment.RemovedDate is not null)
            return;
        if (comment.UserId != actor.UserId && !TaskAccess.RightsTo(connection, actor, [comment.TaskId])[comment.TaskId].MayShare)
            throw Refuse("AccessDenied", null, TaskCommentTexts.OnlyAuthorOrManager);
        connection.Execute("""
            UPDATE "TaskComments" SET "Html" = NULL, "Text" = NULL, "PinnedDate" = NULL, "PinnedUserId" = NULL, "RemovedDate" = @now, "RemovedUserId" = @user WHERE "CommentId" = @commentId
            """, new { commentId, now = clock.GetUtcNow(), user = actor.UserId });
        foreach (var table in new[] { "TaskCommentVersions", "TaskCommentMentions", "TaskCommentReactions" })
            connection.Execute($"""DELETE FROM "{table}" WHERE "CommentId" = @commentId""", new { commentId });
        files.RemoveWith(uow, actor, task, commentId);
        Log(connection, task, nameof(AuditFieldTexts.CommentRemoved));
        if (!comment.IsInternal)
            events.Tell(uow, actor, task, [(TaskCommentEvents.CommentRemoved, new() { To = Text(commentId) })]);
    }

    /// <summary>Pinned ones stand above all others, for everybody. Whoever may change the task may do that.</summary>
    public void Pin(IUnitOfWork uow, TaskActor actor, int commentId, bool isPinned)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        // The task first, so that two people cannot pin the last one together.
        connection.Execute("""SELECT 1 FROM "Tasks" WHERE "TaskId" = (SELECT "TaskId" FROM "TaskComments" WHERE "CommentId" = @commentId) FOR NO KEY UPDATE""", new { commentId });
        var comment = Locked(connection, actor, commentId);
        Open(connection, actor, comment.TaskId);
        if (!TaskAccess.RightsTo(connection, actor, [comment.TaskId])[comment.TaskId].MayEdit)
            throw Refuse("AccessDenied", null, TaskRuleTexts.NotYours);
        if (comment.RemovedDate is not null)
            throw Refuse("IsRemoved", null, TaskCommentTexts.IsRemoved);
        if (isPinned == comment.PinnedDate is not null)
            return;
        if (isPinned && (comment.ParentId is not null || connection.Query<int>("""SELECT count(*)::int FROM "TaskComments" WHERE "TaskId" = @TaskId AND "PinnedDate" IS NOT NULL""", new { comment.TaskId }).Single() >= MostPinned))
            throw Refuse("OnlyFirst", null, TaskCommentTexts.OnlyFirst, MostPinned);
        connection.Execute("""UPDATE "TaskComments" SET "PinnedDate" = @now, "PinnedUserId" = @user WHERE "CommentId" = @commentId""",
            new { commentId, now = isPinned ? clock.GetUtcNow() : (DateTimeOffset?)null, user = isPinned ? actor.UserId : (int?)null });
    }

    public void React(IUnitOfWork uow, TaskActor actor, int commentId, string? reaction, bool isOn)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var comment = Locked(connection, actor, commentId);
        Open(connection, actor, comment.TaskId);
        if (comment.RemovedDate is not null)
            throw Refuse("IsRemoved", null, TaskCommentTexts.IsRemoved);
        if (reaction is null || !StringEnum.GetValues<CommentReaction>().Contains(reaction))
            throw Refuse("WrongValue", "Reaction", TaskRuleTexts.WrongValue);
        connection.Execute(isOn
            ? """INSERT INTO "TaskCommentReactions" ("CommentId", "UserId", "Reaction") VALUES (@commentId, @user, @reaction) ON CONFLICT DO NOTHING"""
            : """DELETE FROM "TaskCommentReactions" WHERE "CommentId" = @commentId AND "UserId" = @user AND "Reaction" = @reaction""", new { commentId, user = actor.UserId, reaction });
    }

    /// <summary>The newest <see cref="OnePage"/> comments with all their answers, the oldest first.</summary>
    /// <param name="before">Only comments older than this one.</param>
    /// <param name="pinned">Only the pinned ones, all of them.</param>
    public IReadOnlyList<TaskComment> Read(IDbConnection connection, TaskActor actor, int taskId, int? before, bool pinned)
    {
        ArgumentNullException.ThrowIfNull(actor);
        desk.Seen(connection, actor, taskId, null);
        // One that was removed says nothing by itself. It stays to hold its answers.
        var sees = Sees(actor, "c");
        var found = connection.Query<Stored>($"""
            WITH first AS (
                SELECT c."CommentId" FROM "TaskComments" c WHERE c."TaskId" = @taskId AND c."ParentId" IS NULL AND {sees} AND (@before::int IS NULL OR c."CommentId" < @before)
                    AND (c."RemovedDate" IS NULL OR EXISTS (SELECT 1 FROM "TaskComments" a WHERE a."ParentId" = c."CommentId" AND a."RemovedDate" IS NULL))
                    {(pinned ? "AND c.\"PinnedDate\" IS NOT NULL" : "")}
                ORDER BY c."CommentId" DESC LIMIT @most)
            SELECT {Columns} FROM "TaskComments" c WHERE c."TaskId" = @taskId AND (c."CommentId" IN (SELECT "CommentId" FROM first) OR (c."ParentId" IN (SELECT "CommentId" FROM first) AND c."RemovedDate" IS NULL))
            ORDER BY c."CommentId"
            """, new { taskId, before, most = pinned ? MostPinned : OnePage }).ToList();
        return Shown(connection, actor, taskId, found);
    }

    /// <summary>One comment for the page that just wrote it, or for a link to it.</summary>
    public TaskComment One(IDbConnection connection, TaskActor actor, int commentId)
    {
        var comment = Find(connection, actor, commentId, "");
        return Shown(connection, actor, comment.TaskId, [comment])[0];
    }

    /// <summary>What a comment said before it was changed, the newest first. Everybody who reads the comment may read that.</summary>
    public IReadOnlyList<CommentVersion> Versions(IDbConnection connection, TaskActor actor, int commentId)
    {
        Find(connection, actor, commentId, "");
        return [.. connection.Query<OldVersion>("""SELECT "Version", "Html", "WrittenDate" FROM "TaskCommentVersions" WHERE "CommentId" = @commentId ORDER BY "Version" DESC""", new { commentId })
            .Select(one => new CommentVersion(one.Version, one.Html, Utc(one.WrittenDate)))];
    }

    private sealed class OldVersion
    {
        public int Version { get; set; }
        public string Html { get; set; } = "";
        public DateTime WrittenDate { get; set; }
    }

    /// <summary>The tasks that these texts name, as far as the reader sees them. The text itself never holds a title.</summary>
    public static IReadOnlyList<NamedTask> TasksIn(IDbConnection connection, TaskActor actor, IEnumerable<string?> htmls)
    {
        var ids = htmls.SelectMany(html => Number().Matches(html ?? "").Select(match => int.Parse(match.Groups[1].Value, CultureInfo.InvariantCulture))).Distinct().Take(MostNamedTasks).ToArray();
        return ids.Length == 0 ? [] : [.. connection.Query<Named>($"""SELECT t."TaskId", t."Title", t."State" FROM "Tasks" t WHERE t."TaskId" = ANY(@ids) AND {TaskAccess.SeesTask(actor, "t")} ORDER BY t."TaskId" """, new { ids })
            .Select(one => new NamedTask(one.TaskId, one.Title, one.State))];
    }

    private sealed class Named
    {
        public int TaskId { get; set; }
        public string Title { get; set; } = "";
        public string State { get; set; } = "";
    }

    /// <summary>How many comments there are for this reader, how many are new, and how far they had read.</summary>
    public CommentCounts Count(IDbConnection connection, TaskActor actor, int taskId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        desk.Seen(connection, actor, taskId, null);
        return connection.Query<CommentCounts>($"""
            SELECT {CountOf(actor, "@taskId")} AS "Comments", {NewOf(actor, "@taskId")} AS "New", (SELECT r."CommentId" FROM "TaskReads" r WHERE r."UserId" = @me AND r."TaskId" = @taskId) AS "ReadTo"
            """, new { taskId, me = actor.UserId }).Single();
    }

    /// <summary>The person has seen everything up to this comment. It never goes back.</summary>
    public void MarkRead(IDbConnection connection, TaskActor actor, int commentId) => Remember(connection, actor, Find(connection, actor, commentId, "").TaskId, commentId);

    /// <summary>Who can be named in a comment on this task: whoever sees it, and for an internal note also has the right for those.</summary>
    public IReadOnlyList<int> Audience(IDbConnection connection, TaskActor actor, int taskId, bool isInternal)
    {
        ArgumentNullException.ThrowIfNull(actor);
        var seeing = TaskAccess.WhoSees(connection, actor.CompanyId, taskId, people.PeopleWith(connection, TaskPermissions.View), people.PeopleWith(connection, TaskPermissions.All));
        return isInternal ? [.. seeing.Intersect(people.PeopleWith(connection, TaskCommentPermissions.Internal))] : seeing;
    }

    private static List<TaskComment> Shown(IDbConnection connection, TaskActor actor, int taskId, List<Stored> found)
    {
        var ids = found.Select(one => one.CommentId).ToArray();
        var names = TaskDesk.NamesOf(connection, found.Select(one => one.UserId));
        var mentions = connection.Query<Pair>("""SELECT "CommentId", "UserId" FROM "TaskCommentMentions" WHERE "CommentId" = ANY(@ids) ORDER BY "UserId" """, new { ids }).ToLookup(one => one.CommentId, one => one.UserId);
        var reactions = connection.Query<Pair>("""
            SELECT r."CommentId", r."UserId", r."Reaction", u."DisplayName" AS "Name" FROM "TaskCommentReactions" r JOIN "Users" u USING ("UserId") WHERE r."CommentId" = ANY(@ids) ORDER BY u."DisplayName", u."UserId"
            """, new { ids }).ToLookup(one => one.CommentId);
        var attached = TaskFiles.OfComments(connection, actor, taskId, ids).ToLookup(file => file.CommentId!.Value);
        var rights = TaskAccess.RightsTo(connection, actor, [taskId])[taskId];
        var writes = actor.Has(TaskCommentPermissions.Write) && IsOpen(connection, taskId);
        return [.. found.Select(one => new TaskComment
        {
            CommentId = one.CommentId, TaskId = one.TaskId, ParentId = one.ParentId, UserId = one.UserId, UserName = names.GetValueOrDefault(Text(one.UserId), ""), ByRule = one.ByRule, IsInternal = one.IsInternal,
            Html = one.Html, InsertDate = Utc(one.InsertDate), EditedDate = Utc(one.EditedDate), RemovedDate = Utc(one.RemovedDate), PinnedDate = Utc(one.PinnedDate), Version = one.Version,
            Mentions = [.. mentions[one.CommentId]], Files = [.. attached[one.CommentId]],
            Reactions = [.. reactions[one.CommentId].GroupBy(pair => pair.Reaction, StringComparer.Ordinal).OrderBy(group => Array.IndexOf(order, group.Key))
                .Select(group => new CommentReactions(group.Key, [.. group.Select(pair => pair.Name)], group.Any(pair => pair.UserId == actor.UserId)))],
            MayEdit = writes && one.RemovedDate is null && one.UserId == actor.UserId && !one.ByRule,
            MayRemove = writes && one.RemovedDate is null && (one.UserId == actor.UserId || rights.MayShare),
        })];
    }

    private static readonly string[] order = [CommentReaction.Agree, CommentReaction.Thanks, CommentReaction.Done, CommentReaction.Seen, CommentReaction.Question];

    private sealed class Pair
    {
        public int CommentId { get; set; }
        public int UserId { get; set; }
        public string Reaction { get; set; } = "";
        public string Name { get; set; } = "";
    }

    /// <summary>The task, when this person may write to it now.</summary>
    private TaskRow Open(IDbConnection connection, TaskActor actor, int taskId)
    {
        var task = desk.Seen(connection, actor, taskId, null);
        if (!actor.Has(TaskCommentPermissions.Write))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        if (task.ArchivedDate is not null)
            throw Refuse("IsArchived", null, TaskRuleTexts.IsArchived);
        return IsOpen(connection, taskId) ? task : throw Refuse("ProjectIsArchived", null, TaskRuleTexts.ProjectIsArchived);
    }

    internal static bool IsOpen(IDbConnection connection, int taskId) => connection.Query<int>("""
        SELECT 1 FROM "Tasks" t LEFT JOIN "Projects" p USING ("ProjectId") WHERE t."TaskId" = @taskId AND t."ArchivedDate" IS NULL AND p."ArchivedDate" IS NULL
        """, new { taskId }).Any();

    private Stored Locked(IDbConnection connection, TaskActor actor, int commentId) => Find(connection, actor, commentId, "FOR UPDATE OF c");

    private Stored Find(IDbConnection connection, TaskActor actor, int commentId, string locking)
    {
        ArgumentNullException.ThrowIfNull(actor);
        return connection.Query<Stored>($"""
            SELECT {Columns} FROM "TaskComments" c JOIN "Tasks" t USING ("TaskId") WHERE c."CommentId" = @commentId AND {Sees(actor, "c")} AND {TaskAccess.SeesTask(actor, "t")} {locking}
            """, new { commentId }).FirstOrDefault() ?? throw Refuse("EntityNotFound", null, TaskCommentTexts.NoSuchComment);
    }

    private (string Html, string? Text) Cleaned(string? html, bool isEmptyAllowed)
    {
        if (html?.Length > LongestHtml)
            throw Refuse("TextNeeded", nameof(CommentWish.Html), TaskCommentTexts.TextNeeded, LongestText);
        var clean = RichText.Clean(html);
        var text = RichText.TextOf(clean);
        // A comment may be only a file. Empty words, and not none: those mean that it was removed.
        return (text is null && !isEmptyAllowed) || text?.Length > LongestText ? throw Refuse("TextNeeded", nameof(CommentWish.Html), TaskCommentTexts.TextNeeded, LongestText) : (clean ?? "", text);
    }

    /// <summary>Somebody who was named before and has left since stays named, and is told nothing.</summary>
    private List<int> Mentionable(IDbConnection connection, TaskActor actor, TaskRow task, IEnumerable<int>? wished, List<int> before, bool isInternal)
    {
        var ids = (wished ?? []).Distinct().ToList();
        if (ids.Count > MostMentions)
            throw Refuse("TooManyMentions", nameof(CommentWish.Mentions), TaskCommentTexts.TooManyMentions, MostMentions);
        var added = ids.Except(before).ToList();
        if (added.Count == 0)
            return ids;
        var audience = Audience(connection, actor, task.TaskId!.Value, isInternal);
        foreach (var id in added.Except(audience))
            throw Refuse("CannotMention", nameof(CommentWish.Mentions), TaskCommentTexts.CannotMention, TaskDesk.NamesOf(connection, [id]).GetValueOrDefault(Text(id), "؟"));
        return ids;
    }

    private static void WriteMentions(IDbConnection connection, int commentId, List<int> people)
    {
        if (people.Count > 0)
            connection.Execute("""INSERT INTO "TaskCommentMentions" ("CommentId", "UserId") SELECT @commentId, unnest(@people) ON CONFLICT DO NOTHING""", new { commentId, people = people.ToArray() });
    }

    private void Remember(IDbConnection connection, TaskActor actor, int taskId, int commentId) => connection.Execute("""
        INSERT INTO "TaskReads" ("TaskId", "UserId", "CommentId", "ReadDate") VALUES (@taskId, @me, @commentId, @now)
        ON CONFLICT ("UserId", "TaskId") DO UPDATE SET "CommentId" = greatest("TaskReads"."CommentId", excluded."CommentId"), "ReadDate" = excluded."ReadDate"
        """, new { taskId, me = actor.UserId, commentId, now = clock.GetUtcNow() });

    private void Tell(IUnitOfWork uow, TaskActor actor, TaskRow task, int commentId, List<int> mentioned, bool isNew)
    {
        if (all.Length == 0)
            return;
        var comment = One(uow.Connection, actor, commentId);
        foreach (var listener in all)
            listener.Said(uow, actor, task, comment, mentioned, isNew);
    }

    /// <summary>The audit log says at the task who wrote, changed or removed a comment, and never the words.</summary>
    private void Log(IDbConnection connection, TaskRow task, string field) =>
        log.Write(connection, AuditActions.Update, task.GetFields().RowIdentifier, task.TaskId!.Value, task.Visibility == TaskVisibility.Private ? $"T-{task.TaskId}" : task.Title, [new() { Field = field, Type = FieldChange.Secret }]);

    private static string Text(int number) => number.ToString(CultureInfo.InvariantCulture);
    internal static DateTime Utc(DateTime time) => time.Kind == DateTimeKind.Local ? time.ToUniversalTime() : DateTime.SpecifyKind(time, DateTimeKind.Utc);
    internal static DateTime? Utc(DateTime? time) => time is { } moment ? Utc(moment) : null;

    private ValidationError Refuse(string code, string? field, LocalText text, params object[] parts) => new(code, field, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));

    [GeneratedRegex(@"(?<![A-Za-z0-9_-])T-([0-9]{1,9})(?![A-Za-z0-9_])")]
    private static partial Regex Number();
}

public sealed class CommentCounts : ServiceResponse
{
    public int Comments { get; set; }
    public int New { get; set; }
    /// <summary>The last comment that the reader had seen. Null when they never looked.</summary>
    public int? ReadTo { get; set; }
}
