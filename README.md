# Lozema

[العربية](README.ar.md)

An open design system for business applications, made for Arabic first and complete in English: styles and themes, React components, a data grid, and an admin application on ASP.NET Core.

**In development.** Nothing has been released, and there is no package on npm or NuGet yet. Names and looks can still change.

## What you get

- Arabic from right to left and English from left to right, in the same components. Dates, numbers, money, search and order follow the language.
- Six themes and a mode with high contrast, made of tokens. Change them, or make your own in the theme editor.
- Components for buttons, fields, choices, dates, dialogs, messages, forms, charts and much data, with types.
- A grid for lists with thousands of rows.
- Keyboard and screen readers considered in every part. The goal is WCAG 2.2, level AA.
- The MIT license. The two fonts come with the SIL Open Font License.

You do not need the Lozema server, its database or its admin application to use the library.

## Use the components in your application

The packages are not published. Make them from the source, which takes about a minute. You need Node 22 and pnpm 10.

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm packages
```

Copy the files from `artifacts/packages` into a folder `packages` of your application and install them there:

```sh
npm install ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz react react-dom
```

Write `<html lang="ar" dir="rtl" data-lz-theme="azure-accessible">`, or `lang="en" dir="ltr"` for English. Then:

```tsx
import '@lozema/core/styles.css';
import { Button, LozemaProvider } from '@lozema/react';

export const App = () => (
  <LozemaProvider language="en">
    <Button variant="main" icon="check">Save</Button>
  </LozemaProvider>
);
```

[Getting started](docs/guides/en/getting-started.md) goes on from here. [examples/react-app](examples/react-app/README.md) is a complete small application.

## Packages

| Package | What it is | Installs |
| --- | --- | --- |
| `@lozema/core` | Styles, themes, fonts, icons, text and date functions. No framework | nothing |
| `@lozema/react` | The React components | `@lozema/core` |
| `@lozema/bridge` | The look and the keyboard of the data grid, and of the free admin framework | `@lozema/core` |
| `Lozema.AspNetCore` | Language, theme, files and error pages for ASP.NET Core | nothing beyond .NET 10 |

## Guides

| For applications | For Lozema itself |
| --- | --- |
| [Getting started](docs/guides/en/getting-started.md), [install the application with Docker](docs/guides/en/docker.md) | [Architecture](docs/guides/en/architecture.md) |
| [React components](docs/guides/en/react.md) | [Working on Lozema](docs/guides/en/developer.md) |
| [Design system](docs/guides/en/design-system.md) | [Contributing a component](docs/guides/en/contributing-components.md) |
| [Themes](docs/guides/en/themes.md) | [Testing](docs/guides/en/testing.md) |
| [Arabic and right to left](docs/guides/en/arabic-rtl.md) | [Versions and migration](docs/guides/en/versioning-migration.md) |
| [Accessibility](docs/guides/en/accessibility.md) | [Licenses](docs/guides/en/licenses.md) |
| [C# and ASP.NET Core](docs/guides/en/csharp.md), [write a module](docs/guides/en/modules.md), [the free admin framework](docs/guides/en/serenity.md) | [State of the work](docs/IMPLEMENTATION-STATUS.md) |

`pnpm build --web` makes the website of the component library, with a live example of each component, in `docs/library/dist/site`.

## The admin application

[examples/Lozema.Admin](examples/Lozema.Admin/README.md) uses everything here: people and roles, products, orders, reports, tasks and settings, on .NET 10 and PostgreSQL. It has its own instructions.

## Take part

Read [CONTRIBUTING.md](CONTRIBUTING.md). For a fault in security read [SECURITY.md](SECURITY.md) first. Changes are in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). The work of others is named in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
