using Lozema.Admin.Host.Identity;
using Lozema.Admin.Settings;
using Lozema.Modules;
using Lozema.Modules.Hosting;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.AddOns;

[PageAuthorize(AddOnPermissions.Manage)]
public sealed class AddOnsPage(IOptions<ModuleOptions> options) : Controller
{
    [HttpGet("~/modules")]
    public IActionResult Index() => View("~/Modules/AddOns/AddOnsPage.cshtml", options.Value);
}

/// <summary>What a module may use, for the person who decides. Everything that it needs stands here, whether somebody agreed to it before or not.</summary>
public sealed class AddOnAccess
{
    /// <summary>It runs inside the application, so nothing limits it.</summary>
    public required bool IsInside { get; init; }
    public required bool AsksForInside { get; init; }
    public required IReadOnlyList<AddOnServer> Servers { get; init; }
    public required IReadOnlyList<AddOnEvent> Events { get; init; }
    /// <summary>Whether anything here is new, so that somebody has to agree.</summary>
    public required bool IsNew { get; init; }
    /// <summary>Goes back to the server when the person agrees, so that nobody agrees to something else than they saw.</summary>
    public required string Approval { get; init; }
}

/// <param name="Reason">What it wants from there, in the words of its publisher.</param>
public sealed record AddOnServer(string Name, string Reason, bool IsNew);

public sealed record AddOnEvent(string Name, bool IsNew);

/// <summary>What a manifest says, in the language of the reader.</summary>
public class AddOnItem
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string About { get; init; }
    public required string Version { get; init; }
    public required string Publisher { get; init; }
    /// <summary>The name in the settings of the server for the key that signed it. Null when it is not signed.</summary>
    public string? SignedBy { get; init; }
    public required string License { get; init; }
    public string? Homepage { get; init; }
    public required string Core { get; init; }
    public required IReadOnlyList<string> Dependencies { get; init; }
    public required IReadOnlyList<string> Rights { get; init; }
    /// <summary>Whether its publisher can switch anything in it.</summary>
    public required bool HasFeatures { get; init; }
    /// <summary>Null when its package cannot be read or used.</summary>
    public AddOnAccess? Access { get; init; }
}

public sealed class WaitingAddOn : AddOnItem
{
    /// <summary>Why it cannot be installed now. Empty when it can.</summary>
    public required IReadOnlyList<string> Obstacles { get; init; }
}

public sealed class InstalledAddOn : AddOnItem
{
    public required bool IsActive { get; init; }
    /// <summary>Why somebody, or the server, stopped it at once.</summary>
    public string? Stopped { get; init; }
    public required DateTime InstalledDate { get; init; }
    /// <summary>Why it does not run although it is switched on.</summary>
    public string? Problem { get; init; }
    /// <summary>Its first page. Null when it has none, or does not run.</summary>
    public string? Address { get; init; }
    /// <summary>The step of the change of its version that runs now, as a text for people.</summary>
    public string? Step { get; init; }
    public required string Channel { get; init; }
    public required bool IsAutomatic { get; init; }
    /// <summary>Why its publisher withdrew this version.</summary>
    public string? Withdrawn { get; init; }
    public NewerVersion? Newer { get; init; }
    /// <summary>The versions that it can go back to, the newest first.</summary>
    public required IReadOnlyList<string> Older { get; init; }
}

public sealed class NewerVersion
{
    public required string Version { get; init; }
    public required string Channel { get; init; }
    /// <summary>What changed since the installed version, with headings and lists as in Markdown.</summary>
    public string? Notes { get; init; }
    public required IReadOnlyList<string> Obstacles { get; init; }
    /// <summary>The server would have installed it by itself, but it needs something that nobody agreed to.</summary>
    public required bool WaitsForApproval { get; init; }
}

public sealed class NewerCore
{
    public required string Version { get; init; }
    public string? Notes { get; init; }
    /// <summary>The names of modules that are on and do not fit it.</summary>
    public required IReadOnlyList<string> Unfit { get; init; }
}

