# Implementation matrix

All 54 build tasks, each with five separate states. A task is done only when everything its line in [build-tasks.json](../study/v1/results/build-tasks.json) asks for is there. A finished component does not make a feature complete.

Read from the code, the tests and the deployment log at commit `dcb8938` on 2026-12-23. Whoever changes a state in a pull request changes the line here too.

| Column | "Yes" means |
| --- | --- |
| Component | The reusable part exists in `src/` |
| In pages | Every part of the task that suits an admin application is on a real page of `examples/Lozema.Admin` |
| Backend | It reads or saves real data through the server and PostgreSQL |
| Tested | Automatic tests pass in CI: Chromium, and .NET with PostgreSQL 18. **No person has tested on real devices yet** (QA-02.1) |
| Staging | It is in the build that runs at https://staging.lozema.com |

"n/a": the task has no such side. **On staging only the sign-in page, the component library and the theme editor can be opened so far**, because the first accounts do not exist yet.

## Stage 6: foundation

| Task | Component | In pages | Backend | Tested | Staging | State | Missing or to know |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **IM-01.1** Workspace, build and MIT notices | n/a | n/a | n/a | Yes | n/a | Done | - |
| **IM-01.2** Tokens, blue themes, high contrast, densities, icons | Yes | Yes | n/a | Yes | Yes | Done | - |
| **IM-01.3** Direction, focus, type and motion base | Yes | Yes | n/a | Yes | Yes | Done | - |
| **IM-01.4** Arabic text functions | Yes | Yes | n/a | Yes | Yes | Done | - |
| **IM-01.5** Design rules, pictures and speed as checks | n/a | n/a | n/a | Yes | n/a | Done | Components and the pages of the application (QA-03.1) |
| **IM-01.6** Logo | Yes | Yes | n/a | Yes | Yes | Done | - |
| **IM-01.7** Haly White | Yes | Yes | Yes | Yes | Yes | Done | The choice is saved with the account |
| **IM-01.8** Haly Teal | Yes | Yes | Yes | Yes | Yes | Done | - |
| **IM-01.9** Haly Red | Yes | Yes | Yes | Yes | Yes | Done | - |

## Stage 7: core components

