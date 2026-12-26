using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Files;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>A file of a task without its bytes.</summary>
public sealed class TaskFile
{
    public int FileId { get; set; }
    public int TaskId { get; set; }
    public int? CommentId { get; set; }
    public bool IsInternal { get; set; }
    public string Name { get; set; } = "";
    public string ContentType { get; set; } = "";
    /// <summary>In bytes.</summary>
    public int Size { get; set; }
    public int? Width { get; set; }
    public int? Height { get; set; }
    public DateTime InsertDate { get; set; }
    public int InsertUserId { get; set; }
    public string SenderName { get; set; } = "";
    /// <summary>For the history of the files: a removed one is a name without bytes.</summary>
    public DateTime? RemovedDate { get; set; }
    public string? RemoverName { get; set; }
    /// <summary>Whether <c>/tasks/files/{id}/view</c> shows it.</summary>
    public bool CanShow { get; set; }
    public bool MayRemove { get; set; }
}

public sealed class TaskFileLimits : ServiceResponse
{
    public const int LargestAllowed = 50, MostAllowed = 500;

    public int LargestMegabytes { get; set; } = 20;
    public int MostFiles { get; set; } = 100;
    public IReadOnlyList<string> Kinds { get; set; } = [FileKind.Picture, FileKind.Pdf, FileKind.Office, FileKind.Text, FileKind.Archive, FileKind.Media];
    /// <summary>The endings of the names, for the field that chooses files.</summary>
    public IReadOnlyList<string> Endings => [.. Kinds.SelectMany(kind => KnownFile.Endings.GetValueOrDefault(kind) ?? [])];
}

/// <summary>
/// TM-09.2. The files of tasks and of their comments. A file is as closed as what it belongs to: every reading asks <see cref="TaskAccess"/>
/// again, and a file of an internal note also needs the right for those.
/// </summary>
public sealed partial class TaskFiles(TaskDesk desk, TaskEvents events, AuditLog log, IFileScanner scanner, ILogger<TaskFiles> journal, ITextLocalizer texts, TimeProvider clock)
{
    private static readonly TimeSpan DraftsStay = TimeSpan.FromDays(1);

    private const string Columns = """
        f."FileId", f."TaskId", f."CommentId", f."IsInternal", f."Name", f."ContentType", f."Size", f."Width", f."Height", f."InsertDate", f."InsertUserId", s."DisplayName" AS "SenderName", f."RemovedDate",
        (SELECT r."DisplayName" FROM "Users" r WHERE r."UserId" = f."RemovedUserId") AS "RemoverName"
        """;

    /// <summary>Which files of a task that the actor sees are open to them.</summary>
    private static string Sees(TaskActor actor, string alias) => $"""({TaskComments.Sees(actor, alias)} AND (NOT {alias}."IsDraft" OR {alias}."InsertUserId" = {actor.UserId}))""";

    /// <summary>The number of files of a task, for a list of tasks.</summary>
    /// <param name="task">An expression with the key of the task.</param>
    internal static string CountOf(TaskActor actor, string task) =>
        $"""(SELECT count(*)::int FROM "TaskFiles" xf WHERE xf."TaskId" = {task} AND xf."RemovedDate" IS NULL AND NOT xf."IsDraft" AND {TaskComments.Sees(actor, "xf")})""";

