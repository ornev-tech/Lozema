# Architecture proposal

2026-12-23. **The owner selected option A.** Everything else here is proposed, and the owner decides at gate G1. "Verified" means tested or read in source during this study. "To test" means that it is still an assumption.

## What is fixed by the owner

ASP.NET Core and C#, free Serenity, PostgreSQL, React and TypeScript with native Serenity integration, Arabic first, MIT license, no paid Serenity parts.

## The main decision: Serenity screens and React

Free Serenity screens are written in TSX, but they do not run on React. They use Serenity's own library, DomWise. The question is how Lozema offers both without building everything twice.

| | A. Shared design layer | B. React everywhere | C. Web components |
| --- | --- | --- | --- |
| Idea | One set of tokens, CSS and behaviour rules. Serenity screens use Serenity widgets. React components use the same layer where React is wanted. | The admin's screens are rebuilt in React. Serenity gives only the server and services. | Each component is built once as a browser element and used in both. |
| Keeps free Serenity's grid, forms and dialogs | Yes | No, they are rebuilt | Partly |
| Work | Medium | High | High |
| Double work | Some components exist twice, only when needed | None on the client, but Serenity's client is replaced | Little |
| Serenity updates | Easy to follow | Client updates no longer help | Medium |
| Page weight, compressed | Serenity 226 KB; React adds 67 KB only where used | React 67 KB plus new grid and forms | Serenity plus a small library |
| Main risk | The two versions drift apart | Rebuilding tested features; goes against the rule not to replace Serenity's runtime without evaluation | Forms, server rendering and types need extra work |

### Owner decision

Option A, the shared design system with a bridge, was selected by the owner on 2026-12-22, with these rules:

- The free edition's native grids, forms and editors stay. None of them is rebuilt without a documented technical reason.
- Both sides use the same design tokens.
- ASP.NET Core and C# remain mandatory for the backend.
- This architecture selection does not constitute approval to begin production implementation.

**Why A was recommended:** It follows the project's rules, keeps the free grid and forms, and still gives a real React library. A shared test list keeps the two versions the same.

### What was tested for option A

| Test | Result |
| --- | --- |
| Serenity number field inside React | Works; values pass both ways |
| Serenity grid inside React, right to left | Works; row click reaches React and new data reaches the grid |
| The same grid when React starts it twice in development mode | Works; the first copy is removed cleanly |
| React form inside a Serenity dialog, with Arabic typing | Works; removed when the dialog closes |
| Both kinds of TSX in one build | Works only when each file states which library it uses. With one global setting, the page broke. |

Sizes are minified and gzip-compressed, from source 10.19.0, without the rich text editor. They are measurements of the packages, not of a finished page.

## Packages

| Package | Contains | Depends on |
| --- | --- | --- |
| Lozema.Core | Tokens, six themes, logo, CSS, icons, direction rules, Arabic text functions in TypeScript | Nothing |
| Lozema.React | React components | Core, React |
| Lozema.AspNetCore | Culture setup, layout, tag helpers, error pages, Arabic search function for PostgreSQL | ASP.NET Core |
| Lozema.Bridge | Serenity theme, grid accessibility, adapted editors, the React bridge | Core, AspNetCore, free Serenity |
| Lozema.Admin (example) | The complete admin application | All |

Core and React can be used in projects without Serenity. Dependencies point one way only. This matches the folder list in STRUCTURE.md, except that `src/Lozema.Serenity` becomes `src/Lozema.Bridge` by the owner's decision of 2026-12-22. STRUCTURE.md is written by the owner and was not edited.

## Decision records

### ADR-01 Platform version
- **Proposed:** .NET 10 LTS.
- **Why:** Serenity 10.19.0 targets it. .NET 11 has the same end of support, so it gives no longer life.
- **Other choice:** .NET 11, after Serenity supports it.
- **Status:** versions verified; build not run.

### ADR-02 Database
- **Proposed:** PostgreSQL 18, with 15 as the oldest version tested.
- **Why:** supported until November 2030, and one version behind the newest.
- **To test:** Serenity migrations and generated queries on PostgreSQL. The free template is set up for SQL Server.

