using System.Data;

namespace Lozema.Admin.Marks;

/// <summary>A kind of record that people can flag and keep as a favorite. Register it with <c>AddSingleton&lt;IMarkSubject, …&gt;</c>.</summary>
public interface IMarkSubject
{
    /// <summary>Stored, so it never changes.</summary>
    string Key { get; }

    /// <summary>The right that opens records of this kind.</summary>
    string ViewRight { get; }

    /// <summary>Whether the record is there and this person may open it.</summary>
    bool Sees(IDbConnection connection, int userId, int id);
}
