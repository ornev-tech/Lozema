using System.Security.Claims;
using Lozema.AspNetCore.Files;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;

namespace Shop;

/// <summary>The server side of the file manager, with the permissions of the application.</summary>
public static class ProjectFiles
{
    /// <param name="services">Those of the application.</param>
    /// <param name="folder">A full path outside wwwroot, from the settings of the server.</param>
    public static void Add(IServiceCollection services, string folder)
    {
        services.AddLozemaFiles(options => options.MaxSize = 25 * 1024 * 1024);
        services.AddSingleton<IFileStore>(new DiskFileStore(folder));
        services.AddScoped<IFileRights, ProjectFileRights>();
    }

    public static void Map(WebApplication app) => app.MapLozemaFiles("/files");
}

/// <summary>Everybody with the right to read sees the files, and who changed a file last may change it again.</summary>
public sealed class ProjectFileRights(IPermissionService permissions) : IFileRights
{
    public ValueTask<bool> MayAsync(ClaimsPrincipal user, FileRight right, StoredFile? entry, CancellationToken cancel) => ValueTask.FromResult(right switch
    {
        FileRight.See or FileRight.Download => permissions.HasPermission("Projects:Files:View"),
        FileRight.AddFiles or FileRight.AddFolders => permissions.HasPermission("Projects:Files:Add"),
        _ => permissions.HasPermission("Projects:Files:Manage") || (entry is { IsFolder: false } && entry.ChangedBy == user.Identity?.Name),
    });
}
