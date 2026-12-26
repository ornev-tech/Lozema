# Full run from a clean checkout

QA-01.1. Run on 23 December 2026 between 21:17 and 21:47 UTC, on `develop` at `dcb8938af72b1f5ed476892831f77210a2b54cc9`.

**Result: every step passed, nothing failed and nothing was skipped.** After the run no file of the repository had changed.

The repository was cloned from GitHub into an empty folder. The npm and NuGet packages were downloaded anew into empty stores. Nothing came from an earlier build.

| Used | Version |
| --- | --- |
| Machine | Linux in the cloud, 4 processors |
| Node, pnpm | 22.24.0, 10.28.0 |
| .NET SDK | 10.0.116 |
| PostgreSQL | 18.7 |
| Browser | Chromium 1243 of Playwright 1.63.0 |

## Steps, in this order

| Command | Result | Time |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | Passed | 2 s |
| `dotnet restore Lozema.slnx --locked-mode` | Passed | 13 s |
| `pnpm check` (lint, types, design rules, branding, boundary, licenses) | Passed | 6 s |
| `pnpm audit --audit-level=high` | No known vulnerability | 1 s |
| `pnpm build` | Passed | 30 s |
| `pnpm test:unit` | 193 of 193 tests | 3 s |
| `dotnet test --solution Lozema.slnx -c Release --no-build` | 610 of 610 tests | 268 s |
| `node tests/modules/scaffold.mjs` | A new module starts, is tested, packed and signed | 19 s |
| `pnpm check:size` | 31 files within their limits | 1 s |
| `pnpm check:nuget-licenses` | Passed | 1 s |
| `dotnet publish examples/Lozema.Admin -c Release` | Passed | 16 s |
| `node tests/staging/smoke.mjs` | Starts on an empty database | 9 s |
| `tests/staging/deploy.test.sh` | Deployment, a broken build and the way back | 62 s |
| `pnpm test:browser` | 682 of 682 tests | 209 s |
| `pnpm check:speed` | 20 measurements within their limits | 37 s |
| `pnpm test:app` | 309 of 309 tests | 518 s |
| `pnpm check:pages` | 85 of 85 tests, every page in every theme | 239 s |
| `sh study/v1/haly-theme/build.sh`, then `tests/run.sh rules` | Passed | - |
| `dotnet list Lozema.slnx package --vulnerable --include-transitive` | No vulnerable package | - |

The last two rows were run after the others, in the same folder. The check of the approved preview writes its own results again, and those changes were put back.

## What this run does not show

- Firefox and WebKit run on GitHub only, see below.
- Pictures are compared with the version before on GitHub, for each pull request.
- Nobody has looked at real devices (QA-02.1).

## The same commit on GitHub

- The first [run](https://github.com/ornev-tech/Lozema/actions/runs/51440152246) had one failure in 610 .NET tests: `ModuleIsolationTests.Many_questions_long_logs_and_large_answers_have_limits`. A closed module ended with "Out of memory" after fewer questions than it may ask. The job passed when it was started again, and in the [second run](https://github.com/ornev-tech/Lozema/actions/runs/51440162901) of the same commit. The cause: Linux counted the whole stack of every thread towards the memory limit, 16 MB for each on GitHub's machines. It is repaired in [#173](https://github.com/ornev-tech/Lozema/pull/173), with a test that fails without the repair. It belongs to the module system, which is not one of the 54 tasks.
- [Other browsers](https://github.com/ornev-tech/Lozema/actions/runs/51440152691): the application passed in Firefox and WebKit. In Firefox one of 682 component tests failed, "a command runs like its button" in `tests/browser/search.test.ts`. The cause was a real fault: when records arrived between the press on a result and its release, the list was drawn anew and the press did nothing. The list now waits for the release, and a test makes the records arrive at exactly that moment. All 682 had passed in both browsers on the pull request with the same files.

## Found while these were repaired

- **The whole server could stand still for seconds** when more people than it has processors changed orders for the same goods at the same moment. Each wait for the database holds a thread, and the one who held the locked row found none to go on. The application now keeps 128 threads ready, more than its 100 database connections. A test in `StockTests.cs` makes somebody else wait during such a crowd; without the repair it was 3.7 seconds.
- **The comparison of pictures failed by chance** between midnight and 10:00 in Riyadh, because an invented order moved to another day between the two drawings. The invented orders now have fixed times within the day.
