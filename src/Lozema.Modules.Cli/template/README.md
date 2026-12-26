# __NAME_EN__

A module for Lozema.

- `src/module.json` says what it is, which versions of Lozema it fits, and which rights it brings.
- `src/__NAME__Module.cs` names its pages, actions and events.
- `src/texts/` holds every text in Arabic and English.
- `src/migrations/` holds its tables, one numbered pair of files for each change.

```sh
export LOZEMA_TEST_DATABASE="Host=localhost;Database=postgres;Username=lozema_test;Password=..."
dotnet run --project tests
lozema-module pack .
```