public sealed class PastUpdate
{
    public required int Id { get; init; }
    public required string Name { get; init; }
    public string? From { get; init; }
    public required string To { get; init; }
    /// <summary>The name of an <see cref="UpdateStatus"/>.</summary>
    public required string Status { get; init; }
    public string? Problem { get; init; }
    public required DateTime Started { get; init; }
    /// <summary>Null when nobody signed in did it.</summary>
    public string? By { get; init; }
    public required bool IsAutomatic { get; init; }
}

public sealed class AddOnsResponse : ServiceResponse
{
    public required IReadOnlyList<InstalledAddOn> Installed { get; init; }
    public required IReadOnlyList<WaitingAddOn> Waiting { get; init; }
    public NewerCore? Core { get; init; }
    public required IReadOnlyList<PastUpdate> History { get; init; }
    /// <summary>Whether the settings name anybody to ask for newer versions.</summary>
    public required bool HasSource { get; init; }
    public DateTime? Looked { get; init; }
    /// <summary>Who did not answer, and why.</summary>
    public required IReadOnlyList<string> SourceProblems { get; init; }
}

/// <summary>What the page asks for again and again while a version changes.</summary>
public sealed class AddOnStepResponse : ServiceResponse
{
    public string? Step { get; init; }
}

public sealed class AddOnAccessResponse : ServiceResponse
{
    public required AddOnAccess Access { get; init; }
}

/// <summary>What a module did in the last days, the most often first.</summary>
public sealed class AddOnActivityResponse : ServiceResponse
{
    public required IReadOnlyList<AddOnActivity> Lines { get; init; }
}

/// <param name="Kind">In words.</param>
/// <param name="Milliseconds">How long one took on average. Null for what takes no time.</param>
public sealed record AddOnActivity(string Kind, string Detail, long Count, long? Milliseconds, DateTime Last, bool IsBad);

/// <summary>What the publisher of a module can switch, as it is for this company now.</summary>
public sealed class AddOnFeaturesResponse : ServiceResponse
{
    public required IReadOnlyList<AddOnFeature> Lines { get; init; }
    /// <summary>Null when nobody manages this installation.</summary>
    public AddOnManagement? Management { get; init; }
}

/// <param name="Source">Where the value comes from, in words.</param>
public sealed record AddOnFeature(string Key, string Name, string Value, string Source, bool IsDisabled);

public sealed class AddOnManagement
{
    public required string Publisher { get; init; }
    public DateTime? Checked { get; init; }
    /// <summary>After this only what was switched off in an emergency stays.</summary>
    public DateTime? Expires { get; init; }
    public required IReadOnlyList<AddOnConfiguration> History { get; init; }
}

/// <param name="Restores">The older version whose values it brought back.</param>
public sealed record AddOnConfiguration(long Version, DateTime Received, string? Notes, long? Restores);

public sealed class AddOnRequest : ServiceRequest
{
    public string? Id { get; set; }
    public string? Version { get; set; }
    /// <summary>What the person saw and agreed to, exactly as this page gave it.</summary>
    public string? Approval { get; set; }
    /// <summary>For removing: also its tables and settings.</summary>
    public bool EraseData { get; set; }
    /// <summary>The name of a <see cref="ReleaseChannel"/>, for following releases.</summary>
    public string? Channel { get; set; }
    public bool IsAutomatic { get; set; }
}

