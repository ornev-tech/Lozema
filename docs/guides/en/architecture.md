# Architecture

The parts of Lozema, what each may know about the others, and where a file belongs.

## The parts

| Folder | Package | What it is | Needs |
| --- | --- | --- | --- |
| `src/Lozema.Core` | `@lozema/core` | Tokens, themes, fonts, icons, styles, text functions | nothing |
| `src/Lozema.React` | `@lozema/react` | React components | the core, React 19 |
| `src/Lozema.Bridge` | `@lozema/bridge` and a C# project | The look and behavior for SleekGrid and for the free admin framework | the core |
| `src/Lozema.AspNetCore` | C# project | Language, themes, files and error pages on the server | .NET 10 |
| `src/Lozema.Modules*` | C# projects | The module system of the admin application | .NET 10, PostgreSQL |
| `examples/Lozema.Admin` | - | The admin application | all of the above |
| `examples/react-app` | - | An application that knows only the packages | the three npm packages |
| `docs/library`, `docs/theme-editor` | - | The website of the library and the theme editor | core, React |

## One direction

A part may use what stands above it in the table, never what stands below. The core knows no framework. The React components know no server, no address and no table of a database: data comes in as properties, and what a person does goes out as events. A check of the packed files fails when they name the admin application or need a package that nobody declared.

## Styles

Components have plain CSS classes that begin with `lz-`. The same classes serve React, Razor pages and plain HTML. Components take every value from tokens, and themes set the tokens. The styles of the admin framework lie in a cascade layer below, so that Lozema wins without long selectors.

## Files

Each group of React components is a file of its own. All of them share the settings of the main file, such as the language, and the build refuses a second copy. Parts that few pages need, such as the editor for formatted text, never load by accident.

## What is outside of this repository

Paid modules and the services around them live elsewhere. The library and the admin application work completely without them, and a check keeps their code out.

## Decisions

The reasons are in [architecture-proposal.md](../../../study/v1/results/architecture-proposal.md). What is built and what is open is in [IMPLEMENTATION-STATUS.md](../../IMPLEMENTATION-STATUS.md).
