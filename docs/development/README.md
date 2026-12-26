# Working on Lozema

Everything needed is in this repository. No file from another computer is used.

## Start

Needs Node 22, pnpm 10 and the .NET 10 SDK. The tests of the server and of the application need PostgreSQL 18.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium   # once, for the browser checks
pnpm build                              # everything; --web or --dotnet for one half
pnpm check                              # lint, types, design rules, branding, licenses
pnpm test                               # unit and browser tests
pnpm test:app                           # the real application in a browser, see below
pnpm check:size                         # download size limits
pnpm check:packages                     # the packages in an application outside, after a build
pnpm check:speed                        # how fast the components react
pnpm check:visual                       # pictures of the shared values, in artifacts/visual/
dotnet test --solution Lozema.slnx -c Release --no-build
```

The approved design runs with `sh study/v1/haly-theme/build.sh`; open `study/v1/haly-theme/app/index.html`.

The component library site is built by `pnpm build` into `docs/library/dist/site`. Serve that folder with any static server and open `ar/index.html`. A new component needs an entry in `docs/library/site/catalog.mjs` and an example in `docs/library/site/samples.tsx`; a test fails without them. How the site stays quick, and its measurements: [library-speed.md](library-speed.md).

Oldest supported browsers: Chrome and Edge 120, Firefox 128, Safari 17. The build targets them. The required checks use Chromium. After each merge into `develop` that touches the components or the application, the workflow "Other browsers" runs their tests in Firefox and in WebKit, the engine of Safari; the label `other-browsers` does it on a pull request, and `LZ_BROWSER=firefox pnpm test:browser` (or `test:app`) does it on your machine. Those two keep the cookies of a sign-in only on a secure address, so `test:app` then opens the application through a small HTTPS proxy with a key made for that run. The speed tests run only in Chromium, because only there can a test slow the connection and count what arrives. That does not replace a look at real devices.

### Tests of the real application

`tests/app/` opens the published application in a browser, with its own server and a new PostgreSQL database that is removed at the end. A page counts as tested only here; the tests in `tests/browser/` see components alone.

`speed.test.ts` runs alone after the others and opens the pages as a phone with a usual connection does on a first visit, and compares time, movement and bytes with `study/v1/results/quality-plan.md`. When it fails, repair the page; the limits are the owner's.

```sh
dotnet publish examples/Lozema.Admin -c Release -o artifacts/staging    # again after every change
export LOZEMA_TEST_DATABASE="Host=localhost;Database=postgres;Username=...;Password=..."   # a local server, a superuser as in CI, or a role with CREATEDB, CREATEROLE and BYPASSRLS
pnpm test:app
```

`tests/app/app.ts` has what a test needs: `open` for a signed-in page in Arabic (`app-ar`) or English (`app-en`), `call` for a service with that person's rights, `sql` for what is really stored. All tests share one database, so a test creates its own records and looks only at those.

### Pictures of the real pages

`pnpm check:pages` needs the same database and published application. It draws every page of `tests/app-pictures/pages.ts` in both languages, on three sizes and in every theme into `artifacts/pages/now/`, and fails on an axe finding or sideways scroll. With `LOZEMA_PICTURES=before` and `LOZEMA_APP=<folder of the other version>` it draws that version, and `node tests/app-pictures/compare.mjs` marks what changed. The workflow `pages.yml` does all of it for every pull request that touches the application. A wanted change carries the label `design-change`. **A new page needs a line in `pages.ts`.**

## Branches

| Branch | Use |
| --- | --- |
| `main` | Stable and reviewed. Implementation enters only after the owner's own words. |
| `develop` | Integration and staging. Changes arrive by pull request when every check is green. |
| `feature/*`, `fix/*`, `docs/*` | One piece of work each, started from `develop`. |

No force-push and no rewritten history. Push every tested batch.

## Checks on every pull request

| Check | What stops the change |
| --- | --- |
| Design rules, `tests/design` | A color, size, font, corner, shadow or layer that is not a token; left or right instead of start and end; a component that names a theme; 21 rules in all |
| Tokens, `tests/browser/tokens.test.ts` | Any value that differs from the approved preview, or from the 2,136 locked blue values; a color pair with too little contrast that is not on the known list |
| Pages, `tests/browser/pages.test.ts` | An accessibility finding, a sideways scroll or a layout that does not mirror, in six themes and high contrast, Arabic and English, three sizes |
| Pictures, `tests/visual` | Any visible difference from the target branch. A wanted change needs the label `design-change` and a reviewer who has seen the marked pictures |
| Size, `tests/budgets` | A download above its limit |
| Speed, `tests/budgets/speed.mjs` | A component or the library site that answers a press after more than 200 ms, or 10,000 rows that take more than 1 s to sort, on a browser slowed to a weak phone. It does not measure real devices or the server |
| Packages, `tests/packages/install.mjs` | A package that does not work outside of this repository: a missing file or type, a package that nobody declared, code that cannot be left out, an example of a guide that does not compile, a fault in the example application. See [packages.md](packages.md) |
| C# guide, `tests/packages/csharp.mjs` | The application in the guide does not build or does not answer in both languages |
| Guides, `tests/guides` | Arabic and English with different code or headings; a link, a `pnpm` command or a token that does not exist |
| Branding, `tests/branding` | A third-party product name used as our own |
| Licenses, `tests/licenses` | A license that does not fit MIT, or a shipped package without a line in `THIRD-PARTY-NOTICES.md` |
| NuGet licenses, `tests/licenses/nuget-licenses.mjs` | A NuGet package whose license does not fit, or that nobody has read |
| Queries, `ManyRowsTests.cs` | 95 of 100 requests of the pages need more than 100 ms in the database, or one needs more than a second, among 200,000 products, orders, people, stock movements and audit entries. A new list or figure needs its requests there. When it fails, repair the query; the limit is the owner's |
| Staging package, `tests/staging/smoke.mjs` | The published admin application does not start on an empty database, or does not answer as staging needs |
| Application, `tests/app` | A page of the real application, with the real server and database, that does not do what its test says |
| Security rules, `SecurityTests.cs` and `tests/app/security.test.ts` | A page or service that answers without the right or without the token, a statement built from input, a stored script that runs. New pages and services are included by themselves; [SECURITY-CONTROLS.md](../SECURITY-CONTROLS.md) has all controls |
| Security | A secret in any commit; a known high vulnerability in npm or NuGet packages |
| Approved preview | The preview in `study/v1/haly-theme` no longer builds or breaks its own rules |

Browser checks draw text with fractional widths (`--font-render-hinting=none`), as Windows, macOS and phones do.

Each of our own checks plants a fault in itself first and fails when it does not find it.

`tests/tokens/approved-tokens.json` is written by `tests/tokens/freeze.ts` and only after the owner approves new values.