    /// <param name="isDraft">Sent while a comment is being written. <see cref="Attach"/> puts it to the comment; without one it goes away after a day.</param>
    public TaskFile Add(IUnitOfWork uow, TaskActor actor, int taskId, string? fileName, byte[] content, bool isDraft)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(content);
        var connection = uow.Connection;
        var task = Writable(connection, actor, taskId);
        var limits = LimitsOf(connection, actor.CompanyId);
        if (content.Length == 0)
            throw Refuse("FileEmpty", TaskCommentTexts.FileEmpty);
        if (content.Length > limits.LargestMegabytes * 1_048_576)
            throw Refuse("FileTooLarge", TaskCommentTexts.FileTooLarge, limits.LargestMegabytes);
        var name = NameOf(fileName);
        if (KnownFile.Read(name, content) is not { } known || !limits.Kinds.Contains(known.Kind))
        {
            var kinds = EnumNames.Of(typeof(FileKind), texts);
            throw Refuse("WrongKind", TaskCommentTexts.WrongKind, string.Join(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar" ? "، " : ", ", limits.Kinds.Select(kind => kinds[kind])));
        }
        MustBeClean(known, content);
        connection.Execute("""DELETE FROM "TaskFiles" WHERE "IsDraft" AND "InsertDate" < @old""", new { old = clock.GetUtcNow() - DraftsStay });
        // One after the other, or two at once could pass the limit together.
        connection.Execute("""SELECT 1 FROM "Tasks" WHERE "TaskId" = @taskId FOR NO KEY UPDATE""", new { taskId });
        if (connection.Query<int>("""SELECT count(*)::int FROM "TaskFiles" WHERE "TaskId" = @taskId AND "RemovedDate" IS NULL""", new { taskId }).Single() >= limits.MostFiles)
            throw Refuse("TooManyFiles", TaskCommentTexts.TooManyFiles, limits.MostFiles);
        var id = connection.Query<int>("""
            INSERT INTO "TaskFiles" ("TaskId", "IsDraft", "Name", "ContentType", "Size", "Width", "Height", "InsertDate", "InsertUserId")
            VALUES (@taskId, @isDraft, @name, @ContentType, @size, @Width, @Height, @now, @user) RETURNING "FileId"
            """, new { taskId, isDraft, name, known.ContentType, size = content.Length, known.Width, known.Height, now = clock.GetUtcNow(), user = actor.UserId }).Single();
        connection.Execute("""INSERT INTO "TaskFileContents" ("FileId", "Content") VALUES (@id, @content)""", new { id, content });
        if (!isDraft)
        {
            Log(connection, task, name, isAdded: true, isSecret: false);
            events.Tell(uow, actor, task, [(TaskCommentEvents.FileAdded, new() { To = Text(id) })]);
        }
        return Query(connection, actor, """f."FileId" = @id""", new { id }).Single();
    }

    /// <summary>A picture was read by its content. Everything else is checked by the scanner of the server, and refused while there is none or it is silent.</summary>
    private void MustBeClean(KnownFile known, byte[] content)
    {
        if (known.Kind == FileKind.Picture)
            return;
        if (!scanner.IsOn)
            throw Refuse("NoScanner", TaskCommentTexts.NoScanner);
        ScanResult result;
        try
        {
            result = scanner.Scan(content);
        }
        catch (IOException exception)
        {
            LogSilent(journal, exception);
            throw Refuse("ScannerSilent", TaskCommentTexts.ScannerSilent);
        }
        if (result.Found is { } virus)
        {
            LogVirus(journal, virus);
            throw Refuse("Virus", TaskCommentTexts.Virus);
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "A file was refused, because the file scanner did not check it.")]
    private static partial void LogSilent(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "A file was refused, because the file scanner found {Virus}.")]
    private static partial void LogVirus(ILogger logger, string virus);

