using System.Reflection;
using System.Text.Json;

namespace Lozema.Modules;

/// <summary>
/// Leads each call to the right method of a module. The application uses it, and so do tests; a module never needs it.
/// </summary>
public sealed class ModuleApplication
{
    private readonly LozemaModule module;
    private readonly Builder parts;

    /// <summary>Asks the module what it offers. Throws <see cref="ModulePackageException"/> when that does not fit the manifest.</summary>
    public ModuleApplication(LozemaModule module, ModuleManifest manifest)
    {
        ArgumentNullException.ThrowIfNull(module);
        ArgumentNullException.ThrowIfNull(manifest);
        this.module = module;
        parts = new();
        module.Configure(parts);
        Registration = new(Entries(parts.Pages), Entries(parts.Actions), Entries(parts.Parts), [.. parts.Events.Select(one => one.Name).Distinct()]);
        parts.Problems.AddRange(Registration.Problems(manifest));
        if (parts.Problems.Count > 0)
            throw new ModulePackageException(parts.Problems);

        static IReadOnlyList<ModuleEntry> Entries<T>(Dictionary<string, (string? Right, T Handler)> from) => [.. from.Select(one => new ModuleEntry(one.Key, one.Value.Right))];
    }

    /// <summary>What the module offers.</summary>
    public ModuleRegistration Registration { get; }

    /// <summary>Makes the one module class of an assembly.</summary>
    public static LozemaModule Make(Assembly assembly)
    {
        ArgumentNullException.ThrowIfNull(assembly);
        var found = assembly.GetExportedTypes().Where(type => type.IsSubclassOf(typeof(LozemaModule)) && !type.IsAbstract).ToList();
        return found is [var only] && only.GetConstructor(Type.EmptyTypes) is not null
            ? (LozemaModule)Activator.CreateInstance(only)!
            : throw new ModulePackageException($"{assembly.GetName().Name} must hold exactly one public class that inherits from LozemaModule and has a constructor without arguments. Found: {found.Count}.");
    }

    /// <summary>Runs a call. Whoever calls has checked the right of the person before.</summary>
    public async Task<ModuleReply> RunAsync(ModuleCall call, IModuleContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(call);
        switch (call.Kind)
        {
            case ModuleCallKind.Page:
                return Drawn(await Found(parts.Pages)(call.Request, context, cancellationToken).ConfigureAwait(false));
            case ModuleCallKind.Part:
                return Drawn(await Found(parts.Parts)(call.Request, context, cancellationToken).ConfigureAwait(false));
            case ModuleCallKind.Action:
                var answer = await Found(parts.Actions)(call.Request, context, cancellationToken).ConfigureAwait(false);
                return new() { Data = JsonSerializer.SerializeToElement(answer, answer?.GetType() ?? typeof(object), ModuleJson.Options) };
            case ModuleCallKind.Event:
                var happened = call.Request.Read<ModuleEvent>();
                foreach (var (name, hear) in parts.Events.Where(one => ModuleRegistration.Fits(one.Name, happened.Name)))
                    await hear(happened, context, cancellationToken).ConfigureAwait(false);
                return new();
            default:
                await StepAsync(call, context, cancellationToken).ConfigureAwait(false);
                return new();
        }

        T Found<T>(Dictionary<string, (string? Right, T Handler)> from) =>
            from.TryGetValue(call.Name, out var found) ? found.Handler : throw new InvalidOperationException($"The module has no {call.Kind} \"{call.Name}\".");
    }

    private Task StepAsync(ModuleCall call, IModuleContext context, CancellationToken cancellationToken) => call.Name switch
    {
        ModuleSteps.Installed => module.InstalledAsync(context, cancellationToken),
        ModuleSteps.Updated => module.UpdatedAsync(context, SemanticVersion.Parse(call.Request["previous"] ?? ""), cancellationToken),
        ModuleSteps.Activated => module.ActivatedAsync(context, cancellationToken),
        ModuleSteps.Check => module.CheckAsync(context, cancellationToken),
        ModuleSteps.Deactivated => module.DeactivatedAsync(context, cancellationToken),
        ModuleSteps.Removing => module.RemovingAsync(context, cancellationToken),
        _ => throw new InvalidOperationException($"There is no step \"{call.Name}\"."),
    };

    private static ModuleReply Drawn(ModuleView view) => new() { Title = view.Title, Html = view.Body.ToString(), Scripts = view.Scripts, Styles = view.Styles };

    private sealed class Builder : IModuleBuilder
    {
        public Dictionary<string, (string? Right, ModuleViewHandler Handler)> Pages { get; } = [];
        public Dictionary<string, (string? Right, ModuleActionHandler Handler)> Actions { get; } = [];
        public Dictionary<string, (string? Right, ModuleViewHandler Handler)> Parts { get; } = [];
        public List<(string Name, ModuleEventListener Hear)> Events { get; } = [];
        public List<string> Problems { get; } = [];

        public IModuleBuilder Page(string name, string? right, ModuleViewHandler draw) => Add(Pages, "page", name, right, draw);

        public IModuleBuilder Action(string name, string? right, ModuleActionHandler run) => Add(Actions, "action", name, right, run);

        public IModuleBuilder Part(string place, string name, string? right, ModuleViewHandler draw) => Add(Parts, "part", $"{place}/{name}", right, draw);

        public IModuleBuilder On(string eventName, ModuleEventListener hear)
        {
            Events.Add((eventName, hear));
            return this;
        }

        private Builder Add<T>(Dictionary<string, (string? Right, T Handler)> to, string kind, string name, string? right, T handler)
        {
            if (!to.TryAdd(name, (right, handler)))
                Problems.Add($"{kind} \"{name}\" stands there twice.");
            return this;
        }
    }
}