### ADR-03 Client rendering
- **Decided:** option A above, by the owner on 2026-12-22.
- **Status:** technical parts verified in a browser. Production work still waits for G1.

### ADR-04 Styling
- **Proposed:** plain CSS with `--lozema-*` variables and logical properties. One style sheet for both directions.
- **Why:** both Serenity and React can use it, and no build tool is forced on users.
- **Other choice:** a CSS framework. Rejected, because it adds a second set of rules. Serenity's own screens still need Bootstrap's grid and dialogs, so Bootstrap stays inside Lozema.Bridge only.

### ADR-05 Grid
- **Proposed:** keep SleekGrid and add roles, sort state and row counts through an extension. Offer this work to the Serenity project.
- **Why:** the grid already handles Arabic direction, pinned columns and many rows.
- **Risk:** the drawn rows may not give enough access points. If a two-week trial fails, small lists use a real HTML table and large ones keep SleekGrid.

### ADR-06 Localization
- **Proposed:** Serenity's text system with one JSON file for each language. Arabic is the source language and the fallback.
- **Needs:** adding `ar` to the culture list and `dir` to the layout, because the free template has neither.

### ADR-07 Arabic search
- **Proposed:** one normalizing function in PostgreSQL with a trigram index, and the same steps in TypeScript. Both use one shared test list.
- **Status:** function and index verified on PostgreSQL 16. The hook into Serenity's list search is to test.

### ADR-08 API
- **Proposed:** keep Serenity's service endpoints for the admin. Add a versioned JSON API only when an outside application needs one.
- **Contract:** ISO dates, plain numbers, error code with a translated message, field errors by name, and a reference number.

### ADR-09 Charts
- **Proposed:** small original SVG charts for the catalog's simple types. Chart.js (MIT) is the alternative if more types are needed.
- **Why:** full control of direction and accessibility.

### ADR-10 Build and tests
- **Proposed:** esbuild as Serenity does, pnpm workspace, xUnit, Vitest, Playwright and axe.
- **To test:** TypeScript 7.1 across all packages. Serenity pins 7.1.1-rc.

### ADR-11 Releases
- **Proposed:** all packages share one version number, on NuGet and npm, with a change log and license notices. No release without the owner's approval.

### ADR-12 Themes
- **Proposed:** one token system with six themes, one folder for each newer theme. A theme is the attribute `data-lz-theme`; ids stay fixed and shown names are texts.
- **Why:** a new theme never edits an existing one, and the 2,136 locked values can be compared by a script.
- **Status:** shown in the preview. Themes wait for O-1 and O-2, the default for O-3.

### ADR-13 Shared design enforced by checks
- **Decided by the owner, 2026-12-22:** every page inherits the shared parts, and automatic checks enforce it. The component library is the visual reference.
- **Proposed form:** the 21 rules of `white-proposal/docs/05-design-system-rules.md`, the locked list, pictures and speed limits run on every change. `white-proposal/ci/lozema-checks.yml` is the template and is not installed.
- **Status:** the rules run on the previews. In production they come with IM-01.5, before the first token file.

### ADR-14 Logo
- **Decided by the owner:** white on its own red box in every design; only the L up to 1199px.
- **Proposed form:** built from the owner's files in `logo/`, never redrawn and never mirrored. Motion plays once. The animated SVG files start by themselves and do not check the reduced motion setting, so the page chooses the still file for people who asked for less motion.
- **Status:** the previews still use a traced copy. PV-18 replaces it.

### ADR-15 Record pages
- **Proposed:** one form with one state, one field list and one rule set. A layout is only a template with places, so Classic and Tabbed never hold a field twice.
- **Status:** works in the product page pilot with a simulated server. Which layouts stay is decision O-4. Other modules are not covered.

