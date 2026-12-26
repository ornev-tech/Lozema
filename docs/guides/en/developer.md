# Working on Lozema

For people who change Lozema itself. To use it in your application, read [Getting started](getting-started.md).

## Set up

You need Node 22 and pnpm 10. The .NET 10 SDK is needed for the C# parts only, PostgreSQL 18 for the tests of the application only.

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build --web
```

`pnpm build` without `--web` builds the C# projects too.

## Look at the library

`pnpm build --web` writes the website of the library to `docs/library/dist/site`. Open it with any server for files:

```sh
npx --yes http-server docs/library/dist/site -p 8080
```

Then open `http://localhost:8080/ar/index.html`.

## Before you push

```sh
pnpm check
pnpm test
pnpm check:size
pnpm check:packages
```

| Command | What it does |
| --- | --- |
| `pnpm check` | Lint, types, design rules, names, licenses |
| `pnpm test` | Tests of functions and of components in a browser |
| `pnpm check:size` | Download sizes against their limits |
| `pnpm check:packages` | Makes the packages, installs them in an empty folder outside, and uses them |
| `pnpm check:visual` | Pictures before and after your change |

## Where things are

- A component: styles in `src/Lozema.Core/components/`, React in `src/Lozema.React/`, tests in `tests/browser/`.
- Its page in the library: `docs/library/site/`.
- These guides: `docs/guides/ar` and `docs/guides/en`. The website is made from the same files.

The details of every check are in [docs/development](../../development/README.md).
