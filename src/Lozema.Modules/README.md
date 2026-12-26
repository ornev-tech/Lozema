# Lozema.Modules

What a module of a Lozema application is written with. It depends on no other package.

```csharp
public sealed class HelloModule : LozemaModule
{
    public override void Configure(IModuleBuilder module) => module
        .Page("", null, (request, context, _) => Task.FromResult(new ModuleView(context.Text("title"), $"<p>{context.Caller.Name}</p>")));
}
```

`lozema-module new acme.hello` from the package `Lozema.Modules.Cli` makes a complete start. The guide and the reference are in `docs/modules/` of the [repository](https://github.com/Lozema/Lozema).
