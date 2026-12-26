using Lozema.Modules;

namespace Lozema.Modules.Probe;

/// <summary>Writes down everything that happens to it. A text with the key <c>fail:&lt;step&gt;</c> makes that step fail.</summary>
public sealed class ProbeModule : LozemaModule
{
    public override void Configure(IModuleBuilder module)
    {
        ArgumentNullException.ThrowIfNull(module);
        module
            .Page("", "See", (request, context, _) => Task.FromResult(new ModuleView("Probe", $"<p>{context.Caller.Name}: {request["say"]}</p>")))
            .Page("open", null, (_, context, _) => Task.FromResult(new ModuleView("Open", $"<p>{string.Join(',', context.Caller.Rights)}</p>") { Scripts = ["probe.js"] }))
            .Page("problem", null, (_, _, _) => throw new ModuleProblem("Something to put right."))
            .Page("broken", null, (_, _, _) => throw new InvalidOperationException("inner detail"))
            .Action("echo", "Do", (request, _, _) => Task.FromResult<object?>(request.Body))
            .Action("features", null, (_, context, _) => Task.FromResult<object?>(new { all = context.Features.ToJson(), isOn = context.Features.IsOn("new-board"), most = context.Features.Number("most-rows"), look = context.Features.Text("look") }))
            .Action("problem", null, (_, _, _) => throw new ModuleProblem("The name is missing.", "name"))
            .Action("broken", null, (_, _, _) => throw new InvalidOperationException("inner detail"))
            // It does not listen when it is asked to stop.
            .Action("slow", null, async (_, _, _) => { await Task.Delay(TimeSpan.FromSeconds(20), CancellationToken.None); return null; })
            .Action("tell", null, async (request, context, cancellationToken) => { await context.Events.PublishAsync("told", request.Body, cancellationToken); return null; })
            .Action("sql", null, async (request, context, cancellationToken) => await context.Database.RunAsync([ModuleCommand.Of(request.Read<Command>().Sql)], cancellationToken))
            .Action("attack", null, Attacks.TryAsync)
            .Action("ask", null, async (request, context, cancellationToken) =>
            {
                var asked = request.Read<Asked>();
                try
                {
                    var reply = await context.Network.SendAsync(new(asked.Method ?? "GET", asked.Address) { Headers = asked.Headers ?? [] }, cancellationToken);
                    return $"{reply.Status} {reply.Text()}";
                }
                catch (ModuleNetworkException error)
                {
                    return "refused: " + error.Message;
                }
            })
            .Part(ModulePlaces.Home, "part", "See", (_, _, _) => Task.FromResult(new ModuleView("Probe part", $"<p>from the module</p>")))
            .Part(ModulePlaces.Home, "broken", null, (_, _, _) => throw new InvalidOperationException("inner detail"))
            .On("core/administration.role/*", (happened, context, cancellationToken) => WriteAsync(context, $"{happened.Name} {happened.Read<CoreRecordEvent>().RecordId}", cancellationToken))
            .On("test.other/told", (happened, context, cancellationToken) => WriteAsync(context, "heard", cancellationToken));
    }

    public override Task InstalledAsync(IModuleContext context, CancellationToken cancellationToken) => WriteAsync(context, "installed", cancellationToken);
    public override Task UpdatedAsync(IModuleContext context, SemanticVersion previous, CancellationToken cancellationToken) => WriteAsync(context, $"updated from {previous}", cancellationToken);
    public override Task CheckAsync(IModuleContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(context);
        return context.Text("fail:check") is "yes" ? throw new InvalidOperationException("Failed in check.") : Task.CompletedTask;
    }
    public override Task ActivatedAsync(IModuleContext context, CancellationToken cancellationToken) => WriteAsync(context, "activated", cancellationToken);
    public override Task DeactivatedAsync(IModuleContext context, CancellationToken cancellationToken) => WriteAsync(context, "deactivated", cancellationToken);
    public override Task RemovingAsync(IModuleContext context, CancellationToken cancellationToken) => WriteAsync(context, "removing", cancellationToken);

    private static async Task WriteAsync(IModuleContext context, string step, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(context);
        await context.Database.ExecuteAsync("INSERT INTO steps (step) VALUES (@step)", new { step }, cancellationToken);
        if (context.Text("fail:" + step) is "yes")
            throw new InvalidOperationException($"Failed in {step}.");
    }

    private sealed record Command(string Sql);
    private sealed record Asked(Uri Address, string? Method, Dictionary<string, string>? Headers);
}
