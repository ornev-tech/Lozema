using System.Globalization;
using Lozema.Modules.Worker;

// Started by Lozema.Modules.Hosting only. The first start takes rights away and starts the second one in its place.
switch (args)
{
    case ["fence", var dotnet, var megabytes]:
        Launcher.Start(dotnet, typeof(Launcher).Assembly.Location, int.Parse(megabytes, CultureInfo.InvariantCulture));
        return 1;
    case ["run"]:
        // At once: neither a thread that the module left nor code of it that waits for the end keeps the process.
        Kernel.Exit(ModuleProcess.Run());
        return 1;
    default:
        return 2;
}
