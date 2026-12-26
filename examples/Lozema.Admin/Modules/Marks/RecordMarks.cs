using System.Data;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Marks;

/// <summary>What a person can put on a record. The component of the library uses the same words.</summary>
public static class MarkKinds
{
    public const string Flag = "flag";
    public const string Favorite = "favorite";
}

public sealed class RecordMarkRequest : ServiceRequest
{
    public string? Subject { get; set; }
    public int Id { get; set; }
    public string? Kind { get; set; }
    public bool On { get; set; }
}

/// <summary>CX-10. The flags and favorites of each person. Nobody sees those of others, and they change nothing on the record.</summary>
public sealed class RecordMarks(IEnumerable<IMarkSubject> subjects, IPermissionService permissions, ITextLocalizer texts)
{
    /// <summary>For each person, subject and kind, so that nobody can fill the database.</summary>
    public const int Most = 1000;

    private readonly Dictionary<string, IMarkSubject> all = subjects.ToDictionary(one => one.Key, StringComparer.Ordinal);

    public void Set(IDbConnection connection, int userId, RecordMarkRequest? request)
    {
        // A subject that nobody knows is refused in the same way as one without the right.
        if (request?.Subject is not { } subject || !all.TryGetValue(subject, out var about))
            throw new ValidationError("AccessDenied", "Subject", "These records have no marks.");
        permissions.ValidatePermission(about.ViewRight, texts);
        if (request.Kind is not (MarkKinds.Flag or MarkKinds.Favorite))
            throw new ValidationError("WrongValue", "Kind", "Kind is flag or favorite.");
        var (id, kind) = (request.Id, request.Kind);
        if (!about.Sees(connection, userId, id))
            throw new ValidationError("EntityNotFound", null, RecordMarkTexts.Gone.ToString(texts));
        if (!request.On)
        {
            connection.Execute("""DELETE FROM "RecordMarks" WHERE "UserId" = @userId AND "Subject" = @subject AND "Kind" = @kind AND "SubjectId" = @id""", new { userId, subject, kind, id });
            return;
        }

        if (connection.Query<int>("""SELECT count(*) FROM "RecordMarks" WHERE "UserId" = @userId AND "Subject" = @subject AND "Kind" = @kind AND "SubjectId" <> @id""", new { userId, subject, kind, id }).Single() >= Most)
            throw new ValidationError("TooMany", null, string.Format(CultureInfo.CurrentCulture, RecordMarkTexts.TooMany.ToString(texts), Most));
        connection.Execute("""INSERT INTO "RecordMarks" ("UserId", "Subject", "Kind", "SubjectId") VALUES (@userId, @subject, @kind, @id) ON CONFLICT DO NOTHING""", new { userId, subject, kind, id });
    }

    /// <summary>The marks of this person on these records, such as those of a page. Records without one are missing.</summary>
    public static async Task<ILookup<int, string>> OfAsync(IDbConnection connection, int userId, string subject, IReadOnlyCollection<int> ids, CancellationToken cancellationToken = default) =>
        (ids is { Count: > 0 }
            ? await connection.QueryAsync<Mark>("""SELECT "SubjectId", "Kind" FROM "RecordMarks" WHERE "UserId" = @userId AND "Subject" = @subject AND "SubjectId" = ANY(@ids) ORDER BY "Kind" """,
                new { userId, subject, ids = ids.ToArray() }, cancellationToken: cancellationToken)
            : []).ToLookup(mark => mark.SubjectId, mark => mark.Kind);

    /// <summary>In SQL, the keys of all records that this person marked so. It holds nothing that came from outside.</summary>
    public static string Marked(int userId, string subject, string kind) =>
        kind is not (MarkKinds.Flag or MarkKinds.Favorite) || !subject.All(char.IsAsciiLetter) ? throw new ValidationError("WrongValue", "Marks", "Marks is flag or favorite.")
            : $"""SELECT m."SubjectId" FROM "RecordMarks" m WHERE m."UserId" = {userId.ToString(CultureInfo.InvariantCulture)} AND m."Subject" = '{subject}' AND m."Kind" = '{kind}'""";

    /// <summary>For a record that is deleted: its number must not lead to the marks of an older one.</summary>
    public static void Forget(IDbConnection connection, string subject, int id) =>
        connection.Execute("""DELETE FROM "RecordMarks" WHERE "Subject" = @subject AND "SubjectId" = @id""", new { subject, id });

    private sealed class Mark
    {
        public int SubjectId { get; set; }
        public string Kind { get; set; } = "";
    }
}

[Route("Services/Marks/RecordMark/[action]")]
[ConnectionKey("Default"), ServiceAuthorize]
public sealed class RecordMarkEndpoint(RecordMarks marks) : ServiceEndpoint
{
    [HttpPost]
    public ServiceResponse Set(IUnitOfWork uow, RecordMarkRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        marks.Set(uow.Connection, SavedViews.IdOf(User), request);
        return new();
    }
}

[NestedLocalTexts(Prefix = "Site.RecordMarks.")]
public static class RecordMarkTexts
{
    public static readonly LocalText Gone = "هذا السجل لم يعد موجودًا أو لا يمكنك فتحه.";
    public static readonly LocalText TooMany = "يمكنك تعليم {0} سجل على الأكثر بهذه العلامة. أزل علامة لا تحتاجها.";
    public static readonly LocalText Label = "العلامات";
    public static readonly LocalText All = "كل المنتجات";
    public static readonly LocalText Favorites = "المفضلة";
    public static readonly LocalText Flagged = "المعلَّمة للمتابعة";
}
