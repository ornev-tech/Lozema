# Working with Serenity Free <!-- dependency-note -->

Lozema's admin application stands on Serenity Free, an open framework for ASP.NET Core with the MIT license. `Lozema.Bridge` gives its lists, forms and dialogs the Lozema look. It replaces no part of the framework and contains nothing of its paid edition. <!-- dependency-note -->

## Which way to choose

| You have | Use |
| --- | --- |
| A React application without the framework | [React components](react.md). Skip this page |
| Lists and forms of the framework | The bridge. Your pages stay as they are |
| A page of the framework with one special part | The bridge, and a React component inside that page |

## Add the bridge to an application

Reference the two projects from a copy of this repository. They are not on NuGet yet.

```sh
pnpm build --web
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.AspNetCore/Lozema.AspNetCore.csproj
dotnet add MyApp.csproj reference ../Lozema/src/Lozema.Bridge/Lozema.Bridge.csproj
```

Then write two lines in the head of your layout. The partial view loads the styles and scripts in the right order.

```html
<link rel="stylesheet" href="~/_content/Lozema/lozema-core.css" asp-append-version="true">
<partial name="_LozemaBridge" />
```

From then on every grid and every form of the framework is adapted. No page has to change.

## Lists

`ListGrid` of `@lozema/bridge/list-grid` is a list whose search and filters stand above it in React, and which shows cards on a phone. `editCells`, `loadWhileScrolling` and `adaptTree` of `@lozema/bridge/rows` add editing in the list, long lists and trees. The [README of the bridge](../../../src/Lozema.Bridge/README.md) describes them all, with their limits.

## React inside a page of the framework

`connectReact` of `@lozema/bridge/react` puts an editor of the framework into a Lozema `Field`, or a React component into a dialog of the framework. The live examples are in [examples/Lozema.Admin](../../../examples/Lozema.Admin/README.md).

## Versions

The bridge is built and tested with version 10.19.0 of the framework. Another version may work, but no check says so.