[Route("Services/AddOns/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(AddOnPermissions.Manage)]
public sealed class AddOnEndpoint(ModuleManager manager, ModuleStore store, ModuleRuntime runtime, UpdateDesk desk, ReleaseSource source, ModuleActivity activity, ModuleConfigurations configurations, ITextLocalizer texts) : ServiceEndpoint
{
    private const int ShownHistory = 50;
    private const int ShownDays = 7;
    private const int ShownConfigurations = 20;

    [HttpPost]
    public async Task<AddOnsResponse> List(CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken);
        var modules = await ModuleStore.InstalledAsync(connection, cancellationToken);
        var newer = (await desk.ModulesAsync(cancellationToken)).ToDictionary(one => one.Id);
        var withdrawn = await desk.WithdrawnAsync(cancellationToken);
        var history = await UpdateRecord.ReadAsync(connection, null, ShownHistory, cancellationToken);
        var names = new Dictionary<string, string> { [Release.CoreId] = "Lozema" };
        var installed = new List<InstalledAddOn>();
        var waiting = new List<WaitingAddOn>();
        var packages = await ModuleStore.PackagesAsync(connection, cancellationToken);
        foreach (var stored in packages)
        {
            // An older or newer package of an installed module belongs to the card of the module, unless somebody else signed it.
            if (modules.Find(one => one.Id == stored.Id && one.Version != stored.Version) is { } other
                && (stored.Version < other.Version || stored.Publisher == packages.Find(one => one.Id == other.Id && one.Version == other.Version)?.Publisher))
                continue;
            var module = modules.Find(one => one.Id == stored.Id && one.Version == stored.Version);
            ModuleManifest? manifest = null;
            try
            {
                manifest = (await ModuleStore.PackageAsync(connection, stored.Id, stored.Version, cancellationToken))?.Manifest;
            }
            catch (ModulePackageException) when (module is not null)
            {
                // Its problem says so. It stays in the list, so that somebody can remove it.
            }
            catch (ModulePackageException)
            {
                continue;
            }
            AddOnAccess? access = null;
            ModuleRefusalException? refused = null;
            try
            {
                access = manifest is null ? null : await AccessAsync(stored.Id, stored.Version, cancellationToken);
            }
            catch (ModuleRefusalException refusal)
            {
                // Its publisher was taken from the settings since it came.
                refused = refusal;
            }
            if (module is null)
            {
                if (manifest is not null)
                    waiting.Add(Waiting(manifest, stored, access, refused is not null ? [refused] : modules.Find(one => one.Id == stored.Id) is { } old
                        ? [new(ModuleObstacles.OtherPublisher, stored.Publisher ?? "-", packages.Find(one => one.Id == old.Id && one.Version == old.Version)?.Publisher ?? "-")]
                        : await manager.ObstaclesAsync(manifest, cancellationToken)));
                continue;
            }
            var next = newer.GetValueOrDefault(module.Id);
            var waits = module.IsAutomatic && next is { Obstacles.Count: 0 } && packages.Exists(one => one.Id == next.Id && one.Version == next.Version)
                && (await AccessAsync(next.Id, next.Version, cancellationToken)).IsNew;
            names[module.Id] = manifest is null ? module.Id : Said(manifest.Name);
            installed.Add(Installed(module, stored, manifest, access, next, waits, withdrawn.GetValueOrDefault(module.Id),
                [.. packages.Where(one => one.Id == module.Id && one.Version < module.Version).Select(one => one.Version).OrderDescending()],
                history.Find(one => one.Id == module.UpdateId)?.Step));
        }
        var people = connection.Query<(int Id, string Name)>("""SELECT "UserId", "DisplayName" FROM "Users" WHERE "UserId" = ANY(@ids)""", new { ids = history.Select(one => one.UserId ?? 0).Distinct().ToArray() }).ToDictionary(one => one.Id, one => one.Name);
        var sources = await source.ReadAsync(cancellationToken);
        var managed = await configurations.StatesAsync(cancellationToken);
        return new()
        {
            Installed = installed,
            Waiting = waiting,
            Core = await desk.CoreAsync(cancellationToken) is { } core
                ? new() { Version = core.Release.Version.ToString(), Notes = Said(core.Release.Notes, null), Unfit = [.. core.Unfit.Select(module => Said(module.Name))] } : null,
            History = [.. history.Select(one => new PastUpdate
            {
                Id = one.Id,
                Name = names.GetValueOrDefault(one.Target, one.Target),
                From = one.From?.ToString(),
                To = one.To.ToString(),
                Status = one.Status.ToString(),
                Problem = one.Problem is null ? null : AddOnObstacleTexts.Of(ModuleRefusalException.FromText(one.Problem), texts),
                Started = one.StartedDate,
                By = one.UserId is { } person ? people.GetValueOrDefault(person) : null,
                IsAutomatic = one.IsAutomatic,
            })],
            HasSource = source.HasAny || configurations.HasAddress,
            Looked = sources.Select(one => one.CheckedDate).Concat(managed.Select(one => one.CheckedDate)).Max(),
            SourceProblems = [.. sources.Select(one => (one.Name, one.Problem)).Concat(managed.Select(one => (Name: one.Publisher, one.Problem))).Where(one => one.Problem is not null).Distinct().Select(one => string.Format(CultureInfo.InvariantCulture, AddOnTexts.SourceProblem.ToString(texts), one.Name, one.Problem))],
        };
    }

    /// <summary>One file in a form. It is stored and read, and nothing of it runs.</summary>
    [HttpPost, RequiresRecentPassword, RequestSizeLimit(ModulePackage.LargestFile + 100_000), RequestFormLimits(MultipartBodyLengthLimit = ModulePackage.LargestFile + 100_000)]
    public Task<ServiceResponse> Upload(IFormFile file, CancellationToken cancellationToken) => RunAsync(async () =>
    {
        ArgumentNullException.ThrowIfNull(file);
        using var content = new MemoryStream((int)file.Length);
        await file.CopyToAsync(content, cancellationToken);
        await manager.AddAsync(content.ToArray(), SavedViews.IdOf(User), cancellationToken);
    });

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Discard(AddOnRequest request, CancellationToken cancellationToken) => RunAsync(() => manager.DiscardAsync(IdOf(request), VersionOf(request), cancellationToken));

    // From here on the work goes to its end, also when the browser is closed: half an installation helps nobody.

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Install(AddOnRequest request) => RunAsync(() => manager.InstallAsync(IdOf(request), VersionOf(request), request.Approval, SavedViews.IdOf(User), CancellationToken.None));

    /// <summary>What a version needs. A newer one is fetched for that, when it is not here yet.</summary>
    [HttpPost, RequiresRecentPassword]
    public async Task<AddOnAccessResponse> Access(AddOnRequest request, CancellationToken cancellationToken)
    {
        AddOnAccess? found = null;
        await RunAsync(async () =>
        {
            await desk.FetchAsync(IdOf(request), VersionOf(request), SavedViews.IdOf(User), cancellationToken);
            found = await AccessAsync(IdOf(request), VersionOf(request), cancellationToken);
        });
        return new() { Access = found! };
    }

    /// <summary>For a module that is installed and waits for somebody to agree.</summary>
    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Approve(AddOnRequest request) => RunAsync(() => manager.ApproveAsync(IdOf(request), request.Approval ?? "", CancellationToken.None));

    /// <summary>Without asking for the password again: when this is needed, seconds count, and it takes nothing away that cannot be switched on again.</summary>
    [HttpPost]
    public Task<ServiceResponse> StopNow(AddOnRequest request) => RunAsync(() => manager.StopNowAsync(IdOf(request), null, CancellationToken.None));

    [HttpPost]
    public async Task<AddOnActivityResponse> Activity(AddOnRequest request, CancellationToken cancellationToken) => new()
    {
        Lines = [.. (await activity.ReadAsync(request?.Id ?? "", DateTime.UtcNow.AddDays(-ShownDays), cancellationToken)).Select(one => new AddOnActivity(
            texts.Get("Site.AddOns.Did" + one.Kind), one.Detail, one.Count, one.Milliseconds > 0 ? one.Milliseconds / one.Count : null, one.Hour,
            one.Kind is ModuleActivityKind.Failure or ModuleActivityKind.Refused or ModuleActivityKind.Ended))],
    };

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> TurnOn(AddOnRequest request) => RunAsync(() => manager.ActivateAsync(IdOf(request), CancellationToken.None));

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> TurnOff(AddOnRequest request) => RunAsync(() => manager.DeactivateAsync(IdOf(request), CancellationToken.None));

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Remove(AddOnRequest request) => RunAsync(() => manager.RemoveAsync(IdOf(request), request.EraseData, CancellationToken.None));

    /// <summary>Fetches the version when it is not here yet.</summary>
    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Update(AddOnRequest request, CancellationToken cancellationToken) => RunAsync(() => desk.UpdateAsync(IdOf(request), VersionOf(request), request.Approval, SavedViews.IdOf(User), false, cancellationToken));

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> GoBack(AddOnRequest request) => RunAsync(() => manager.RollBackAsync(IdOf(request), VersionOf(request), request.Approval, SavedViews.IdOf(User), CancellationToken.None));

    [HttpPost, RequiresRecentPassword]
    public Task<ServiceResponse> Follow(AddOnRequest request, CancellationToken cancellationToken) => RunAsync(() => manager.FollowAsync(IdOf(request), Enum.TryParse<ReleaseChannel>(request.Channel, out var channel) ? channel : ReleaseChannel.Stable, request.IsAutomatic, cancellationToken));

    /// <summary>Asks the publishers now, as the job does once a day.</summary>
    [HttpPost]
    public Task<ServiceResponse> Look(CancellationToken cancellationToken) => RunAsync(async () =>
    {
        await source.RefreshAsync(cancellationToken);
        await configurations.RefreshAsync(cancellationToken);
    });

    [HttpPost]
    public async Task<AddOnFeaturesResponse> Features(AddOnRequest request, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken);
        var id = request?.Id ?? "";
        var version = (await ModuleStore.InstalledAsync(connection, cancellationToken)).Find(one => one.Id == id)?.Version;
        var stored = (await ModuleStore.PackagesAsync(connection, cancellationToken)).Find(one => one.Id == id && one.Version == version);
        if (stored is null || await ModuleStore.PackageAsync(connection, id, stored.Version, cancellationToken) is not { } package)
            return new() { Lines = [] };
        var state = (await configurations.StatesAsync(cancellationToken)).FirstOrDefault(one => one.Publisher == stored.Publisher);
        return new()
        {
            Lines = [.. configurations.Values(package.Manifest, stored.Publisher, CompanyRow.FirstId).Select(one => new AddOnFeature(one.Feature.Key, Said(one.Feature.Name),
                one.Value.ValueKind switch
                {
                    System.Text.Json.JsonValueKind.True => AddOnTexts.FeatureOn.ToString(texts),
                    System.Text.Json.JsonValueKind.False => AddOnTexts.FeatureOff.ToString(texts),
                    _ => one.Value.ToString(),
                }, texts.Get("Site.AddOns.From" + one.Source), one.Source == FeatureSource.Disabled))],
            Management = state is null ? null : new()
            {
                Publisher = state.Publisher,
                Checked = state.CheckedDate,
                Expires = state.Current?.Expires?.UtcDateTime,
                History = [.. (await configurations.HistoryAsync(state.Publisher, ShownConfigurations, cancellationToken)).Select(one =>
                    new AddOnConfiguration(one.Configuration.Version, one.ReceivedDate, Said(one.Configuration.Notes, null), one.Configuration.Restores))],
            },
        };
    }

    [HttpPost]
    public async Task<AddOnStepResponse> Step(AddOnRequest request, CancellationToken cancellationToken)
    {
        await using var connection = await store.OpenAsync(cancellationToken);
        var last = (await UpdateRecord.ReadAsync(connection, request?.Id ?? "", 1, cancellationToken)).FirstOrDefault();
        return new() { Step = last is { Status: UpdateStatus.Running } ? Said(last.Step) : null };
    }

    private async Task<ServiceResponse> RunAsync(Func<Task> work)
    {
        try
        {
            await work();
            return new();
        }
        catch (ModuleRefusalException refusal)
        {
            throw new ValidationError(refusal.Code, null, AddOnObstacleTexts.Of(refusal, texts));
        }
    }

    private static string IdOf(AddOnRequest request) => request?.Id is { Length: > 0 } id ? id : throw new ModuleRefusalException(ModuleObstacles.NotFound);
    private static SemanticVersion VersionOf(AddOnRequest request) => SemanticVersion.TryParse(request.Version, out var version) ? version : throw new ModuleRefusalException(ModuleObstacles.NotFound);

    private static string Said(ModuleText text) => text.In(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
    private static string? Said(ModuleText? text, string? otherwise) => text is null ? otherwise : Said(text);
    private string Said(UpdateStep step) => texts.Get("Site.AddOns.Step" + step);
    private static List<string> DependenciesOf(ModuleManifest? module) => [.. (module?.Dependencies ?? new Dictionary<string, VersionRange>()).Select(one => $"{one.Key} {one.Value}")];
    private static List<string> RightsOf(ModuleManifest? module) => [.. (module?.Rights ?? []).Select(right => Said(right.Name))];

    private async Task<AddOnAccess> AccessAsync(string id, SemanticVersion version, CancellationToken cancellationToken)
    {
        var (package, needed, approved) = await manager.NeedsAsync(id, version, cancellationToken);
        return new()
        {
            IsInside = needed.IsInside,
            AsksForInside = needed.IsInside && !approved.IsInside,
            Servers = [.. package.Manifest.Access.Network.Select(one => new AddOnServer(one.Host, Said(one.Reason), !approved.Network.Contains(one.Host)))],
            Events = [.. needed.Events.Select(name => new AddOnEvent(name, !approved.Events.Any(one => ModuleRegistration.Fits(one, name))))],
            IsNew = approved.Missing(needed).Count > 0,
            Approval = needed.ToText(),
        };
    }

    private WaitingAddOn Waiting(ModuleManifest manifest, StoredPackage stored, AddOnAccess? access, IReadOnlyList<ModuleRefusalException> obstacles) => new()
    {
        Id = manifest.Id,
        Name = Said(manifest.Name),
        About = Said(manifest.Description),
        Version = manifest.Version.ToString(),
        Publisher = manifest.Publisher,
        SignedBy = stored.Publisher,
        License = manifest.License,
        Homepage = manifest.Homepage?.AbsoluteUri,
        Core = manifest.Core.ToString(),
        Dependencies = DependenciesOf(manifest),
        Rights = RightsOf(manifest),
        HasFeatures = manifest is { Features.Count: > 0 },
        Access = access,
        Obstacles = [.. obstacles.Select(obstacle => AddOnObstacleTexts.Of(obstacle, texts))],
    };

    private InstalledAddOn Installed(InstalledModule module, StoredPackage stored, ModuleManifest? manifest, AddOnAccess? access, AvailableUpdate? newer, bool waits, ModuleText? withdrawn, IReadOnlyList<SemanticVersion> older, UpdateStep? step) => new()
    {
        Id = module.Id,
        Name = manifest is null ? module.Id : Said(manifest.Name),
        About = manifest is null ? "" : Said(manifest.Description),
        Version = module.Version.ToString(),
        Publisher = manifest?.Publisher ?? "",
        SignedBy = stored.Publisher,
        License = manifest?.License ?? "",
        Homepage = manifest?.Homepage?.AbsoluteUri,
        Core = manifest?.Core.ToString() ?? "",
        Dependencies = DependenciesOf(manifest),
        Rights = RightsOf(manifest),
        HasFeatures = manifest is { Features.Count: > 0 },
        Access = access,
        IsActive = module.IsActive,
        Stopped = module.Stopped is null ? null : AddOnObstacleTexts.Of(ModuleRefusalException.FromText(module.Stopped), texts),
        InstalledDate = module.InstalledDate,
        Step = step is null ? null : Said(step.Value),
        Channel = module.Channel.ToString(),
        IsAutomatic = module.IsAutomatic,
        Withdrawn = Said(withdrawn, null),
        Older = [.. older.Select(version => version.ToString())],
        Newer = newer is null ? null : new()
        {
            Version = newer.Version.ToString(),
            Channel = newer.Channel.ToString(),
            Notes = Said(newer.Notes, null),
            Obstacles = [.. newer.Obstacles.Select(obstacle => AddOnObstacleTexts.Of(obstacle, texts))],
            WaitsForApproval = waits,
        },
        // An emergency stop is said once.
        Problem = module.Problem is null || module.Problem == module.Stopped ? null : AddOnObstacleTexts.Of(ModuleRefusalException.FromText(module.Problem), texts),
        Address = runtime.Current.Running.TryGetValue(module.Id, out var running) && running.Runner.Registration.Find(ModuleCallKind.Page, "") is not null ? $"~/m/{module.Id}" : null,
    };
}