    /// <summary>Removes the bytes for good. The name stays in the history of the files.</summary>
    public void Remove(IUnitOfWork uow, TaskActor actor, int fileId)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        var connection = uow.Connection;
        var file = Seen(connection, actor, fileId);
        var task = Writable(connection, actor, file.TaskId);
        if (file.InsertUserId != actor.UserId && !TaskAccess.RightsTo(connection, actor, [file.TaskId])[file.TaskId].MayEdit)
            throw Refuse("AccessDenied", TaskCommentTexts.OnlySender);
        // A draft that nobody else ever saw leaves nothing behind.
        if (connection.Execute("""DELETE FROM "TaskFiles" WHERE "FileId" = @fileId AND "IsDraft" """, new { fileId }) == 0)
            Remove(uow, actor, task, [file]);
    }

    /// <summary>What <paramref name="actor"/> sees of the files of a task, the newest first.</summary>
    /// <param name="withRemoved">Also those that were removed, for the history.</param>
    public IReadOnlyList<TaskFile> OfTask(IDbConnection connection, TaskActor actor, int taskId, bool withRemoved)
    {
        ArgumentNullException.ThrowIfNull(actor);
        desk.Seen(connection, actor, taskId, null);
        var files = Query(connection, actor, $"""f."TaskId" = @taskId AND NOT f."IsDraft" {(withRemoved ? "" : """AND f."RemovedDate" IS NULL""")}""", new { taskId });
        var mayRemove = actor.Has(TaskCommentPermissions.Write) && TaskComments.IsOpen(connection, taskId);
        var mayEdit = mayRemove && TaskAccess.RightsTo(connection, actor, [taskId])[taskId].MayEdit;
        foreach (var file in files)
            file.MayRemove = file.RemovedDate is null && (mayEdit || (mayRemove && file.InsertUserId == actor.UserId));
        return files;
    }

    /// <summary>The file for whoever may see it at this moment, or null. Whoever asks cannot tell a closed file from one that is not there.</summary>
    public (TaskFile File, byte[] Content)? Open(IDbConnection connection, TaskActor actor, int fileId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        if (Query(connection, actor, """f."FileId" = @fileId AND f."RemovedDate" IS NULL""", new { fileId }).SingleOrDefault() is not { } file)
            return null;
        return connection.Query<byte[]>("""SELECT "Content" FROM "TaskFileContents" WHERE "FileId" = @fileId""", new { fileId }).SingleOrDefault() is { } content ? (file, content) : null;
    }

    public static TaskFileLimits LimitsOf(IDbConnection connection, int companyId) =>
        connection.Query<StoredLimits>("""SELECT "LargestMegabytes", "MostFiles", "Kinds"::text[] AS "Kinds" FROM "TaskFileSettings" WHERE "CompanyId" = @companyId""", new { companyId }).SingleOrDefault() is { } own
            ? new() { LargestMegabytes = own.LargestMegabytes, MostFiles = own.MostFiles, Kinds = own.Kinds } : new();

    private sealed class StoredLimits
    {
        public int LargestMegabytes { get; set; }
        public int MostFiles { get; set; }
        public string[] Kinds { get; set; } = [];
    }

    /// <summary>Holds for new files. Those that are there stay.</summary>
    public void SetLimits(IDbConnection connection, TaskActor actor, int largestMegabytes, int mostFiles, IReadOnlyCollection<string>? kinds)
    {
        ArgumentNullException.ThrowIfNull(actor);
        if (!actor.Has(TaskPermissions.Settings))
            throw Refuse("AccessDenied", TaskRuleTexts.NoRight);
        var known = StringEnum.GetValues<FileKind>().Where(kind => kinds?.Contains(kind) == true).ToArray();
        if (largestMegabytes is < 1 or > TaskFileLimits.LargestAllowed || mostFiles is < 1 or > TaskFileLimits.MostAllowed || known.Length == 0 || known.Length != kinds!.Distinct().Count())
            throw Refuse("WrongLimits", TaskCommentTexts.WrongLimits, TaskFileLimits.LargestAllowed, TaskFileLimits.MostAllowed);
        var before = LimitsOf(connection, actor.CompanyId);
        connection.Execute("""
            INSERT INTO "TaskFileSettings" ("CompanyId", "LargestMegabytes", "MostFiles", "Kinds") VALUES (@CompanyId, @largestMegabytes, @mostFiles, @known)
            ON CONFLICT ("CompanyId") DO UPDATE SET "LargestMegabytes" = excluded."LargestMegabytes", "MostFiles" = excluded."MostFiles", "Kinds" = excluded."Kinds"
            """, new { actor.CompanyId, largestMegabytes, mostFiles, known });
        var names = EnumNames.Of(typeof(FileKind), texts);
        log.Write(connection, AuditActions.Update, Settings.CompanyRow.Fields.RowIdentifier, actor.CompanyId, null, new List<FieldChange>
        {
            new() { Field = nameof(AuditFieldTexts.LargestFile), Type = FieldChange.Number, Old = before.LargestMegabytes, New = largestMegabytes },
            new() { Field = nameof(AuditFieldTexts.MostFiles), Type = FieldChange.Number, Old = before.MostFiles, New = mostFiles },
            new() { Field = nameof(AuditFieldTexts.FileKinds), Old = string.Join(" | ", before.Kinds.Select(kind => names[kind])), New = string.Join(" | ", known.Select(kind => names[kind])) },
        }.Where(change => !Equals(change.Old, change.New)));
    }

    /// <summary>Puts the drafts of the writer to their new comment.</summary>
    internal void Attach(IUnitOfWork uow, TaskActor actor, TaskRow task, int commentId, bool isInternal, IReadOnlyCollection<int>? fileIds)
    {
        if (fileIds is not { Count: > 0 })
            return;
        var ids = fileIds.Distinct().ToArray();
        var names = uow.Connection.Query<string>("""
            UPDATE "TaskFiles" SET "IsDraft" = false, "CommentId" = @commentId, "IsInternal" = @isInternal WHERE "FileId" = ANY(@ids) AND "TaskId" = @task AND "IsDraft" AND "InsertUserId" = @user RETURNING "Name"
            """, new { ids, commentId, isInternal, task = task.TaskId, user = actor.UserId }).ToList();
        if (names.Count != ids.Length)
            throw Refuse("NoSuchFile", TaskCommentTexts.NoSuchFile);
        foreach (var name in names)
            Log(uow.Connection, task, name, isAdded: true, isInternal);
        if (!isInternal)
            events.Tell(uow, actor, task, ids.Select(id => (TaskCommentEvents.FileAdded, new TaskEventData { To = Text(id) })));
    }

    internal static bool HasAny(IDbConnection connection, int commentId) => connection.Query<int>("""SELECT 1 FROM "TaskFiles" WHERE "CommentId" = @commentId AND "RemovedDate" IS NULL LIMIT 1""", new { commentId }).Any();

    /// <summary>The files of a comment go with it.</summary>
    internal void RemoveWith(IUnitOfWork uow, TaskActor actor, TaskRow task, int commentId) =>
        Remove(uow, actor, task, Query(uow.Connection, actor, """f."CommentId" = @commentId AND f."RemovedDate" IS NULL""", new { commentId }));

    internal static List<TaskFile> OfComments(IDbConnection connection, TaskActor actor, int taskId, int[] commentIds) =>
        commentIds.Length == 0 ? [] : Query(connection, actor, """f."TaskId" = @taskId AND f."CommentId" = ANY(@commentIds) AND f."RemovedDate" IS NULL""", new { taskId, commentIds });

    private void Remove(IUnitOfWork uow, TaskActor actor, TaskRow task, IReadOnlyCollection<TaskFile> files)
    {
        foreach (var file in files)
        {
            if (uow.Connection.Execute("""UPDATE "TaskFiles" SET "RemovedDate" = @now, "RemovedUserId" = @user WHERE "FileId" = @FileId AND "RemovedDate" IS NULL""", new { file.FileId, now = clock.GetUtcNow(), user = actor.UserId }) == 0)
                continue;
            uow.Connection.Execute("""DELETE FROM "TaskFileContents" WHERE "FileId" = @FileId""", new { file.FileId });
            Log(uow.Connection, task, file.Name, isAdded: false, file.IsInternal);
            if (!file.IsInternal)
                events.Tell(uow, actor, task, [(TaskCommentEvents.FileRemoved, new() { To = Text(file.FileId) })]);
        }
    }

    private TaskFile Seen(IDbConnection connection, TaskActor actor, int fileId) =>
        Query(connection, actor, """f."FileId" = @fileId AND f."RemovedDate" IS NULL""", new { fileId }).SingleOrDefault() ?? throw Refuse("EntityNotFound", TaskCommentTexts.NoSuchFile);

    private static List<TaskFile> Query(IDbConnection connection, TaskActor actor, string which, object values)
    {
        var files = connection.Query<TaskFile>($"""
            SELECT {Columns} FROM "TaskFiles" f JOIN "Users" s ON s."UserId" = f."InsertUserId" JOIN "Tasks" t ON t."TaskId" = f."TaskId"
            WHERE {which} AND {Sees(actor, "f")} AND {TaskAccess.SeesTask(actor, "t")} ORDER BY f."FileId" DESC
            """, values).ToList();
        foreach (var file in files)
        {
            file.CanShow = file.RemovedDate is null && KnownFile.CanShow(file.ContentType);
            file.InsertDate = TaskComments.Utc(file.InsertDate);
            file.RemovedDate = TaskComments.Utc(file.RemovedDate);
        }
        return files;
    }

    /// <summary>The task, when this person may put something to it now.</summary>
    private TaskRow Writable(IDbConnection connection, TaskActor actor, int taskId)
    {
        var task = desk.Seen(connection, actor, taskId, null);
        return !actor.Has(TaskCommentPermissions.Write) ? throw Refuse("AccessDenied", TaskRuleTexts.NoRight)
            : task.ArchivedDate is not null ? throw Refuse("IsArchived", TaskRuleTexts.IsArchived)
            : !TaskComments.IsOpen(connection, taskId) ? throw Refuse("ProjectIsArchived", TaskRuleTexts.ProjectIsArchived) : task;
    }

    /// <summary>The name of a file can say as much as its words, so it stays out of the log wherever the task or the note is closed.</summary>
    private void Log(IDbConnection connection, TaskRow task, string name, bool isAdded, bool isSecret)
    {
        var isPrivate = task.Visibility == TaskVisibility.Private;
        log.Write(connection, AuditActions.Update, task.GetFields().RowIdentifier, task.TaskId!.Value, isPrivate ? $"T-{task.TaskId}" : task.Title,
            [isPrivate || isSecret ? new() { Field = nameof(AuditFieldTexts.AttachedFiles), Type = FieldChange.Secret } : new() { Field = nameof(AuditFieldTexts.AttachedFiles), Old = isAdded ? null : name, New = isAdded ? name : null }]);
    }

    /// <summary>Without folders, and without signs that would let "invoice\u202Efdp.exe" look like something else.</summary>
    private static string NameOf(string? fileName)
    {
        var name = string.Concat((fileName ?? "").Split('/', '\\')[^1].Where(letter => !char.IsControl(letter) && char.GetUnicodeCategory(letter) is not System.Globalization.UnicodeCategory.Format)).Trim();
        if (name.Length <= 200)
            return name.Length == 0 ? "—" : name;
        var ending = Path.GetExtension(name) is { Length: < 10 } kept ? kept : "";
        return name[..(200 - ending.Length)] + ending;
    }

    private static string Text(int number) => number.ToString(CultureInfo.InvariantCulture);

    private ValidationError Refuse(string code, LocalText text, params object[] parts) => new(code, null, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}
