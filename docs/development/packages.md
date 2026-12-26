# The npm packages

`@lozema/core`, `@lozema/react` and `@lozema/bridge` can be used without this repository, the server, the database or the admin application. Nothing is published: npm refuses because of `"private": true`, and `pnpm check:packages` fails when that line is gone.

## Make and try them

| Command | What it does |
| --- | --- |
| `pnpm packages` | Builds and writes three `.tgz` files to `artifacts/packages`. Another folder can follow the command |
| `pnpm packages:modules` | The same, and the five .NET packages for whoever writes a [module](../guides/en/modules.md), all in one folder. Needs the .NET 10 SDK. `tests/modules/scaffold.mjs` starts, tests and signs a module with nothing but them |
| `pnpm check:packages` | After `pnpm build --web`. Copies [examples/react-app](../../examples/react-app/README.md) to an empty folder outside, installs the packages with npm, checks data, types and needed packages, compiles the examples of the guides, draws on a server, builds, and uses the application in Chromium. `--keep` after `node tests/packages/install.mjs` leaves the folder there |
| `pnpm check:csharp` | Starts the application of the [C# guide](../guides/en/csharp.md) in an empty folder and asks for both languages |

Inside the workspace the types of a package are its sources. `build/packages.mjs` makes type files for the packed package and changes `exports` to them, so there is one list of exports. A new entry in `exports` needs nothing else.

What is bundled into a file stands in `devDependencies`, and its full license goes into `dist/THIRD-PARTY-LICENSES.txt`. The build reads from the bundler what is really inside and stops when `THIRD-PARTY-NOTICES.md` does not name it. What an application has to install stands in `dependencies` or `peerDependencies`, and `tests/packages/metadata.mjs` has the short list of what is allowed there.

## Measured on 2026-12-24

After gzip, without React unless it says so. The limits are in `tests/packages/shaking.mjs`.

| An application that uses | Scripts | Limit |
| --- | --- | --- |
| One function of the core | 2.0 KB | 2.5 KB |
| One button | 7.3 KB | 11 KB |
| A form with five fields | 15.1 KB | 22 KB |
| Everything in the main file of `@lozema/react` | 37.0 KB | 40 KB |
| The example application, with React, the data grid and a chart | 131.7 KB, and 25.4 KB of styles | - |

| Package | File to install | Installs |
| --- | --- | --- |
| `@lozema/core` | 335 KB, most of it fonts | nothing |
| `@lozema/react` | 267 KB | `@lozema/core` |
| `@lozema/bridge` | 64 KB | `@lozema/core` |

## When the owner decides to release

1. The organization `lozema` on npm belongs to the owner since 2026-12-24, so nobody else can publish under `@lozema`. Whoever publishes needs a second factor there.
2. Decide the first version, and set it in the three `package.json` files. They always have the same one.
3. Take out `"private": true`, and the rule about it in `tests/packages/metadata.mjs`.
4. Give the changelog the version and the date.
5. Take the sentences "not released" out of `README.md`, `README.ar.md`, the packages' own `README.md` and the guides.
6. Publish the files of `pnpm packages`, from GitHub with npm's trusted publishing, so that no key is stored. That workflow does not exist yet, on purpose.

The C# projects have no NuGet settings beyond their description. They would follow the same steps.
