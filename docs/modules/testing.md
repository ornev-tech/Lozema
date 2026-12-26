# Test a module

`Lozema.Modules.Testing` makes the package, installs it into a new PostgreSQL database, switches it on, and sends calls the way the application does. Nothing is imitated, so rights, migrations and the separation of companies are really tried.

```sh
export LOZEMA_TEST_DATABASE="Host=localhost;Database=postgres;Username=lozema_test;Password=..."
dotnet run --project tests
```

The user must be allowed to create databases, and other users for `isolated: true`, which also needs Linux 6.2 or newer. Each `ModuleTestHost` makes one and removes it. **Never name a server with real data here.**

When the user is a superuser, the kit makes an ordinary user for the test, because PostgreSQL does not separate companies for a superuser.

| Method | What it does |
| --- | --- |
| `ModuleTestHost.StartAsync()` | Finds `module.json` above the tests, installs and starts the module. `needed` takes packages of other modules. `isolated: true` runs it in a closed process. |
| `PageAsync(name, person, query)` | Draws a page. `ModuleAccessException` without the right |
| `ActionAsync(name, body, person)` | Runs an action. A mistake of the person comes as `ModuleProblem` |
| `PartAsync(place, name, person, query)` | Draws a part |
| `RaiseAsync(eventName, data)` | An event, as the application would send it |
| `PublishedAsync()` | What the module told others |
| `Answer` | Answers in the place of the servers that the module asks. Without it, every request fails. |
| `SetFeatures(values)` | Gives [features](features.md) other values than their defaults |
| `Database(company)` | The tables, as the module sees them for a company |
| `CheckMigrationsAsync()` | Takes back all migrations, looks for leftovers, and runs them again |
| `RestartAsync()` | Off and on again |
| `UpdateAsync(newer)`, `RollBackAsync(older)` | Another version, as on a server. `ModuleRefusalException` says why not. `PackageOf(folder)` makes the packages. |

`new TestPerson("Edit") { CompanyId = 2, Language = "en" }` is somebody with this right and those it implies.

## What to test at least

1. Somebody without the right gets nothing, for every page and action.
2. A second company does not see the rows of the first.
3. A wrong request is refused with a `ModuleProblem` that names the field.
4. `CheckMigrationsAsync()`.
5. From the second version on: the update from the version before, with rows in the tables.
6. Both sides of every feature that is a switch.
7. All of it with `isolated: true` too, unless your module is only for servers that trust you.

[The tests of the example](../../examples/modules/Announcements/tests/AnnouncementsTests.cs) do all seven.
