using System.Runtime.InteropServices;

namespace Lozema.Modules.Worker;

/// <summary>The few calls to Linux that take rights away from this process.</summary>
internal static unsafe partial class Kernel
{
    public const int ReadOnlyPath = 0x200000 | 0x80000; // O_PATH | O_CLOEXEC

    [StructLayout(LayoutKind.Sequential)]
    public struct Limit(ulong value)
    {
        public ulong Now = value;
        public ulong Most = value;
    }

    [LibraryImport("libc", EntryPoint = "syscall", SetLastError = true)]
    public static partial nint Call(nint number, nint a = 0, nint b = 0, nint c = 0, nint d = 0, nint e = 0);

    [LibraryImport("libc", EntryPoint = "prctl", SetLastError = true)]
    public static partial int Control(int option, nuint a = 0, nuint b = 0, nuint c = 0, nuint d = 0);

    [LibraryImport("libc", EntryPoint = "open", SetLastError = true, StringMarshalling = StringMarshalling.Utf8)]
    public static partial int Open(string path, int flags);

    [LibraryImport("libc", EntryPoint = "close")]
    public static partial int Close(int file);

    [LibraryImport("libc", EntryPoint = "setrlimit", SetLastError = true)]
    public static partial int SetLimit(int what, in Limit limit);

    [LibraryImport("libc", EntryPoint = "execve", SetLastError = true, StringMarshalling = StringMarshalling.Utf8)]
    public static partial int Execute(string path, string?[] arguments, string?[] environment);

    /// <summary>Ends the process without running anything more in it.</summary>
    public static void Exit(int code) => Call(RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? 94 : 231, code);

    /// <summary>Ends the start when Linux refused something: a module never runs with less protection than intended.</summary>
    public static nint Must(nint result, string what) =>
        result >= 0 ? result : throw new NotSupportedException($"This server cannot isolate a module: {what} was refused ({Marshal.GetLastPInvokeErrorMessage()}).");
}
