# Announcements

The example module of Lozema. It has a page with a form, a page with search, sorting and pages from the components of the application ([React components in a module](../../../docs/modules/react.md)), a table for each company, rights, a menu line, a part of the dashboard, a listener for changed orders, and texts in Arabic and English.

`src/` holds the module and `tests/` its tests. The guide is in [docs/modules](../../../docs/modules/README.md).

```sh
dotnet run --project src/Lozema.Modules.Cli -- pack examples/modules/Announcements --out artifacts/modules
```
