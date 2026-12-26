using System.Globalization;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Lozema.Modules;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.Host.Commands;

/// <summary>What the application does from the command line instead of starting the server.</summary>
public static class AdminCommands
{
    private const string AcceptLoss = "--accept-data-loss";

    /// <summary>Runs the command in the arguments and returns its exit code, or null when the server should start.</summary>
    public static async Task<int?> RunAsync(WebApplication app, string[] args)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(args);
        if (args.Length == 0 || args[0].StartsWith('-'))
            return null;

        RowFieldsProvider.SetDefaultFrom(app.Services);
        var migrator = app.Services.GetRequiredService<DatabaseMigrator>();
        switch (args)
        {
            case ["migrate"]:
                migrator.Up();
                return 0;
            case ["migrate-down", var text, AcceptLoss] when long.TryParse(text, CultureInfo.InvariantCulture, out var version):
                migrator.Down(version);
                return 0;
            case ["create-admin", var username]:
                return await CreateAdminAsync(app, username);
            case ["second-step-off", var username]:
                return await SecondStepOffAsync(app, username);
            case ["archive-audit"]:
                await Console.Out.WriteLineAsync($"{app.Services.GetRequiredService<AuditArchiver>().Move()} entries moved to the archive of the audit log.");
                return 0;
            case ["stop-module", var module]:
                return await StopModuleAsync(app.Services, module);
            case ["take-configuration", var publisher, var file]:
                return await TakeConfigurationAsync(app.Services, publisher, file);
            case ["demo-data"]:
                return await AddDemoDataAsync(app);
            case ["fetch-update", var folder]:
                return await FetchUpdateAsync(app.Services, folder);
            default:
                await Console.Error.WriteLineAsync($"""
                    Commands:
                      migrate                                 bring the database up to date
                      migrate-down <version> {AcceptLoss}   go back to a version; 0 removes every table
                      create-admin <username>                 create the first administrator
                      second-step-off <username>              for a person who lost both the phone and the recovery codes
                      archive-audit                           move audit entries older than 12 months to the archive now
                      fetch-update <folder>                   fetch and check the newest version of this application; prints its commit and file
                      stop-module <id>                        stop an add-on module at once, also when nobody can sign in
                      take-configuration <publisher> <file>   take the signed values that a publisher gives the features of its modules
                      demo-data                               add invented people, products and orders to a test database
                    """);
                return 2;
        }
    }

    /// <summary>The running application follows within seconds. The commands of the module in the database end now.</summary>
    private static async Task<int> StopModuleAsync(IServiceProvider services, string module)
    {
        try
        {
            await services.GetRequiredService<ModuleManager>().StopNowAsync(module, null, CancellationToken.None);
            await Console.Out.WriteLineAsync($"{module} is stopped. Somebody has to turn it on again.");
            return 0;
        }
        catch (ModuleRefusalException error)
        {
            await Console.Error.WriteLineAsync(error.Message);
            return 1;
        }
    }

    /// <summary>For a server without a connection to the publisher. The running application follows within seconds.</summary>
    public static async Task<int> TakeConfigurationAsync(IServiceProvider services, string publisher, string file)
    {
        try
        {
            var isNew = await services.GetRequiredService<ModuleConfigurations>().TakeAsync(publisher, await File.ReadAllBytesAsync(file), CancellationToken.None);
            await Console.Out.WriteLineAsync(isNew ? "The configuration is in use." : "This configuration was in use already.");
            return 0;
        }
        catch (ModuleRefusalException refusal)
        {
            await Console.Error.WriteLineAsync(string.Join(" ", refusal.Values));
            return 1;
        }
        catch (IOException error)
        {
            await Console.Error.WriteLineAsync(error.Message);
            return 1;
        }
    }

    private static async Task<int> CreateAdminAsync(WebApplication app, string username)
    {
        var given = app.Configuration["AdminPassword"];
        try
        {
            var password = app.Services.GetRequiredService<FirstAdministrator>().Create(username, given);
            await Console.Out.WriteLineAsync(given is null
                ? $"Administrator {username} created. Password, shown only this once: {password}"
                : $"Administrator {username} created with the given password.");
            return 0;
        }
        catch (ValidationError error)
        {
            await Console.Error.WriteLineAsync(error.Message);
            return 1;
        }
    }

    /// <summary>
    /// The build that runs now checks the next one, because it is the one that is trusted already. The program deploy/server/lozema-update calls this.
    /// Ends with 0 and one line "commit version file", with 3 when this is the newest version, and with 1 when something is wrong.
    /// </summary>
    public static async Task<int> FetchUpdateAsync(IServiceProvider services, string folder)
    {
        var (source, desk) = (services.GetRequiredService<ReleaseSource>(), services.GetRequiredService<UpdateDesk>());
        try
        {
            await source.RefreshAsync(CancellationToken.None);
            if ((await source.ReadAsync(CancellationToken.None)).FirstOrDefault(one => one.Name == Release.CoreId) is not { } state)
                return await FailedAsync("Updates:CoreAddress and Updates:CoreKey are not in the settings.");
            if (state.Problem is not null)
                return await FailedAsync(state.Problem);
            if (await desk.CoreAsync(CancellationToken.None) is not { } next)
            {
                await Console.Error.WriteLineAsync("This is the newest version.");
                return 3;
            }
            if (next.Unfit.Count > 0)
                return await FailedAsync($"Version {next.Release.Version} does not fit these modules, which are on: {string.Join(", ", next.Unfit.Select(module => $"{module.Id} {module.Version}"))}. Update them or turn them off first.");
            var file = Path.Combine(Path.GetFullPath(folder), $"lozema-{next.Release.Version}.tar.gz");
            try
            {
                await using var target = File.Create(file);
                await source.DownloadAsync(Release.CoreId, next.Release, target, CancellationToken.None);
            }
            catch (ModuleRefusalException)
            {
                File.Delete(file);
                throw;
            }
            await Console.Out.WriteLineAsync($"{next.Release.Commit} {next.Release.Version} {file}");
            return 0;
        }
        catch (ModuleRefusalException refusal)
        {
            return await FailedAsync(string.Join(" ", refusal.Values));
        }

        static async Task<int> FailedAsync(string reason)
        {
            await Console.Error.WriteLineAsync(reason);
            return 1;
        }
    }

    private static async Task<int> SecondStepOffAsync(WebApplication app, string username)
    {
        if (app.Services.GetRequiredService<IUserRetrieveService>().ByUsername(username) is not UserDefinition account
            || !app.Services.GetRequiredService<SecondFactorService>().TurnOff(account))
        {
            await Console.Error.WriteLineAsync("There is no such person with a second step.");
            return 1;
        }
        app.Services.GetRequiredService<IAccountSessionManager>().EndAll(account.Id, AccountSessionEndReason.TwoFactorReset);
        await Console.Out.WriteLineAsync($"The second step of {account.Username} is off, and all sessions have ended.");
        return 0;
    }

    private static async Task<int> AddDemoDataAsync(WebApplication app)
    {
        var given = app.Configuration["DemoPassword"];
        try
        {
            var password = app.Services.GetRequiredService<DemoData>().Add(given);
            if (password is null)
            {
                await Console.Out.WriteLineAsync("The invented data is here already, so nothing was added or changed.");
                return 0;
            }
            var names = string.Join(", ", DemoData.Accounts.Select(account => account.Username));
            await Console.Out.WriteLineAsync($"{DemoData.PeopleCount} invented people added, with products and orders. To sign in: {names}. " +
                (given is null ? $"Password, shown only this once: {password}" : "They have the given password."));
            return 0;
        }
        catch (ValidationError error)
        {
            await Console.Error.WriteLineAsync(error.Message);
            return 1;
        }
    }
}
