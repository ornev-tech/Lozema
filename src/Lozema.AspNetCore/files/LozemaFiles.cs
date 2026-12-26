using System.Security.Claims;
using Lozema.AspNetCore.Hosting;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;

namespace Lozema.AspNetCore.Files;

/// <summary>What a page sends to make or to rename something.</summary>
public sealed record NameRequest(string? Name, Guid? Folder);

/// <summary>What a page sends to move something. Null is the top.</summary>
public sealed record MoveRequest(Guid? Folder);

/// <summary>
/// The server side of the file manager. Each request asks the rights of that moment, whatever the page showed. What somebody may not see
/// answers as if it were not there. A refusal is only a code: the page has the words.
/// </summary>
public static class LozemaFiles
{
    private const long FormFrame = 64 * 1024;
    private const int MostNumbers = 200;

    /// <summary>Also register an <see cref="IFileStore"/> and an <see cref="IFileRights"/>.</summary>
    public static IServiceCollection AddLozemaFiles(this IServiceCollection services, Action<LozemaFileOptions>? configure = null)
    {
        ArgumentNullException.ThrowIfNull(services);
        services.AddAntiforgery();
        services.AddOptions<LozemaFileOptions>().Configure(options => configure?.Invoke(options))
            .Validate(options => options.MaxSize > 0 && options.Endings.All(ending => FileContent.Endings.Contains(ending, StringComparer.OrdinalIgnoreCase)), "MaxSize has to be positive, and each ending one of FileContent.Endings.")
            .ValidateOnStart();
        return services;
    }

    /// <summary>Opens the addresses of the file manager, such as "/files". Only people who are signed in reach them.</summary>
    public static RouteGroupBuilder MapLozemaFiles(this IEndpointRouteBuilder endpoints, string prefix)
    {
        ArgumentNullException.ThrowIfNull(endpoints);
        var known = endpoints.ServiceProvider.GetRequiredService<IServiceProviderIsService>();
        foreach (var needed in new[] { typeof(IFileStore), typeof(IFileRights) })
            if (!known.IsService(needed))
                throw new InvalidOperationException($"Register an {needed.Name} before MapLozemaFiles.");

        var group = endpoints.MapGroup(prefix).RequireAuthorization();
        group.AddEndpointFilter(GuardAsync);
        group.MapGet("/", async (Guid? folder, HttpContext context) => await DeskOf(context).OpenAsync(folder));
        group.MapPost("/folders", async (NameRequest request, HttpContext context) => await DeskOf(context).AddFolderAsync(request));
        group.MapPost("/files", async (Guid? folder, HttpContext context) => await DeskOf(context).UploadAsync(folder, context));
        group.MapPatch("/{id:guid}", async (Guid id, NameRequest request, HttpContext context) => await DeskOf(context).RenameAsync(id, request));
        group.MapPost("/{id:guid}/move", async (Guid id, MoveRequest request, HttpContext context) => await DeskOf(context).MoveAsync(id, request));
        group.MapDelete("/{id:guid}", async (Guid id, HttpContext context) => await DeskOf(context).RemoveAsync(id));
        group.MapGet("/{id:guid}/content", async (Guid id, bool? download, HttpContext context) => await DeskOf(context).ContentAsync(id, download ?? false, context));
        return group;
    }

    /// <summary>A change needs the token of the page, so that another site cannot make somebody's browser delete a file.</summary>
    private static async ValueTask<object?> GuardAsync(EndpointFilterInvocationContext call, EndpointFilterDelegate next)
    {
        var context = call.HttpContext;
        context.Response.Headers.CacheControl = "no-store";
        context.Response.Headers.XContentTypeOptions = "nosniff";
        if (HttpMethods.IsGet(context.Request.Method))
            return await next(call);
        // The header only: a token inside a form would mean reading the file before anybody is asked whether it may come.
        var antiforgery = context.RequestServices.GetRequiredService<IAntiforgery>();
        var header = antiforgery.GetTokens(context).HeaderName;
        if (header is null || !context.Request.Headers.ContainsKey(header) || !await antiforgery.IsRequestValidAsync(context))
            return Refuse(StatusCodes.Status400BadRequest, "token");
        return await next(call);
    }

    private static Desk DeskOf(HttpContext context) => new(context.RequestServices.GetRequiredService<IFileStore>(), context.RequestServices.GetRequiredService<IFileRights>(),
        context.RequestServices.GetRequiredService<IOptions<LozemaFileOptions>>().Value, context.User, context.RequestAborted);

    private static IResult Refuse(int status, string code) => Results.Json(new { code }, statusCode: status);

