# Lozema.Modules.Testing

Runs a Lozema module in a test as the application does: it makes the package, installs it into a new PostgreSQL database and switches it on.

```csharp
await using var host = await ModuleTestHost.StartAsync();
await host.ActionAsync("save", new { title = "Hello" }, new TestPerson("Manage"));
Assert.Contains("Hello", (await host.PageAsync()).Html);
```

Set `LOZEMA_TEST_DATABASE` to a PostgreSQL server for tests. Each host makes a database of its own and removes it.
The guide is in `docs/modules/testing.md` of the [repository](https://github.com/Lozema/Lozema).
