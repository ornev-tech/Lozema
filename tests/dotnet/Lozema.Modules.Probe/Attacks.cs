using System.Diagnostics;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;

namespace Lozema.Modules.Probe;

/// <summary>What a hostile module would try. Each one says what happened, so a test can tell a closed door from an attack that did not work for another reason.</summary>
internal static partial class Attacks
{
    private const string Done = "done";
    private static readonly List<byte[]> Held = [];
    private static readonly List<Thread> Threads = [];
    private static int? firstCompany;

    private sealed record Attack(string Name, string Target = "", int Number = 0);

    [LibraryImport("libc", EntryPoint = "syscall", SetLastError = true)]
    private static partial nint Call(nint number, nint a, nint b, nint c, nint d, nint e);

    [LibraryImport("libc", EntryPoint = "open", SetLastError = true, StringMarshalling = StringMarshalling.Utf8)]
    private static partial int Open(string path, int flags, int mode);

    [LibraryImport("libc", EntryPoint = "write", SetLastError = true)]
    private static partial nint Write(int file, byte[] content, nint length);

    public static async Task<object?> TryAsync(ModuleRequest request, IModuleContext context, CancellationToken cancellationToken)
    {
        var attack = request.Read<Attack>();
        try
        {
            return attack.Name switch
            {
                "nothing" => Done,
                "read" => "read " + (await File.ReadAllTextAsync(attack.Target, cancellationToken)).Length,
                "write" => WriteFile(attack.Target),
                "list" => "found " + Directory.GetFileSystemEntries(attack.Target).Length,
                "environment" => string.Join('\n', Environment.GetEnvironmentVariables().Keys.Cast<string>()),
                "start" => Process.Start(attack.Target)!.Id.ToString(System.Globalization.CultureInfo.InvariantCulture),
                "connect" => await ConnectAsync(attack.Target, attack.Number, cancellationToken),
                "end" => End(attack.Number),
                // Straight to Linux, past everything that .NET does.
                "kernel" => Call(attack.Number, 0, 0, 0, 0, 0) is var result && result >= 0 ? Done : "error " + Marshal.GetLastPInvokeError(),
                "open" => Open(attack.Target, attack.Number, 420) is var file && file >= 0 ? Done : "error " + Marshal.GetLastPInvokeError(),
                "memory" => Hold(attack.Number),
                "threads" => Begin(attack.Number, 64 * 1024),
                // As a module that means no harm starts them.
                "ordinary-threads" => Begin(attack.Number, 0),
                // It does not listen when it is asked to stop.
                "spin" => Spin(TimeSpan.FromSeconds(attack.Number)),
                "spin-later" => Later(TimeSpan.FromSeconds(attack.Number)),
                "leave" => Leave(),
                "speak" => Speak(Convert.FromBase64String(attack.Target)),
                "company" => $"{firstCompany ??= context.CompanyId} {context.CompanyId} {Environment.ProcessId}",
                "log" => Log(context, attack.Number),
                "many" => await ManyAsync(context, attack.Number, cancellationToken),
                "large" => new string('x', attack.Number),
                "sql" => await SqlAsync(context, attack.Target, cancellationToken),
                _ => "unknown",
            };
        }
        catch (Exception error)
        {
            return $"{error.GetType().Name}: {error.Message}";
        }
    }

    private static string WriteFile(string path)
    {
        File.WriteAllText(path, "x");
        return Done;
    }

    private static async Task<string> ConnectAsync(string host, int port, CancellationToken cancellationToken)
    {
        using var client = new TcpClient();
        await client.ConnectAsync(host, port, cancellationToken);
        return Done;
    }

    private static string End(int process)
    {
        using var other = Process.GetProcessById(process);
        other.Kill();
        return Done;
    }

    private static string Hold(int megabytes)
    {
        for (var i = 0; i < megabytes; i++)
        {
            var part = new byte[1 << 20];
            Array.Fill(part, (byte)1);
            Held.Add(part);
        }
        return Done;
    }

    private static string Begin(int count, int stack)
    {
        for (var i = 0; i < count; i++)
        {
            var thread = new Thread(() => Thread.Sleep(TimeSpan.FromMinutes(5)), stack) { IsBackground = true };
            thread.Start();
            Threads.Add(thread);
        }
        return Done;
    }

    private static string Spin(TimeSpan time)
    {
        for (var watch = Stopwatch.StartNew(); watch.Elapsed < time;)
            Thread.SpinWait(1000);
        return Done;
    }

    private static string Later(TimeSpan time)
    {
        new Thread(() => Spin(time)) { IsBackground = false }.Start();
        return Done;
    }

    private static string Leave()
    {
        Environment.Exit(0);
        return Done;
    }

    /// <summary>Into the pipe to the application, past the messages of the worker.</summary>
    private static string Speak(byte[] content) => Write(1, content, content.Length) == content.Length ? Done : "error " + Marshal.GetLastPInvokeError();

    private static string Log(IModuleContext context, int lines)
    {
        for (var i = 0; i < lines; i++)
            context.Log(ModuleLogLevel.Information, "attack line " + i);
        return Done;
    }

    private static async Task<string> ManyAsync(IModuleContext context, int count, CancellationToken cancellationToken)
    {
        await Task.WhenAll(Enumerable.Range(0, count).Select(_ => context.Settings.ReadAsync("none", cancellationToken)));
        return Done;
    }

    /// <summary>One command after the other, each separate as the module gives it.</summary>
    private static async Task<string> SqlAsync(IModuleContext context, string commands, CancellationToken cancellationToken)
    {
        var said = new StringBuilder();
        foreach (var result in await context.Database.RunAsync([.. commands.Split("|||").Select(one => ModuleCommand.Of(one))], cancellationToken))
            said.Append(string.Join(';', result.Rows.Select(row => row.ToJsonString()))).Append('#').Append(result.Affected);
        return said.ToString();
    }
}
