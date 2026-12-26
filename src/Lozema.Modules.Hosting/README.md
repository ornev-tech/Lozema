# Lozema.Modules.Hosting

Checks, installs, starts and stops Lozema modules in an ASP.NET Core application on PostgreSQL.

```csharp
services.AddLozemaModules<MyModuleHost>(configuration, options => options.ConnectionString = …);
await app.Services.GetRequiredService<ModuleRuntime>().RefreshAsync(cancellationToken);
```

`IModuleHost` connects it with the audit log and the rights of the application. `ModuleManager` installs and removes, `ModuleRuntime` runs calls, and `ModuleEventPump` delivers events. It needs five tables, see `docs/modules/operating.md` of the [repository](https://github.com/Lozema/Lozema).

A module runs with the rights of the application. Only packages of publishers in `Modules:TrustedPublishers` are taken.