    /// <summary>One request of one person.</summary>
    private sealed class Desk(IFileStore store, IFileRights rights, LozemaFileOptions options, ClaimsPrincipal user, CancellationToken cancel)
    {
        private static readonly IResult Missing = Refuse(StatusCodes.Status404NotFound, "missing");
        private static readonly IResult Denied = Refuse(StatusCodes.Status403Forbidden, "denied");
        private static readonly IResult BadName = Refuse(StatusCodes.Status400BadRequest, "name");
        private static readonly IResult BadKind = Refuse(StatusCodes.Status415UnsupportedMediaType, "kind");
        private static readonly IResult TooLarge = Refuse(StatusCodes.Status413PayloadTooLarge, "tooLarge");

        public async Task<IResult> OpenAsync(Guid? folder)
        {
            if (await PathAsync(folder) is not { } path)
                return Missing;
            var here = path.LastOrDefault();
            var entries = new List<object>();
            foreach (var entry in await store.ListAsync(folder, cancel))
                if (await MayAsync(FileRight.See, entry))
                    entries.Add(await ShownAsync(entry));
            return Results.Json(new
            {
                path = path.Select(one => new { one.Id, one.Name }), entries,
                can = new { addFiles = await MayAsync(FileRight.AddFiles, here), addFolders = await MayAsync(FileRight.AddFolders, here) },
            });
        }

        public async Task<IResult> AddFolderAsync(NameRequest request)
        {
            if (await PathAsync(request.Folder) is not { } path)
                return Missing;
            if (!await MayAsync(FileRight.AddFolders, path.LastOrDefault()))
                return Denied;
            if (!FileNames.TryRead(request.Name, out var name))
                return BadName;
            var entry = new StoredFile(Guid.NewGuid(), name, request.Folder, IsFolder: true, 0, null, DateTimeOffset.UtcNow, options.NameOf(user));
            return await store.AddAsync(entry, null, cancel) is var result and not FileChange.Done ? AnswerOf(result) : Results.Json(await ShownAsync(entry), statusCode: StatusCodes.Status201Created);
        }

