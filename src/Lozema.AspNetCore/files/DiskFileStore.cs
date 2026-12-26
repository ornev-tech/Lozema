using System.Text.Json;

namespace Lozema.AspNetCore.Files;

/// <summary>
/// Keeps folders and files in one folder of the server, without a database. The bytes lie under random names, and the names of people only
/// in a list beside them. For one running application: two that share a folder would overwrite each other's list. The folder must not be
/// one that the web server sends out.
/// </summary>
public sealed class DiskFileStore : IFileStore, IDisposable
{
    private readonly string index;
    private readonly string contents;
    private readonly long maxTotalSize;
    private readonly SemaphoreSlim gate = new(1, 1);
    private Dictionary<Guid, StoredFile>? entries;

    /// <param name="folder">The full path. It is made when it is not there.</param>
    /// <param name="maxTotalSize">The bytes of all files together.</param>
    public DiskFileStore(string folder, long maxTotalSize = long.MaxValue)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(folder);
        if (!Path.IsPathFullyQualified(folder))
            throw new ArgumentException("The full path is needed, so that it does not depend on where the application was started.", nameof(folder));
        index = Path.Combine(folder, "index.json");
        contents = Path.Combine(folder, "content");
        this.maxTotalSize = maxTotalSize;
    }

    public Task<StoredFile?> FindAsync(Guid id, CancellationToken cancel) => WithAsync(all => Task.FromResult(all.GetValueOrDefault(id)), cancel);

    public Task<IReadOnlyList<StoredFile>> ListAsync(Guid? folder, CancellationToken cancel) =>
        WithAsync(all => Task.FromResult<IReadOnlyList<StoredFile>>([.. all.Values.Where(entry => entry.Folder == folder)]), cancel);

    public async Task<FileChange> AddAsync(StoredFile entry, Stream? content, CancellationToken cancel)
    {
        ArgumentNullException.ThrowIfNull(entry);
        var place = PlaceOf(entry.Id);
        if (content is not null)
        {
            // The list is read first, because it says whether this folder is in order. The bytes are then written outside the gate, so that a slow file does not hold up the others.
            await WithAsync(_ => Task.FromResult(true), cancel).ConfigureAwait(false);
            try
            {
                await using var file = new FileStream(place, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
                await content.CopyToAsync(file, cancel).ConfigureAwait(false);
            }
            catch
            {
                File.Delete(place);
                throw;
            }
        }
        var result = FileChange.Missing;
        try
        {
            return result = await ChangeAsync(all =>
            {
                if (!IsFolder(all, entry.Folder))
                    return FileChange.Missing;
                if (IsTaken(all, entry.Folder, entry.Name, entry.Id))
                    return FileChange.NameTaken;
                if (all.Values.Sum(one => one.Size) > maxTotalSize - entry.Size)
                    return FileChange.Full;
                all.Add(entry.Id, entry);
                return FileChange.Done;
            }, cancel).ConfigureAwait(false);
        }
        finally
        {
            if (result != FileChange.Done && content is not null)
                File.Delete(place);
        }
    }

    public Task<FileChange> RenameAsync(Guid id, string name, string? changedBy, CancellationToken cancel) => ChangeAsync(all =>
    {
        if (!all.TryGetValue(id, out var entry))
            return FileChange.Missing;
        if (IsTaken(all, entry.Folder, name, id))
            return FileChange.NameTaken;
        all[id] = entry with { Name = name, ChangedAt = DateTimeOffset.UtcNow, ChangedBy = changedBy };
        return FileChange.Done;
    }, cancel);

    public Task<FileChange> MoveAsync(Guid id, Guid? folder, CancellationToken cancel) => ChangeAsync(all =>
    {
        if (!all.TryGetValue(id, out var entry) || !IsFolder(all, folder))
            return FileChange.Missing;
        for (var above = folder; above is { } one; above = all[one].Folder)
            if (one == id)
                return FileChange.Inside;
        if (IsTaken(all, folder, entry.Name, id))
            return FileChange.NameTaken;
        all[id] = entry with { Folder = folder };
        return FileChange.Done;
    }, cancel);

    public async Task<FileChange> RemoveAsync(IReadOnlySet<Guid> ids, CancellationToken cancel)
    {
        ArgumentNullException.ThrowIfNull(ids);
        var result = await ChangeAsync(all =>
        {
            if (!ids.All(all.ContainsKey))
                return FileChange.Missing;
            if (all.Values.Any(entry => entry.Folder is { } folder && ids.Contains(folder) && !ids.Contains(entry.Id)))
                return FileChange.Changed;
            foreach (var id in ids)
                all.Remove(id);
            return FileChange.Done;
        }, cancel).ConfigureAwait(false);
        // The list goes first: should this break off, bytes stay that nobody reaches, never an entry without bytes.
        if (result == FileChange.Done)
            foreach (var id in ids)
                File.Delete(PlaceOf(id));
        return result;
    }

    public Task<Stream?> ReadAsync(Guid id, CancellationToken cancel)
    {
        try
        {
            return Task.FromResult<Stream?>(new FileStream(PlaceOf(id), FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete, 81920, useAsync: true));
        }
        catch (Exception problem) when (problem is FileNotFoundException or DirectoryNotFoundException)
        {
            return Task.FromResult<Stream?>(null);
        }
    }

    public void Dispose() => gate.Dispose();

    private string PlaceOf(Guid id) => Path.Combine(contents, id.ToString("N"));
    private static bool IsFolder(Dictionary<Guid, StoredFile> all, Guid? folder) => folder is not { } id || all.GetValueOrDefault(id) is { IsFolder: true };
    private static bool IsTaken(Dictionary<Guid, StoredFile> all, Guid? folder, string name, Guid except) =>
        all.Values.Any(entry => entry.Folder == folder && entry.Id != except && string.Equals(entry.Name, name, StringComparison.OrdinalIgnoreCase));

    /// <summary>A change is made on a copy, and counts only once it is on the disk.</summary>
    private Task<FileChange> ChangeAsync(Func<Dictionary<Guid, StoredFile>, FileChange> change, CancellationToken cancel) => WithAsync(async all =>
    {
        var next = new Dictionary<Guid, StoredFile>(all);
        var result = change(next);
        if (result != FileChange.Done)
            return result;
        await SaveAsync(next, cancel).ConfigureAwait(false);
        entries = next;
        return result;
    }, cancel);

    /// <summary>Written beside the old list and then put in its place, so that there is always a whole one.</summary>
    private async Task SaveAsync(Dictionary<Guid, StoredFile> all, CancellationToken cancel)
    {
        var draft = index + ".new";
        await using (var file = new FileStream(draft, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true))
        {
            await JsonSerializer.SerializeAsync(file, all.Values, cancellationToken: cancel).ConfigureAwait(false);
            file.Flush(flushToDisk: true);
        }
        File.Move(draft, index, overwrite: true);
    }

    private async Task<T> WithAsync<T>(Func<Dictionary<Guid, StoredFile>, Task<T>> use, CancellationToken cancel)
    {
        await gate.WaitAsync(cancel).ConfigureAwait(false);
        try
        {
            entries ??= await LoadAsync(cancel).ConfigureAwait(false);
            return await use(entries).ConfigureAwait(false);
        }
        finally
        {
            gate.Release();
        }
    }

    private async Task<Dictionary<Guid, StoredFile>> LoadAsync(CancellationToken cancel)
    {
        Directory.CreateDirectory(contents);
        if (!File.Exists(index))
        {
            // A lost list is never started anew over files that are still there.
            if (Directory.EnumerateFiles(contents).Any())
                throw new InvalidOperationException($"{index} is missing, but there are files beside it. Bring the list back from a backup.");
            await SaveAsync([], cancel).ConfigureAwait(false);
        }
        await using var file = File.OpenRead(index);
        var read = await JsonSerializer.DeserializeAsync<List<StoredFile>>(file, cancellationToken: cancel).ConfigureAwait(false);
        return (read ?? []).ToDictionary(entry => entry.Id);
    }
}
