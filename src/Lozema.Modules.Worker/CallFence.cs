using System.Runtime.InteropServices;

namespace Lozema.Modules.Worker;

/// <summary>
/// Leaves this process only the calls to Linux that .NET needs to compute and to answer (seccomp). Everything else fails, also calls that a later Linux
/// may bring. There is none to open a connection, to start a program, or to touch another process.
/// </summary>
internal static unsafe class CallFence
{
    private const uint Allow = 0x7fff0000, Refuse = 0x00050000, Kill = 0x80000000;
    private const uint NotPermitted = 1, NotATerminal = 25, NotThere = 38;
    private const uint IsThread = 0x10000;

    [StructLayout(LayoutKind.Sequential)]
    private struct Line(ushort code, byte yes, byte no, uint value)
    {
        public ushort Code = code;
        public byte Yes = yes, No = no;
        public uint Value = value;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Filter { public ushort Length; public Line* Lines; }

    private static Line Return(uint answer) => new(0x06, 0, 0, answer);

    /// <summary>The numbers on x64 and on Arm64. -1 where the call does not exist.</summary>
    private static readonly (string Name, int X64, int Arm64)[] Allowed =
    [
        // Memory
        ("mmap", 9, 222), ("mprotect", 10, 226), ("munmap", 11, 215), ("brk", 12, 214), ("mremap", 25, 216), ("mincore", 27, 232), ("madvise", 28, 233), ("get_mempolicy", 239, 236), ("membarrier", 324, 283),
        // Files that are open or that the other fence leaves
        ("read", 0, 63), ("write", 1, 64), ("open", 2, -1), ("close", 3, 57), ("stat", 4, -1), ("fstat", 5, 80), ("lstat", 6, -1), ("poll", 7, -1), ("lseek", 8, 62), ("pread64", 17, 67), ("readv", 19, 65), ("writev", 20, 66),
        ("access", 21, -1), ("dup", 32, 23), ("fcntl", 72, 25), ("getcwd", 79, 17), ("readlink", 89, -1), ("statfs", 137, 43), ("fstatfs", 138, 44), ("getdents64", 217, 61), ("fadvise64", 221, 223), ("openat", 257, 56),
        ("newfstatat", 262, 79), ("readlinkat", 267, 78), ("faccessat", 269, 48), ("ppoll", 271, 73), ("pipe2", 293, 59), ("statx", 332, 291), ("faccessat2", 439, 439),
        // Threads and signals of its own
        ("rt_sigaction", 13, 134), ("rt_sigprocmask", 14, 135), ("rt_sigreturn", 15, 139), ("sched_yield", 24, 124), ("getpid", 39, 172), ("exit", 60, 93), ("sigaltstack", 131, 132), ("gettid", 186, 178), ("futex", 202, 98),
        ("sched_getparam", 143, 121), ("sched_getscheduler", 145, 120), ("sched_getaffinity", 204, 123), ("set_tid_address", 218, 96), ("restart_syscall", 219, 128), ("exit_group", 231, 94), ("set_robust_list", 273, 99), ("rseq", 334, 293),
        // Time, chance, and what the process may know about itself
        ("nanosleep", 35, 101), ("uname", 63, 160), ("gettimeofday", 96, 169), ("getrusage", 98, 165), ("sysinfo", 99, 179), ("getuid", 102, 174), ("getgid", 104, 176), ("geteuid", 107, 175), ("getegid", 108, 177),
        ("clock_gettime", 228, 113), ("clock_getres", 229, 114), ("clock_nanosleep", 230, 115), ("getrandom", 318, 278),
    ];

    /// <summary>Holds for all threads of the process at once, for ever.</summary>
    public static void Close()
    {
        var isArm = RuntimeInformation.ProcessArchitecture == Architecture.Arm64;
        if (!isArm && RuntimeInformation.ProcessArchitecture != Architecture.X64)
            throw new NotSupportedException("This server cannot isolate a module: only x64 and Arm64 are known.");
        int Number(int x64, int arm64) => isArm ? arm64 : x64;

        var lines = new List<Line>
        {
            new(0x20, 0, 0, 4), // Which kind of processor the call is for
            new(0x15, 1, 0, isArm ? 0xC00000B7 : 0xC000003E),
            Return(Kill),
            new(0x20, 0, 0, 0), // The number of the call
        };
        foreach (var number in Allowed.Select(one => Number(one.X64, one.Arm64)).Where(number => number >= 0))
            Rule((uint)number, Return(Allow));
        // The C library tries the older way when this one does not exist, and only of that one the filter can see what it is asked for.
        Rule(435, Return(Refuse | NotThere));
        // .NET asks whether its output is a terminal.
        Rule((uint)Number(16, 29), Return(Refuse | NotATerminal));
        // A thread, never a process.
        Rule((uint)Number(56, 220), new(0x20, 0, 0, 16), new(0x45, 0, 1, IsThread), Return(Allow), Return(Refuse | NotPermitted));
        // A signal to itself only.
        Rule((uint)Number(234, 131), new(0x20, 0, 0, 16), new(0x15, 0, 1, (uint)Environment.ProcessId), Return(Allow), Return(Refuse | NotPermitted));
        // On which processors its own threads run.
        Rule((uint)Number(203, 122), new(0x20, 0, 0, 16), new(0x15, 0, 1, 0), Return(Allow), Return(Refuse | NotPermitted));
        // The name of a thread.
        Rule((uint)Number(157, 167), new(0x20, 0, 0, 16), new(0x15, 0, 1, 15), Return(Allow), Return(Refuse | NotPermitted));
        // Reading the limits, never setting them.
        Rule((uint)Number(302, 261), new(0x20, 0, 0, 32), new(0x15, 0, 3, 0), new(0x20, 0, 0, 36), new(0x15, 0, 1, 0), Return(Allow), Return(Refuse | NotPermitted));
        lines.Add(Return(Refuse | NotPermitted));

        var all = lines.ToArray();
        fixed (Line* first = all)
        {
            var filter = new Filter { Length = (ushort)all.Length, Lines = first };
            Kernel.Must(Kernel.Control(38, 1), "PR_SET_NO_NEW_PRIVS");
            // 1: for all threads. It gives the number of a thread that could not follow.
            if (Kernel.Must(Kernel.Call(Number(317, 277), 1, 1, (nint)(&filter)), "seccomp") != 0)
                throw new NotSupportedException("This server cannot isolate a module: a thread stayed outside.");
        }

        // The number stands in the accumulator again after each rule, because every rule ends the program or was skipped.
        void Rule(uint number, params Line[] then)
        {
            lines.Add(new(0x15, 0, (byte)then.Length, number));
            lines.AddRange(then);
        }
    }
}
