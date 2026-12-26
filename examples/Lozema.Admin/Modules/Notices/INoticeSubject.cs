using System.Data;

namespace Lozema.Admin.Notices;

/// <summary>
/// What notices are about when not everybody may read its name, such as a task. A notice stores only the key, and the name is read with the
/// rights of that moment: whoever can no longer see the thing no longer sees the notice. Register it with <c>AddSingleton&lt;INoticeSubject, …&gt;</c>.
/// </summary>
public interface INoticeSubject
{
    /// <summary>Stored, so it never changes.</summary>
    string Key { get; }

    /// <summary>In SQL, the name of the thing for this person. NULL when it is gone or closed to them.</summary>
    /// <param name="id">An expression with its key.</param>
    string Name(IDbConnection connection, int userId, string id);
}

/// <summary>A notice before it is delivered.</summary>
/// <param name="Subject">With one, <c>{0}</c> in the sentence of the kind is its name, and the values begin at <c>{1}</c>.</param>
public sealed record NoticeWish(string Kind, string? Address, string[] Values, string? Subject = null, int? SubjectId = null);
