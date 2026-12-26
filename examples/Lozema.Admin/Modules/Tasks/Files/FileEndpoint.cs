using System.Data;
using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class FileListRequest : ServiceRequest
{
    public int TaskId { get; set; }
    /// <summary>Also the names of those that were removed.</summary>
    public bool WithRemoved { get; set; }
}

public sealed class FileListResponse : ServiceResponse
{
    /// <summary>The newest first.</summary>
    public required IReadOnlyList<TaskFile> Files { get; init; }
    public required TaskFileLimits Limits { get; init; }
    public required bool MayAdd { get; init; }
}

public sealed class FileRequest : ServiceRequest
{
    public int FileId { get; set; }
}

public sealed class FileResponse : ServiceResponse
{
    public required TaskFile File { get; init; }
}

public sealed class FileLimitsRequest : ServiceRequest
{
    public int LargestMegabytes { get; set; }
    public int MostFiles { get; set; }
    public List<string>? Kinds { get; set; }
}

/// <summary>TM-09.2. The contract in words: docs/tasks/api.md.</summary>
[Route("Services/Tasks/File/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskPermissions.View)]
public sealed class FileEndpoint(TaskActors actors, TaskFiles files) : ServiceEndpoint
{
    private const long LargestRequest = (TaskFileLimits.LargestAllowed * 1_048_576L) + 100_000;

    [HttpPost]
    public FileListResponse List(IDbConnection connection, FileListRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var actor = actors.Current;
        return new()
        {
            Files = files.OfTask(connection, actor, request.TaskId, request.WithRemoved), Limits = TaskFiles.LimitsOf(connection, actor.CompanyId),
            MayAdd = actor.Has(TaskCommentPermissions.Write) && TaskComments.IsOpen(connection, request.TaskId),
        };
    }

    /// <summary>One file in a form, so that the browser can say how far it is.</summary>
    /// <param name="isDraft">For a comment that is being written.</param>
    [HttpPost, RequestSizeLimit(LargestRequest), RequestFormLimits(MultipartBodyLengthLimit = LargestRequest)]
    public FileResponse Add(IUnitOfWork uow, [FromQuery] int taskId, [FromQuery] bool isDraft, IFormFile file)
    {
        ArgumentNullException.ThrowIfNull(file);
        using var content = new MemoryStream((int)file.Length);
        file.CopyTo(content);
        return new() { File = files.Add(uow, actors.Current, taskId, file.FileName, content.ToArray(), isDraft) };
    }

    [HttpPost]
    public ServiceResponse Remove(IUnitOfWork uow, FileRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        files.Remove(uow, actors.Current, request.FileId);
        return new();
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public TaskFileLimits Limits(IDbConnection connection) => TaskFiles.LimitsOf(connection, actors.Current.CompanyId);

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public TaskFileLimits SetLimits(IUnitOfWork uow, FileLimitsRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        files.SetLimits(uow.Connection, actors.Current, request.LargestMegabytes, request.MostFiles, request.Kinds);
        return TaskFiles.LimitsOf(uow.Connection, actors.Current.CompanyId);
    }
}

/// <summary>
/// The file itself. The address holds nothing secret and opens nothing: each request asks the rights of that moment, and the browser keeps
/// no copy. A picture or a PDF may be shown; everything else is only saved.
/// </summary>
[PageAuthorize(TaskPermissions.View)]
public sealed class TaskFileController(ISqlConnections connections, TaskActors actors, TaskFiles files) : Controller
{
    [HttpGet("~/tasks/files/{fileId:int}")]
    public IActionResult Save(int fileId) => Send(fileId, isShown: false);

    [HttpGet("~/tasks/files/{fileId:int}/view")]
    public IActionResult Show(int fileId) => Send(fileId, isShown: true);

    private IActionResult Send(int fileId, bool isShown)
    {
        using var connection = connections.NewFor<TaskRow>();
        if (files.Open(connection, actors.Current, fileId) is not var (file, content) || (isShown && !file.CanShow))
            return NotFound();
        // Whatever is in the file, it loads and runs nothing.
        HttpContext.SetContentSecurityPolicy("default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'");
        Response.Headers.CacheControl = "no-store";
        if (!isShown)
            return File(content, file.ContentType, file.Name);
        Response.Headers.ContentDisposition = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue("inline") { FileNameStar = file.Name }.ToString();
        return File(content, file.ContentType);
    }
}