        public async Task<IResult> UploadAsync(Guid? folder, HttpContext context)
        {
            // Asked before one byte of the file is read.
            if (await PathAsync(folder) is not { } path)
                return Missing;
            if (!await MayAsync(FileRight.AddFiles, path.LastOrDefault()))
                return Denied;
            if (!context.Request.HasFormContentType)
                return BadKind;
            var largest = options.MaxSize + FormFrame;
            if (context.Request.ContentLength > largest)
                return TooLarge;
            if (context.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
                size.MaxRequestBodySize = largest;
            IFormFile? file;
            try
            {
                var form = await context.Request.ReadFormAsync(new FormOptions { MultipartBodyLengthLimit = largest, ValueCountLimit = 8 }, cancel);
                file = form.Files.Count == 1 ? form.Files[0] : null;
            }
            catch (InvalidDataException)
            {
                return TooLarge;
            }
            catch (BadHttpRequestException problem)
            {
                return problem.StatusCode == StatusCodes.Status413PayloadTooLarge ? TooLarge : BadKind;
            }
            if (file is null || file.Length == 0)
                return BadKind;
            if (file.Length > options.MaxSize)
                return TooLarge;
            // Some browsers and tools send the whole path.
            if (!FileNames.TryRead(file.FileName.Split('/', '\\')[^1], out var name))
                return BadName;
            await using var content = file.OpenReadStream();
            if (!options.Endings.Contains(Path.GetExtension(name)) || await FileContent.TypeOfAsync(name, content, cancel) is not { } type)
                return BadKind;
            if (options.IsSafe is { } isSafe && !await isSafe(content, name, cancel))
                return Refuse(StatusCodes.Status422UnprocessableEntity, "unsafe");

            for (var number = 1; number <= MostNumbers; number++)
            {
                var entry = new StoredFile(Guid.NewGuid(), FileNames.Numbered(name, number), folder, IsFolder: false, file.Length, type, DateTimeOffset.UtcNow, options.NameOf(user));
                content.Position = 0;
                var result = await store.AddAsync(entry, content, cancel);
                if (result == FileChange.Done)
                    return Results.Json(await ShownAsync(entry), statusCode: StatusCodes.Status201Created);
                if (result != FileChange.NameTaken)
                    return AnswerOf(result);
            }
            return AnswerOf(FileChange.NameTaken);
        }

        public async Task<IResult> RenameAsync(Guid id, NameRequest request)
        {
            if (await PathAsync(id, isFolder: false) is not { } path)
                return Missing;
            var entry = path[^1];
            if (!await MayAsync(FileRight.Rename, entry))
                return Denied;
            if (!FileNames.TryRead(request.Name, out var name) || !FileNames.TryRead(FileNames.WithEndingOf(name, entry), out name))
                return BadName;
            return await store.RenameAsync(id, name, options.NameOf(user), cancel) is var result and not FileChange.Done ? AnswerOf(result) : Results.Json(new { id, name });
        }

        public async Task<IResult> MoveAsync(Guid id, MoveRequest request)
        {
            if (await PathAsync(id, isFolder: false) is not { } path || await PathAsync(request.Folder) is not { } target)
                return Missing;
            var entry = path[^1];
            if (!await MayAsync(FileRight.Move, entry) || !await MayAsync(entry.IsFolder ? FileRight.AddFolders : FileRight.AddFiles, target.LastOrDefault()))
                return Denied;
            return AnswerOf(await store.MoveAsync(id, request.Folder, cancel));
        }

        public async Task<IResult> RemoveAsync(Guid id)
        {
            if (await PathAsync(id, isFolder: false) is not { } path)
                return Missing;
            // Everything in the folder goes with it, so for each of them the right is needed.
            var all = new HashSet<Guid>();
            var left = new Stack<StoredFile>([path[^1]]);
            while (left.TryPop(out var entry))
            {
                if (!await MayAsync(FileRight.Delete, entry))
                    return Denied;
                if (all.Add(entry.Id) && entry.IsFolder)
                    foreach (var inside in await store.ListAsync(entry.Id, cancel))
                        left.Push(inside);
            }
            return AnswerOf(await store.RemoveAsync(all, cancel));
        }

        public async Task<IResult> ContentAsync(Guid id, bool isDownload, HttpContext context)
        {
            if (await PathAsync(id, isFolder: false) is not { } path || path[^1] is not { IsFolder: false } file)
                return Missing;
            if (!await MayAsync(FileRight.Download, file))
                return Denied;
            if (await store.ReadAsync(id, cancel) is not { } content)
                return Missing;
            // Whatever is in the file, it loads and runs nothing, and only pages of this site show it in a frame.
            const string policy = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'";
            context.SetContentSecurityPolicy(policy);
            context.Response.Headers.ContentSecurityPolicy = policy;
            context.Response.Headers.ContentDisposition = new ContentDispositionHeaderValue(!isDownload && FileContent.CanShow(file.ContentType) ? "inline" : "attachment") { FileNameStar = file.Name }.ToString();
            return Results.Stream(content, file.ContentType ?? "application/octet-stream", enableRangeProcessing: true);
        }

        private ValueTask<bool> MayAsync(FileRight right, StoredFile? entry) => rights.MayAsync(user, right, entry, cancel);

        /// <summary>From the top down to the entry. Null when it is not there, or when this person does not see it or a folder above it.</summary>
        private async Task<List<StoredFile>?> PathAsync(Guid? id, bool isFolder = true)
        {
            var path = new List<StoredFile>();
            if (!await MayAsync(FileRight.See, null))
                return null;
            var passed = new HashSet<Guid>();
            for (var next = id; next is { } one;)
            {
                if (!passed.Add(one) || await store.FindAsync(one, cancel) is not { } entry || (path.Count > 0 && !entry.IsFolder) || !await MayAsync(FileRight.See, entry))
                    return null;
                path.Insert(0, entry);
                next = entry.Folder;
            }
            return isFolder && path.Count > 0 && !path[^1].IsFolder ? null : path;
        }

        /// <summary>What the page gets. The rights only decide what it offers.</summary>
        private async Task<object> ShownAsync(StoredFile entry) => new
        {
            entry.Id, entry.Name, entry.IsFolder, size = entry.IsFolder ? null : (long?)entry.Size, type = entry.ContentType, entry.ChangedAt, entry.ChangedBy,
            can = new
            {
                download = !entry.IsFolder && await MayAsync(FileRight.Download, entry), rename = await MayAsync(FileRight.Rename, entry),
                move = await MayAsync(FileRight.Move, entry), remove = await MayAsync(FileRight.Delete, entry),
            },
        };

        private static IResult AnswerOf(FileChange result) => result switch
        {
            FileChange.Done => Results.NoContent(),
            FileChange.Missing => Missing,
            FileChange.NameTaken => Refuse(StatusCodes.Status409Conflict, "nameTaken"),
            FileChange.Inside => Refuse(StatusCodes.Status409Conflict, "inside"),
            FileChange.Full => Refuse(StatusCodes.Status507InsufficientStorage, "full"),
            _ => Refuse(StatusCodes.Status409Conflict, "changed"),
        };
    }
}