| Task | Component | In pages | Backend | Tested | Staging | State | Missing or to know |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **IM-02.1** Buttons and menus | Yes | Yes | n/a | Yes | Yes | Done | The filter button of a column keeps its state, the toggle is above the table of the audit log ("With the archive"). Each row of the people page has its menu of actions (`tests/app/people-list.test.ts`). On no page, on purpose: button group (no page has several actions of the same weight beside each other; the toolbar and the segmented control cover what there is) and split button (no main action of a page has variants; the export asks for the format, because each file is entered in the audit log) |
| **IM-02.2** Text and number fields | Yes | Yes | Yes | Yes | Yes | Done | The file upload is in the import of products, the password strength is in the panel of a new person (`tests/app/people-list.test.ts`). On no page, on purpose: code field (the second step of signing in has to work without a script and uses the same styles) and web address (no record has one) |
| **IM-02.3** Choice controls | Yes | Yes | Yes | Yes | Yes | Done | The roles of a person are a multi select (`tests/app/people-list.test.ts`). On no page, on purpose: combobox. The lists to choose one from are short, products are chosen in the record picker, and in the audit log it brings the page over its size limit |
| **IM-02.4** Date and time | Yes | Yes | Yes | Yes | Yes | Done | On no page, on purpose: time, and date with time (no field that a person fills in has a time of day). The Hijri date is ready; whether it is shown waits for the owner (AR-19) |
| **IM-02.5** Status and messages | Yes | Yes | Yes | Yes | Yes | Done | Tags are in the record picker. On no page, on purpose: progress bar (every long task is one request without a known share; the import and the jobs show a spinner and a live state) and the error page of React (an error page has to work without a script, so the server writes it) |
| **IM-02.6** Old and new value | Yes | Yes | Yes | Yes | Yes | In progress | F-002 stays open until the owner has confirmed it on stored entries |
| **IM-03.1** Dialogs and panels | Yes | Yes | Yes | Yes | Yes | Done | The record panel with its own address stands beside the list of orders (`tests/app/split.test.ts`), the popover holds the filter of a column (`tests/app/column-filter.test.ts`) |
| **IM-03.2** Shell: header, back arrow, rail and side menu | Yes | Yes | Yes | Yes | Yes | Done | - |
| **IM-03.3** Quick search and notices | Yes | Yes | Yes | Yes | Part | Done | The key of a Mac is not tried on a real one (F-013) |
| **IM-03.4** Content display | Yes | Yes | Yes | Yes | Yes | Done | Card, key-value list and accordion on the page of the jobs, item list and avatar on the roles page, activity feed on the dashboard, status tracker on an order. On no page, on purpose: person with picture (names stand in lists, where a compact row has no room for one) |
| **IM-03.5** Forms, filter bar and wizard | Yes | Yes | Yes | Yes | Yes | Done | The wizard is the import of products (`tests/app/import.test.ts`). On no page, on purpose: setting row (the settings page works without a script and uses the server's form) and translation fields (with two languages both fields are seen at once; the tabs are for three or more) |
| **IM-03.6** Record page: one form, two layouts, image manager | Yes | Yes | Yes | Yes | Yes | Done | Both layouts are on the product page |
| **IM-04.1** React grid wrapper | Yes | Yes | Yes | Yes | Yes | Done | `ListGrid` in `@lozema/bridge/list-grid` carries the search, filters, groups, saved order and phone cards of all lists of the application. 10,000 rows stay within the budget in `tests/browser/grid.test.ts`. The record picker (LZ-SEL-10) works on the roles page (`tests/app/roles.test.ts`) |
| **IM-04.2** Charts | Yes | Yes | Yes | Yes | Yes | Done | The meter shows the stock of a product against its alert limit on the dashboard |
| **IM-05.1** Theme for the free styles of the framework | Yes | Yes | n/a | Yes | Yes | Done | - |
| **IM-05.2** Grid adapter with accessibility | Yes | Yes | Yes | Yes | Yes | Done | Offering it to the project of the framework needs the owner |
| **IM-05.3** Property form and adapted editors | Yes | Yes | Yes | Yes | Yes | Done | One page uses it: the text manager |
| **IM-05.4** React bridge | Yes | Yes | n/a | Yes | Yes | Done | - |

## Stage 8: advanced components and library

| Task | Component | In pages | Backend | Tested | Staging | State | Missing or to know |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **IM-04.3** Advanced components, first group | Yes | Yes | n/a | Yes | Yes | Done | The icon rail is part of the side menu, and every page prints. The others are on no page, on purpose. No record has such a field: phone, mask, color, slider, icon, tags, several dates, month, event calendar. Formatted text: the only long text is plain, and saving tags needs a cleaner on the server first (SEC-09). Tree select: categories stand in a tree on their own page, and a product takes one from a searched list, which is quicker with a few dozen. Transfer list and filter builder: the picker of people and the query bar do the same in less room. Inline edit: records are changed in a form with one "Save", and in lists the cells are edited. In-page navigation: only the Classic product page is long enough, and its approved layout has none, so the owner is asked (entry 22 of the visual review) |
| **IM-04.4** Advanced components, second group | Yes | Yes | Yes | Yes | Yes | Done | Query bar, saved views, grouping, column filter (`tests/app/column-filter.test.ts`), pivot table, import, record picker, donut, funnel and gauge. Prices are written in the list of products (`tests/app/prices.test.ts`), stock movements are one long list (`tests/app/long-list.test.ts`), the texts are both (`tests/app/texts.test.ts`), each person has a menu of actions (`tests/app/people-list.test.ts`), the picture viewer is on the product page (`tests/app/pictures.test.ts`), the card of a person in the audit log (`tests/app/audit.test.ts`), the warning before the session ends on every page (`tests/app/session.test.ts`), the last runs on the page of the jobs. On no page, on purpose: tree view and tree grid (no record stands below another of its kind), comments (they need a table and rules of their own, which the owner has not asked for) and share bar (the ring shows the same shares). It reaches staging with the next deployment |
| **IM-06.1** Component library site | Yes | n/a | n/a | Yes | Yes | Done | Reopened on 2026-12-24 against `study/v1/results/library-catalog.md` and completed by DS-04 to DS-14: [design-system/backlog.md](design-system/backlog.md). At `/library` on the private staging server. Nobody has opened every page there yet (DS-22), and publishing it to everyone needs the owner |
| **IM-06.2** Theme editor | Yes | n/a | n/a | Yes | Yes | Done | Reopened on 2026-12-24 and completed by DS-15, DS-16 and DS-32: [design-system/backlog.md](design-system/backlog.md). At `/library/ar/theme-editor.html` on staging |

## Stage 9: application

| Task | Component | In pages | Backend | Tested | Staging | State | Missing or to know |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **AD-01.1** Host on .NET 10 and PostgreSQL | n/a | Yes | Yes | Yes | Yes | Done | - |
| **AD-01.2** Migrations and fictional data | n/a | n/a | Yes | Yes | Part | Done | The invented data is not loaded on staging yet; the owner starts it |
| **AD-01.3** Arabic search in the database | n/a | Yes | Yes | Yes | Yes | Done | - |
| **AD-02.1** Sign-in, sessions and account | n/a | Yes | Yes | Yes | Yes | Done | No reset of a forgotten password by email, because there is no mail server |
| **AD-02.2** Second factor | n/a | Yes | Yes | Yes | Yes | Done | Passkeys are left for later by the plan |
| **AD-02.3** Users, roles and permissions | n/a | Yes | Yes | Yes | Yes | Done | Filters, turning pages and the speed of the answers among 500 people are proven in `tests/app/people-many.test.ts` |
| **AD-03.1** Arabic first response and language switch | n/a | Yes | Yes | Yes | Yes | Done | - |
| **AD-03.2** Language and text manager | n/a | Yes | Yes | Yes | Yes | Done | Other servers show a changed text after a restart |
| **AD-04.1** Dashboard | n/a | Yes | Yes | Yes | Yes | Done | - |
| **AD-04.2** Products list and orders | n/a | Yes | Yes | Yes | Yes | Done | Customers are told by email about each step of an order, and never from staging (`CustomerNoticeTests.cs`, `tests/app/customer-notices.test.ts`). No letter has gone through a real mail server. WhatsApp and SMS have an interface only. Payments, adjusted totals, refunds with approval and quarantine work on the server and on the pages `/orders/{number}` and `/refunds` (`RefundTests.cs`, `tests/app/refunds.test.ts`, #168). No payment service is connected, so a payment or refund is a fact that a person records. Rules: [order-rules.md](development/order-rules.md) |
| **AD-04.3** Product page | n/a | Yes | Yes | Yes | Yes | In progress | The proposed fields wait for the owner. WF-3 is tested in a browser with the server, in both layouts and languages |
| **AD-05.1** Settings | n/a | Yes | Yes | Yes | Yes | Done | The currency is fixed |
| **AD-05.2** Audit log | n/a | Yes | Yes | Yes | Yes | In progress | Five years with archive and holds; F-002 is proven in `tests/app/audit.test.ts` and still waits for the owner's confirmation |
| **AD-05.3** Advanced admin patterns | n/a | Yes | Yes | Yes | Yes | Done | The report page works on stored orders (`tests/app/reports.test.ts`), and the page for background jobs shows three real ones (`tests/app/jobs.test.ts`). Each person arranges the own dashboard (`tests/app/dashboard.test.ts`). An order opens beside the list (`tests/app/split.test.ts`). |
| **AD-05.4** Invitations and activity for each person | n/a | Yes | Yes | Yes | Part | Done | Invitations work with a copied link until a mail server is set. Sending is tested with a small server in the tests, never with a real one |

## Stage 10: quality

| Task | Component | In pages | Backend | Tested | Staging | State | Missing or to know |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **QA-01.1** Full automated run from a clean checkout | n/a | n/a | n/a | Yes | n/a | Done | Commands, versions and results are in [results/run](../study/v1/results/run/README.md). CI does the same on every change |
| **QA-02.1** Checks by people, devices and screen readers | n/a | n/a | n/a | No | n/a | Needs people | Everything a program can check is done: the tests of the components and of the application run in Firefox and WebKit (Safari) too, and 40 pages were checked by keyboard, with axe, at 200 percent and at 320 pixels: [ACCESSIBILITY-AND-SPEED.md](ACCESSIBILITY-AND-SPEED.md). It also lists what only people with real devices and screen readers can check |
| **QA-02.2** Picture comparison with the baseline | n/a | n/a | n/a | Yes | n/a | In progress, waits for the owner's look | Components and every page of the menu are compared on each change, in both languages, three sizes, six themes and high contrast (#131). Left: the owner looks at the pictures, in the one visual review |
| **QA-03.1** Speed, security and license checks | n/a | n/a | n/a | Yes | n/a | Done | `tests/app/speed.test.ts` holds 35 real pages to the limits of the quality plan, numbers in [Accessibility and speed](ACCESSIBILITY-AND-SPEED.md), and `ManyRowsTests.cs` the queries: 125 different requests of the pages among 200,000 rows each. The 20 security controls are proven in [SECURITY-CONTROLS.md](SECURITY-CONTROLS.md), with the limits written there. Fonts, logo and pictures have their origin in [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md). Not measured: real phones (QA-02.1) and the staging server |
| **QA-05.1** Branding and naming audit | n/a | n/a | n/a | Part | n/a | In progress | Pages, all 1,030 texts, exports and packages were read, see `study/v1/results/branding/`. A person still looks at the pictures, in the one visual review |
| **QA-06.1** Evidence for the Design Freeze | n/a | n/a | n/a | Part | n/a | In progress | [FINDINGS.md](FINDINGS.md): 57 of 74 findings proven on the real pages, 15 kept on purpose; F-002 waits for the owner, and F-071 for a mail server. The freeze itself is the owner's |
| **QA-06.2** Default theme | Yes | Yes | Yes | Yes | Yes | Done | Haly Blue is the default since 2026-12-25, by the owner's choice (`docs/design-system/blue-theme.md`). One setting changes it, `Appearance:DefaultTheme`; chosen themes stay, and the way back is tested |
| **QA-04.1** Release candidate and way back | n/a | n/a | n/a | No | n/a | Blocked | Waits for the owner: Design Freeze and release |
