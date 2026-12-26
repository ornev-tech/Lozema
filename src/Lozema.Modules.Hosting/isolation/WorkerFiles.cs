using System.Text.Json;

namespace Lozema.Modules.Hosting;

/// <summary>
/// The few files that the process of a module may read, in a folder of their own. The folder of the application stays closed to it, because the settings
/// of the application stand there.
/// </summary>
internal sealed class WorkerFiles : IDisposable
{
    private readonly Lock turn = new();
    private string? folder;

    /// <summary>The program that runs .NET here.</summary>
    public static string Dotnet { get; } = Path.GetFullPath(Path.Combine(Path.GetDirectoryName(typeof(object).Assembly.Location)!, "..", "..", "..", "dotnet"));

    /// <summary>The path of the worker. Makes the folder when it is not there, or not any more: some servers clean the place for temporary files.</summary>
    public string Worker()
    {
        lock (turn)
        {
            var name = typeof(Worker.Wire).Assembly.GetName().Name!;
            if (folder is not null && File.Exists(Path.Combine(folder, name + ".dll")) && File.Exists(Path.Combine(folder, name + ".runtimeconfig.json")))
                return Path.Combine(folder, name + ".dll");
            Dispose();
            // Only this user can open it.
            folder = Directory.CreateTempSubdirectory("lozema-worker-").FullName;
            foreach (var assembly in new[] { typeof(Worker.Wire).Assembly, typeof(LozemaModule).Assembly })
                File.Copy(assembly.Location, Path.Combine(folder, Path.GetFileName(assembly.Location)));
            File.WriteAllBytes(Path.Combine(folder, name + ".runtimeconfig.json"), JsonSerializer.SerializeToUtf8Bytes(new
            {
                runtimeOptions = new
                {
                    framework = new { name = "Microsoft.NETCore.App", version = Environment.Version.ToString(3) },
                    // Little memory and few threads count more here than speed.
                    configProperties = new Dictionary<string, object> { ["System.GC.Server"] = false, ["System.GC.Concurrent"] = false, ["System.GC.ConserveMemory"] = 5, ["System.Runtime.TieredPGO"] = false },
                },
            }));
            return Path.Combine(folder, name + ".dll");
        }
    }

    public void Dispose()
    {
        try
        {
            if (folder is not null && Directory.Exists(folder))
                Directory.Delete(folder, recursive: true);
        }
        catch (IOException)
        {
            // It holds nothing but copies.
        }
        folder = null;
    }
}