### ADR-16 One project, and its meeting points
- **Changed by the owner, 2026-12-25:** Lozema is one project in one public repository, without a paid edition. Lozema-Enterprise stays as it is and nobody works on it. The rest of this record is the decision before. Of it still holds: the core works without anything private, the border and its check, the three formats below, and that another repository, domain or host needs the approval of the owner.
- **Decided by the owner, 2026-12-23:** the public repository Lozema holds the whole core under MIT. One private repository, Lozema-Enterprise, holds the commercial modules and the owner's services, each with its own build, tests, package, version and deployment. The only domain is lozema.com, with the hosts lozema.com, staging.lozema.com and console.lozema.com. Another repository, domain or host needs the owner's approval. This replaces the earlier plan of two private repositories.
- **The border:** the core works without anything private, also when it is built and tested. Private code uses released packages of the core. The two meet in three signed or open formats, and every address is a setting of the server:

| Meeting point | Direction | Who asks is known by | Described in |
| --- | --- | --- | --- |
| List of releases and packages | A server fetches | An access token for each publisher. The core's own list needs none | `docs/modules/updates.md` |
| Values of features | A server fetches | Its name and the access token | `docs/modules/features.md` |
| Usage report | A server sends, only with consent | Nobody, on purpose | `docs/usage-report.md` |

- **Proposed form:** these addresses for customers stand under `lozema.com/api/v1/`, and `console.lozema.com` answers the owner only. The way in, the rights and the program are not shared between the two. Addresses, isolation on one server and the move to several: `docs/development/deployment-plan.md`.
- **Kept by a check:** `tests/boundary/boundary.mjs` refuses private projects, old repository names and hosts that nobody approved.
- **Status:** the public side of all three works and is tested with receivers and publishers of the tests. The private side does not exist yet.

### ADR-17 Task management in the core
- **Decided by the owner, 2026-12-24:** task management is a free part of the core, in this repository, without a license, a paid part or a service outside.
- **Form:** it stands beside the other modules of the application, `Modules/Tasks`, and is not a package of the module kit, because every installation has it and other pages show it. One class decides who sees a task and one class writes tasks, for pages, rules and jobs alike. Other modules take part through two contracts: a provider that makes their records known, and a listener that is told about each change and can refuse it. Statuses are free in each workflow and have one of eight fixed meanings, which reports count. Teams are new and belong to the whole application.
- **Not chosen:** a package of the module kit, whose modules pass only data and can be missing; a service of its own, which would need a second sign-in; a ready component for the Gantt chart, because the good ones are sold.
- **Kept by a check:** tests ask every service as a person without the right, of another company, and with a private task. Architecture, contracts and backlog: `docs/tasks/`.
- **Status:** tables, rights and services work on PostgreSQL. The pages follow.

## Data

- Every table has an ID, created and changed times in UTC, and the user who did it.
- Names in several languages use a translation table, so a language can be added without changing tables.
- Changes are made by numbered migrations. Each is tested on an empty database and on a copy of the previous version.
- A version field on each record stops two people from overwriting each other.

## Request path

Browser, then ASP.NET Core, then culture, sign-in, rate limit and permission checks, then the Serenity handler, validation, PostgreSQL and audit entry. Permission and validation checks always happen on the server.

## Moving existing applications

No existing application is changed by this project. A Serenity application could later adopt Lozema in steps: tokens and theme, then layout, then components.

## License and dependency risks

| Risk | Answer |
| --- | --- |
| Commercial StartSharp material copied by mistake | Only behaviour is described. Code, icons and images are original. Reviews check the source of each asset. |
| Free Serenity changes its license or direction | MIT applies to the versions already released. Core and React do not depend on Serenity. |
| Old jQuery parts | Not used by Lozema |
| Fonts and icons | Only with a license file that allows redistribution |
| Two client libraries | React loads only on pages that need it. Page weight has a limit in the quality plan. |

## Decisions for the owner

The open decisions are O-1 to O-7 in approval-checklist.md. For the architecture, these are left:

1. Default digits and calendar in Arabic.
2. Which proposed product fields are real, before the database is designed (part of O-4).
3. Free package names on NuGet and npm are still to be checked.
