using System.Security.Claims;

namespace Lozema.AspNetCore.Files;

/// <summary>One folder or file. Its name is only shown: the bytes are never found by it.</summary>
/// <param name="Folder">The folder it stands in. Null at the top.</param>
/// <param name="ContentType">What the server found in the file, never what the browser said. Null for a folder.</param>
public sealed record StoredFile(Guid Id, string Name, Guid? Folder, bool IsFolder, long Size, string? ContentType, DateTimeOffset ChangedAt, string? ChangedBy);

/// <summary>What became of a change.</summary>
public enum FileChange
{
    Done,
    /// <summary>It, or the folder it should go to, is not there any more.</summary>
    Missing,
    /// <summary>The folder has something with this name. Upper and lower case count as the same.</summary>
    NameTaken,
    /// <summary>A folder cannot go into itself or into a folder below it.</summary>
    Inside,
    /// <summary>The folder got something new after the rights were asked. Ask them again.</summary>
    Changed,
    /// <summary>No room is left.</summary>
    Full,
}

/// <summary>
/// Where folders and files are kept: <see cref="DiskFileStore"/>, or a database and an object store of your own. Each change is one step:
/// two people who give the same name at the same moment do not both succeed. Rights are not its concern.
/// </summary>
public interface IFileStore
{
    Task<StoredFile?> FindAsync(Guid id, CancellationToken cancel);
    /// <summary>What stands directly in a folder. Null is the top.</summary>
    Task<IReadOnlyList<StoredFile>> ListAsync(Guid? folder, CancellationToken cancel);
    /// <param name="entry">The new folder or file.</param>
    /// <param name="content">Null for a folder.</param>
    /// <param name="cancel">Ends it. Nothing is kept then.</param>
    Task<FileChange> AddAsync(StoredFile entry, Stream? content, CancellationToken cancel);
    Task<FileChange> RenameAsync(Guid id, string name, string? changedBy, CancellationToken cancel);
    Task<FileChange> MoveAsync(Guid id, Guid? folder, CancellationToken cancel);
    /// <summary>Deletes exactly these, all or none. <see cref="FileChange.Changed"/> when one of them is a folder with something that is not named.</summary>
    Task<FileChange> RemoveAsync(IReadOnlySet<Guid> ids, CancellationToken cancel);
    /// <summary>The bytes, as a stream that can seek. Null when they are gone.</summary>
    Task<Stream?> ReadAsync(Guid id, CancellationToken cancel);
}

public enum FileRight
{
    /// <summary>Knows that it is there. Asked for each folder above it too: whoever does not see a folder sees nothing in it.</summary>
    See,
    /// <summary>Reads what is in a file, by looking at it or by saving it.</summary>
    Download,
    /// <summary>Puts files into this folder, new ones and moved ones.</summary>
    AddFiles,
    /// <summary>Puts folders into this folder, new ones and moved ones.</summary>
    AddFolders,
    Rename,
    Move,
    /// <summary>Asked for a folder and for everything in it.</summary>
    Delete,
}

/// <summary>Who may do what. An application has to register one: there is no answer that is right for all, and without it nothing starts.</summary>
public interface IFileRights
{
    /// <param name="user">Always somebody who is signed in.</param>
    /// <param name="right">What they want to do.</param>
    /// <param name="entry">The folder or file. Null is the top, which is a folder too.</param>
    /// <param name="cancel">The request ended.</param>
    ValueTask<bool> MayAsync(ClaimsPrincipal user, FileRight right, StoredFile? entry, CancellationToken cancel);
}

public sealed class LozemaFileOptions
{
    /// <summary>The largest file, in bytes.</summary>
    public long MaxSize { get; set; } = 25 * 1024 * 1024;

    /// <summary>The endings that are taken. Each has to be one of <see cref="FileContent.Endings"/>.</summary>
    public ISet<string> Endings { get; } = new HashSet<string>(FileContent.Endings, StringComparer.OrdinalIgnoreCase);

    /// <summary>A further look at each new file, such as a virus scanner. False refuses it. When it fails, the file is not kept either.</summary>
    public Func<Stream, string, CancellationToken, Task<bool>>? IsSafe { get; set; }

    /// <summary>The name that others see beside a change.</summary>
    public Func<ClaimsPrincipal, string?> NameOf { get; set; } = user => user?.Identity?.Name;
}
