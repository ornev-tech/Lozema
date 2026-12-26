# Lozema execution plan and task backlog

Version 2, 2026-12-23. Prepared by Claude from the 13 instruction files in `study/v1` and the owner decisions of 2026-12-22 and 2026-12-23. **The owner approved this plan and the start of implementation on 2026-12-23, 05:11 UTC (gate G1).** The words are in approval-checklist.md; the live state of the build is in docs/IMPLEMENTATION-STATUS.md. The owner-authored prompts are unchanged.

The owner's decisions of 2026-12-23 on repositories, addresses and servers, and what follows the build tasks, are in [ROADMAP.md](../../../docs/ROADMAP.md).

## Rules that apply to every task

- Stages 1 to 7 are research, planning and a standalone HTML preview. Stages 8 to 10 are open since G1 was approved. A task marked Blocked by G1 below is now blocked only by its own dependencies.
- Arabic and RTL are the starting point of every deliverable. English and LTR are fully supported.
- Work happens on `feature/*`, `fix/*` and `docs/*` branches with pull requests into `develop`. Every tested batch is pushed. Implementation goes into `main` only with the owner's own words.
- Only original or compatibly licensed material enters this repository. Reference screenshots stay private.
- Status values come from STRUCTURE.md: Proposed, Ready, In Progress, Review, Approved, Blocked. **Review** means Claude has finished and the owner has not yet approved. Only the owner sets Approved.
- React and Serenity follow option A, the shared design system with a bridge. The free edition's own grids, forms and editors stay, and none is rebuilt without a written reason. This choice does not approve production work.
- Six themes are planned. Their ids and values are fixed: a change to a locked value needs a new owner decision.
- The logo is always white on its own red box, in every theme and size. It comes from the owner's files in `logo/`.
- Every page uses the shared design system. Automatic checks enforce it, and the component library is the visual reference.
- Pictures and speed are recorded before production changes, so every later difference is seen.
- Findings carry truthful statuses: Verified, Partially resolved, Deferred, Accepted difference, Pending production verification.
- Approvals are separate. A yes to one decision never answers another.

## Owner decisions

O-1 to O-5 were answered on 2026-12-23; O-6 and O-7 are open, and so are the proposed product fields of O-4. The full list is in approval-checklist.md.

| ID | Decision | What waits for it |
| --- | --- | --- |
| O-1 | Haly design: Haly Teal, Haly Red, logo use, header and side menu | PV-18, IM-01.8, IM-01.9 and, through the baseline, the build after IM-01.1 |
| O-2 | Look of Haly White | IM-01.7 only |
| O-3 | Default theme of the product. Decided: Haly Teal | QA-06.2 only |
| O-4 | Product page: Classic, Tabbed or both, the default, and which proposed fields are real | IM-03.6 and AD-04.3 |
| O-5 | Start of production, naming the preview revision and this plan. This is gate G1 | Every task in stages 8 to 10 |
| O-6 | Design Freeze. Finding F-002 blocks it until it is proven in production | QA-04.1 |
| O-7 | Release, publishing and deployment | Anything after QA-04.1 |

## Branding and naming policy

Set by the owner on 2026-12-22. It is carried out after research, approved implementation and testing, as task QA-05, and before any release.

**Lozema must have a completely independent public identity.** Serenity, Serene and StartSharp branding is removed from:

- user interfaces and sign-in pages, dashboard and administration screens;
- logos, icons and favicons;
- page titles and browser metadata;
- navigation menus and settings;
- public component names and documentation;
- package names owned by Lozema;
- error messages and notifications;
- demo pages and application templates.

All components, modules and public APIs of this project use the Lozema name.

**What stays:** legally required copyright notices, license files, third-party attribution, dependency names and technical references needed for compatibility. External dependencies are not renamed or changed in a way that breaks updates, functions, security or licenses.

**How it is checked:** an automated check reads source, built files, packages, page titles, metadata, both language files and images' names, and opens the main pages. It compares each mention with an allowed list that gives a reason. A new mention stops the release. A person also looks at logos and pictures.

## Summary

| Stage | Tasks | Status |
| --- | --- | --- |
| 1. Technical research and reference analysis | 7 | 7 Review |
| 2. Screenshots and visual measurements | 5 | 5 Review |
| 3. Component inventory and classification | 2 | 2 Review |
| 4. Component specifications and design system architecture | 4 | 4 Review |
| 5. Arabic-first admin panel architecture | 4 | 4 Review |
| 6. Interactive HTML preview and component catalog | 18 | 17 Review, 1 Proposed |
| 7. Research review and implementation planning | 4 | 3 Review, 1 In Progress |
| 8. React and TypeScript library implementation | 6 | 6 Blocked |
| 9. ASP.NET Core admin panel implementation | 5 | 5 Blocked |
| 10. Testing, documentation, performance and release | 6 | 6 Blocked |

Total: 61 tasks, 44 before G1 and 17 after it. Stages 8 to 10 are detailed at the end of this file.

## Order of work

```
Stage 1 sources, routes, features, versions
   -> Stage 2 captures and measurements
   -> Stage 3 inventory -> Stage 4 tokens and specifications
   -> Stage 5 Arabic standard, workflows, architecture
   -> Stage 6 HTML preview, audit, themes, logo, product page -> Stage 7 review
   -> O-1: Husam decides on the design -> PV-18 final preview and baseline
   -> O-5 = G1: Husam names the preview and the plan and starts production
   -> Stage 8 library -> Stage 9 admin -> Stage 10 release
```

## Stage 1. Technical research and reference analysis

### ST-01 Repository baseline

| Field | Detail |
| --- | --- |
| Objective | Confirm the repository root, revision and controlling instructions. |
| Dependencies | None |
| Source instructions | START.md; README task 1; prompt 01 |
| Required deliverables | progress-log.md (first entry) |
| Acceptance criteria | Root, revision and all 13 instruction files recorded and read. |
| Status | Review |
| Evidence | Local HEAD b33541d; 13 instruction files read; local files match origin/main byte for byte. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-02 Source register and licenses

| Field | Detail |
| --- | --- |
| Objective | Record every reference, its revision, license and permitted use. |
| Dependencies | ST-01 |
| Source instructions | README task 1 and StartSharp section; prompt 01 |
| Required deliverables | source-register.md |
| Acceptance criteria | Every source has a revision or date, a license finding and a use rule. |
| Status | Review |
| Evidence | source-register.md |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-03 Demo page inventory

| Field | Detail |
| --- | --- |
| Objective | List every page an administrator can reach, then every tab, dialog and nested screen. |
| Dependencies | ST-02 |
| Source instructions | README task 2; prompt 01 |
| Required deliverables | route-inventory.md |
| Acceptance criteria | Every discovered route has a record or an explicit blocker. |
| Status | Review |
| Evidence | 90 menu pages, 60 nested sample pages, 20 record screens and 6 gallery tabs recorded. Exceptions are listed in capture-coverage.md. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-04 StartSharp feature map

| Field | Detail |
| --- | --- |
| Objective | Map each documented feature to the demo, free Serenity and a Lozema decision. |
| Dependencies | ST-02 |
| Source instructions | README StartSharp section; prompt 01 |
| Required deliverables | feature-map.md |
| Acceptance criteria | Every page in startsharp/features is mapped with evidence and a reuse decision. |
| Status | Review |
| Evidence | 50 of 50 feature pages mapped. Client parts of the free edition were tried in ST-18; server parts were read only. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-05 Technical baseline

| Field | Detail |
| --- | --- |
| Objective | Establish supported, compatible versions and the runtime constraints. |
| Dependencies | ST-02 |
| Source instructions | README tasks 1 and 8; prompt 01 |
| Required deliverables | technical-baseline.md |
| Acceptance criteria | Versions come from official sources; each constraint is marked verified or open. |
| Status | Review |
| Evidence | technical-baseline.md |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-06 Arabic and RTL behaviour of the references

| Field | Detail |
| --- | --- |
| Objective | Record how the demo and free Serenity behave in Arabic, from server to screen. |
| Dependencies | ST-02, ST-03 |
| Source instructions | README Arabic policy; prompts 01 and 05 |
| Required deliverables | Arabic section of technical-baseline.md; later input to arabic-rtl-standard.md |
| Acceptance criteria | Findings are traced to a page or source file. |
| Status | Review |
| Evidence | 12 demo pages captured in Arabic; text files compared; free client controls run right to left; main free layout found to miss the direction setting. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-07 Secondary taxonomies

| Field | Detail |
| --- | --- |
| Objective | Extract component taxonomies from IBM Carbon, SAP Fiori and Microsoft Fluent UI for completeness only. |
| Dependencies | ST-02 |
| Source instructions | README tasks 1 and 4; project instructions 5 |
| Required deliverables | taxonomy section of component-inventory.md |
| Acceptance criteria | Each system's component list is recorded with source and date. |
| Status | Review |
| Evidence | Component names read from the current npm packages of all three systems and compared in component-inventory.md. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

## Stage 2. Screenshots and visual measurements

### ST-08 Viewport captures

| Field | Detail |
| --- | --- |
| Objective | Capture each page at 1440x900, 768x1024 and 390x844. |
| Dependencies | ST-03 |
| Source instructions | README task 3; prompt 02 |
| Required deliverables | screenshot-index.md; capture-coverage.md; private image set |
| Acceptance criteria | Every route is captured at three sizes or justified. |
| Status | Review |
| Evidence | 270 viewport captures for 90 routes; full-page captures for 10 representative pages. Nested pages were captured at 1440 and checked for overflow at 390 and 768. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-09 Interaction states

| Field | Detail |
| --- | --- |
| Objective | Capture dialogs, validation, sort, filter, paging, selection, menus, hover, focus, empty, loading and error states. |
| Dependencies | ST-03, ST-08 |
| Source instructions | README task 3; prompt 02 |
| Required deliverables | screenshot-index.md |
| Acceptance criteria | Each observable state is captured, or listed as not observable. |
| Status | Review |
| Evidence | 43 state captures, 6 message dialogs and 20 record screens; see screenshot-index.md. Loading and error were simulated in the test browser. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-10 Edge widths

| Field | Detail |
| --- | --- |
| Objective | Test 1280 and 320 widths on representative pages. |
| Dependencies | ST-08 |
| Source instructions | README task 3; prompt 02 |
| Required deliverables | capture-coverage.md |
| Acceptance criteria | Overflow and reflow results recorded per page type. |
| Status | Review |
| Evidence | 10 representative pages at 1280 and 320. One page overflows at 320. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-11 Arabic captures

| Field | Detail |
| --- | --- |
| Objective | Capture the demo in its real Arabic mode, next to English. |
| Dependencies | ST-08 |
| Source instructions | Prompt 02; prompt 05 |
| Required deliverables | screenshot-index.md |
| Acceptance criteria | Core pages are captured in both directions; no Arabic view is fabricated. |
| Status | Review |
| Evidence | 12 core pages at desktop and mobile, plus the order form, row hover and form validation in Arabic. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-12 Visual measurements

| Field | Detail |
| --- | --- |
| Objective | Measure type, color, spacing, sizes, borders, radius, shadow, density and breakpoints. |
| Dependencies | ST-08 |
| Source instructions | README task 3; prompt 02 |
| Required deliverables | measurements.md |
| Acceptance criteria | Each value is marked measured or inferred, with page and viewport. |
| Status | Review |
| Evidence | Shell, grid, form, dialog, menus, focus, dark scheme, touch sizes, chart sizes and breakpoints measured. Chart series colors and row hover color are not measured. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

## Stage 3. Component inventory and classification

### ST-13 Component inventory

| Field | Detail |
| --- | --- |
| Objective | Reconcile all sources into one deduplicated list with stable IDs. |
| Dependencies | ST-03, ST-04, ST-07, ST-09 |
| Source instructions | README task 4; prompt 03 |
| Required deliverables | component-inventory.md; component-inventory.json; component-inventory.csv |
| Acceptance criteria | Actual counts reported; states are not counted as components; every field in prompt 03 filled. |
| Status | Review |
| Evidence | 172 components with stable IDs. Rules are set per category; ST-16 and ST-17 make them specific. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-14 Gap map

| Field | Detail |
| --- | --- |
| Objective | Show which routes and features have no component, and why. |
| Dependencies | ST-13 |
| Source instructions | Prompt 03 |
| Required deliverables | gap-map.md |
| Acceptance criteria | Every route and feature is mapped or excluded with a reason. |
| Status | Review |
| Evidence | 50 of 50 features and 90 of 90 menu pages mapped or excluded. Nested pages follow their parent page. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

## Stage 4. Component specifications and design system architecture

### ST-15 Design tokens

| Field | Detail |
| --- | --- |
| Objective | Define primitive, semantic and component tokens, with reference values kept apart from Lozema decisions. |
| Dependencies | ST-12, ST-13 |
| Source instructions | README task 5; prompt 04 |
| Required deliverables | design-tokens.md; design-tokens.json |
| Acceptance criteria | Light, dark and high contrast proposed; every deviation from the reference logged; no new branding. |
| Status | Review |
| Evidence | design-tokens.md and design-tokens.json written. 96 calculated contrast checks pass in three themes. Arabic digits and calendar defaults await the owner. |
| Approval | Owner reviews at G1. New colors, fonts or styles need a separate owner decision. |

### ST-16 Core component specifications

| Field | Detail |
| --- | --- |
| Objective | Specify every component that the preview needs, to a buildable level. |
| Dependencies | ST-13, ST-15 |
| Source instructions | Prompt 04 |
| Required deliverables | component-specs/ (core) |
| Acceptance criteria | Anatomy, variants, states, data contract, tokens, keyboard, RTL and tests are written for each. |
| Status | Review |
| Evidence | 126 core components specified in 13 category files and specs.json. Numbered anatomy is used; labelled drawings come with the live preview. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-17 Remaining component specifications

| Field | Detail |
| --- | --- |
| Objective | Document the scope of every other inventory ID. |
| Dependencies | ST-13, ST-16 |
| Source instructions | Prompt 04 |
| Required deliverables | component-specs/ (remaining); library-catalog.md |
| Acceptance criteria | No inventory ID is left without documented scope. |
| Status | Review |
| Evidence | 46 advanced and deferred components have a documented scope. library-catalog.md covers navigation, search, playground, code samples and theme editor. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-18 Serenity integration map

| Field | Detail |
| --- | --- |
| Objective | Decide reuse, adapter or original build for each component. |
| Dependencies | ST-13, ST-05 |
| Source instructions | README task 8; prompt 04 |
| Required deliverables | serenity-integration-map.md |
| Acceptance criteria | Each decision cites a free Serenity API or states that none exists. |
| Status | Review |
| Evidence | 172 components mapped with source links. Client parts were run in a browser in both directions; C# parts were read only. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

## Stage 5. Arabic-first admin panel architecture

### ST-19 Arabic and RTL standard

| Field | Detail |
| --- | --- |
| Objective | Set binding rules for direction, bidi, digits, calendars, search, sorting, plurals and fonts. |
| Dependencies | ST-06, ST-11 |
| Source instructions | README Arabic policy; prompt 05 |
| Required deliverables | arabic-rtl-standard.md |
| Acceptance criteria | Every rule is testable; Arabic is the baseline. |
| Status | Review |
| Evidence | 40 numbered rules with tests. Text function and sort order tried on PostgreSQL 16. |
| Approval | Owner decides default digits and calendar. |

### ST-20 UX workflows

| Field | Detail |
| --- | --- |
| Objective | Specify administrator workflows for dashboard, catalog, product form, settings and language. |
| Dependencies | ST-13, ST-19 |
| Source instructions | README task 6; prompt 05 |
| Required deliverables | ux-spec.md; workflow matrix |
| Acceptance criteria | Each workflow covers errors, empty, loading, keyboard and three viewports. |
| Status | Review |
| Evidence | 6 workflows with states, keyboard and three widths. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### ST-21 Architecture proposal

| Field | Detail |
| --- | --- |
| Objective | Resolve the React and Serenity boundary and the package structure. |
| Dependencies | ST-05, ST-18 |
| Source instructions | README task 8; prompt 05 |
| Required deliverables | architecture-proposal.md with decision records |
| Acceptance criteria | Alternatives and trade-offs stated; proposed and verified are kept apart. |
| Status | Review |
| Evidence | Three options compared. The owner selected option A on 2026-12-22. Bridge tested with a field, the grid and a dialog. C# not run. |
| Approval | Option A selected by the owner. The other decisions wait for G1. |

### ST-22 Security plan

| Field | Detail |
| --- | --- |
| Objective | Plan sign-in, roles, audit, CSRF, validation, exports and secrets. |
| Dependencies | ST-21 |
| Source instructions | README task 8; prompt 05 |
| Required deliverables | security-plan.md |
| Acceptance criteria | Every control is enforced on the server; nothing simulated is described as real. |
| Status | Review |
| Evidence | 20 controls, each with what free Serenity gives and what Lozema adds. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

## Stage 6. Interactive HTML preview and component catalog

### PV-01 Preview foundation

| Field | Detail |
| --- | --- |
| Objective | Build the token files, Arabic-first page frame, sidebar, header and language switch. |
| Dependencies | ST-15, ST-16, ST-19, ST-20 |
| Source instructions | README task 7; prompt 06; project instructions 7 |
| Required deliverables | preview/index.html and assets |
| Acceptance criteria | Arabic RTL at first paint; no framework or paid asset; preferences persist. |
| Status | Review |
| Evidence | preview/index.html opens without a server. Arabic before any script runs. |
| Approval | HTML prototype work is authorized. It is not production code. |

### PV-02 Preview admin screens

| Field | Detail |
| --- | --- |
| Objective | Build dashboard, catalog table, product form, settings, dialogs and notifications. |
| Dependencies | PV-01 |
| Source instructions | README task 7; prompt 06 |
| Required deliverables | preview/ admin views |
| Acceptance criteria | Search, filter, sort, paging, selection and validation work; simulated parts are labelled. |
| Status | Review |
| Evidence | Dashboard, products, orders, users, settings, audit log, texts, account and sign-in. |
| Approval | As PV-01 |

### PV-03 Preview component catalog and playground

| Field | Detail |
| --- | --- |
| Objective | Show the complete component catalog with states, tokens and live controls. |
| Dependencies | PV-01, ST-17 |
| Source instructions | Prompt 06; project instructions 7 |
| Required deliverables | preview/ catalog views |
| Acceptance criteria | Every inventory ID appears, either interactive or marked as specification only. |
| Status | Review |
| Evidence | 172 of 172 IDs listed: 150 interactive, 9 shown in a page, 13 specification only. All 126 core components are interactive or shown. |
| Approval | As PV-01 |

### PV-04 Preview testing

| Field | Detail |
| --- | --- |
| Objective | Test widths, both directions, keyboard, contrast, overflow and speed. |
| Dependencies | PV-02, PV-03 |
| Source instructions | Prompt 06 |
| Required deliverables | preview-test-report.md; original screenshots |
| Acceptance criteria | Only tests that were run are reported, with failures listed. |
| Status | Review |
| Evidence | preview-test-report.md. 1,544 views without overflow; 41 interaction checks pass. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### PV-05 Preview URL

| Field | Detail |
| --- | --- |
| Objective | Give the owner an address to inspect the preview. |
| Dependencies | PV-04 |
| Source instructions | Project instructions 7; README task 7 |
| Required deliverables | Private preview link and local viewing command |
| Acceptance criteria | The owner can open every view. |
| Status | Review |
| Evidence | Local command and private link in preview-test-report.md. |
| Approval | A private link needs no approval. Any public domain needs the owner's approval of the destination. |

### PV-06 Second color audit and revised preview

| Field | Detail |
| --- | --- |
| Objective | Measure every color of the owner's chosen theme and rebuild the preview's colors from it. |
| Dependencies | PV-05 |
| Source instructions | Owner review of 2026-12-22, parts 2, 3 and 4 |
| Required deliverables | color-inventory.md, .csv and .json; design-tokens.md; preview revision P2 |
| Acceptance criteria | Every listed area has a measured value, a source and a token; no estimated color; all 172 components keep their functions. |
| Status | Review |
| Evidence | 298 entries. 316 automatic comparisons between P2 and the reference match. All preview tests ran again; see preview-test-report.md. |
| Approval | Owner approves the revised design at G1. |

### PV-07 Before and after comparison

| Field | Detail |
| --- | --- |
| Objective | Show the reference values, P1 and P2 side by side. |
| Dependencies | PV-06 |
| Source instructions | Owner review of 2026-12-22, part 5 |
| Required deliverables | visual-comparison.md; visual-comparison/index.html |
| Acceptance criteria | Pictures, swatches and remaining differences are shown; reference pictures stay outside the repository. |
| Status | Review |
| Evidence | 8 page pairs and all changed colors. The version with reference pictures is in the owner's private files. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### PV-08 Licensed fonts

| Field | Detail |
| --- | --- |
| Objective | Replace the system fonts in the preview. |
| Dependencies | PV-06 |
| Source instructions | Owner message of 2026-12-22, 12:22 UTC |
| Required deliverables | preview/assets/fonts; source-register.md |
| Acceptance criteria | Latin and Arabic fonts have an open license and load from the preview itself; no text overflows. |
| Status | Review |
| Evidence | Poppins and IBM Plex Sans Arabic, both SIL OFL 1.1. Tests in preview-test-report.md. |
| Approval | Owner approves the choice of fonts at G1. |

### PV-09 Three themes

| Field | Detail |
| --- | --- |
| Objective | Offer Lozema Azure Classic, Accessible and Dark on one token file. |
| Dependencies | PV-06, PV-08 |
| Source instructions | Owner message of 2026-12-22, 12:26 UTC |
| Required deliverables | themes.md; theme-adjustments.json; design-tokens.json; preview revision P3 with a selector, a saved choice and a comparison page |
| Acceptance criteria | Classic equals the measured values; Accessible and Dark have no contrast finding; no component style names a theme; each theme is tested alone in Arabic and English. |
| Status | Review |
| Evidence | themes.md and preview-test-report.md. |
| Approval | Owner approves the revised design at G1. |

### PV-10 UI and UX audit against the reference

| Field | Detail |
| --- | --- |
| Objective | Compare preview P3 with the reference page by page and record every difference before any design approval. |
| Dependencies | PV-09 |
| Source instructions | Owner message of 2026-12-22, 13:50 UTC |
| Required deliverables | white-proposal/docs/01-findings-matrix.md, .csv and .json |
| Acceptance criteria | Every finding has a severity, a truthful status and a check; the ten High findings are handled before any approval. |
| Status | Review |
| Evidence | 74 findings: 44 Verified, 5 Partially resolved, 5 Pending production verification, 1 Deferred, 19 Accepted difference. None is Critical, 10 are High. The report with reference pictures is private. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-11 Haly White theme proposal

| Field | Detail |
| --- | --- |
| Objective | Specify and show a white theme next to the three Azure themes, with the corrections from the audit. |
| Dependencies | PV-10 |
| Source instructions | Owner messages of 2026-12-22, 13:50, 15:07 and 17:27 UTC |
| Required deliverables | white-proposal/docs, plan, tests, results and ci; the app is in pilot-product-page/base-app |
| Acceptance criteria | White follows owner decisions D1 to D9; 2,136 locked values stay equal; shared rules are checked by a script. |
| Status | Review |
| Evidence | 42 of 42 runs pass (white-proposal/results/summary.json). 2,136 values compared, 0 changed. The owner called the direction promising, not approved. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-12 Product page pilot in two layouts

| Field | Detail |
| --- | --- |
| Objective | Show the product page as Classic View and Tabbed View on one shared form. |
| Dependencies | PV-11 |
| Source instructions | Owner message of 2026-12-22, 18:38 UTC |
| Required deliverables | pilot-product-page (docs/REPORT.md, docs/AUDIT.md, src, tests, results) |
| Acceptance criteria | Switching layout loses no input, error or running upload; other pages are unchanged; the pilot can be turned off. |
| Status | Review |
| Evidence | 30 scenarios pass in both layouts and both languages; 64 of 64 screen sizes; 176 of 176 automatic accessibility checks. Server, uploads and permissions are simulated. Proposed fields are marked and exist in no database. |
| Approval | Owner approval of the result is open; see approval-checklist.md. Eight pilot decisions are open. |

### PV-13 Haly Teal theme

| Field | Detail |
| --- | --- |
| Objective | Add a teal theme with colors measured from the owner's reference pictures. |
| Dependencies | PV-12 |
| Source instructions | Owner messages of 2026-12-22, 20:26, 20:32 and 21:17 UTC |
| Required deliverables | haly-theme/src/haly.tokens.py; haly-theme/haly.tokens.json |
| Acceptance criteria | Only colors differ from Haly White; every required color pair passes; all other themes keep their values. |
| Status | Review |
| Evidence | 86 color pairs pass (results/haly-contrast.json). No automatic accessibility violation at three widths in Arabic and English. The owner chose #47423E for header and rail and approved the direction, not the finished theme. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-14 Haly Red theme

| Field | Detail |
| --- | --- |
| Objective | Add a second theme with the exact colors of the owner's own app. |
| Dependencies | PV-13 |
| Source instructions | Owner message of 2026-12-22, 21:32 UTC |
| Required deliverables | haly-theme/src/haly-red.tokens.py; haly-theme/haly-red.tokens.json |
| Acceptance criteria | Colors equal the owner's list; colors without a match are named; Haly Teal is unchanged. |
| Status | Review |
| Evidence | 89 color pairs pass (results/haly-red-contrast.json). 13 colors have no match in the list and keep the Haly Teal value. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-15 Owner's red logo in every theme

| Field | Detail |
| --- | --- |
| Objective | Show the logo in white on its own red box in every theme. |
| Dependencies | PV-13 |
| Source instructions | Owner messages of 2026-12-22, 21:21, 21:32 and 21:53 to 22:19 UTC |
| Required deliverables | haly-theme/src/logo.svg, logo-mark.svg, logo-motion.png |
| Acceptance criteria | The red box fills the header; up to 1199px only the L shows; motion plays once and never with reduced motion. |
| Status | Review |
| Evidence | results/logo.json passes. The shape was traced from a picture, with red #E31F01. The owner's vector files arrived later in the folder logo/ (commit a13cef1), with red #E52405; PV-18 replaces the traced shape. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-16 Header, side menu and theme names

| Field | Detail |
| --- | --- |
| Objective | Apply the owner's changes to the shell in every theme. |
| Dependencies | PV-13 |
| Source instructions | Owner messages of 2026-12-22, 21:53 to 22:19 UTC |
| Required deliverables | haly-theme/src/build.py |
| Acceptance criteria | Back arrow before the logo; header always visible; side menu 240px in Arabic and 264px in English; two arrows close and open it; the choice is saved; six themes shown under Haly names with unchanged ids. |
| Status | Review |
| Evidence | results/nav.json, back.json and haly-leak.json pass: 3,510 values of the older modes unchanged. |
| Approval | Owner approval of the result is open; see approval-checklist.md. |

### PV-17 Visual and speed baseline of the previews

| Field | Detail |
| --- | --- |
| Objective | Record how the previews look and how fast they are before production changes. |
| Dependencies | PV-11 |
| Source instructions | Owner message of 2026-12-22, 17:27 UTC |
| Required deliverables | white-proposal/results/performance.json and baseline-compare.json; 796 pictures kept outside the repository |
| Acceptance criteria | Pictures taken twice are equal; speed measured before and after, with limits. |
| Status | Review |
| Evidence | 796 pictures compared, 0 changed; 22 speed measures within limits. It covers the three blue themes and White with the older shell. Haly Teal, Haly Red, the logo and the new shell are not in it; see PV-18. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### PV-18 Final preview and new baseline

| Field | Detail |
| --- | --- |
| Objective | Bring the approved design into one last preview revision and record it as the reference for production. |
| Dependencies | PV-14, PV-15, PV-16, PV-17, decision O-1 |
| Source instructions | Owner rules of 2026-12-22, 17:27 and 21:32 UTC; STRUCTURE G1 |
| Required deliverables | New preview revision with fingerprint; picture and speed baseline of all six themes |
| Acceptance criteria | Logo comes from the files in logo/; opening a component page directly gives no script error; the two sample texts that name Serenity are replaced; the preview library shows all six themes; pictures of six themes in two languages and three sizes, taken twice and equal; 2,136 locked values equal. |
| Status | Review |
| Evidence | Revision P4: official logo files, #E52405, Haly Teal and Tabbed as defaults, no script error on a direct component page, sample texts replaced. 1,080 pictures taken twice, none changed; 27 speed measures within limits: haly-theme/baseline/README.md. 2,136 locked values equal. |
| Approval | O-1 approved on 2026-12-23. The owner reviews the published revision. |

## Stage 7. Research review and implementation planning

### RV-01 Coverage and risk review

| Field | Detail |
| --- | --- |
| Objective | Reconcile results with every instruction. |
| Dependencies | ST-01 to ST-22, PV-04 |
| Source instructions | README tasks 9 and 10; prompt 07 |
| Required deliverables | coverage-matrix.md (final); risk-register.md; quality-plan.md |
| Acceptance criteria | No instruction is without evidence or a blocker; budgets are justified. |
| Status | Review |
| Evidence | coverage-matrix.md, risk-register.md and quality-plan.md. |
| Approval | None. Research is authorized by the owner decisions of 2026-12-22. |

### RV-02 Implementation plan

| Field | Detail |
| --- | --- |
| Objective | Turn the approved scope into detailed build tasks. |
| Dependencies | RV-01, ST-21 |
| Source instructions | Prompt 07 |
| Required deliverables | task-backlog.md (implementation part, detailed) |
| Acceptance criteria | Each task has size, dependencies, tests and gate. |
| Status | Review |
| Evidence | Detailed build tasks at the end of this file; every core and advanced component is assigned. |
| Approval | Owner approval required at G1. |

### RV-03 G1 owner review

| Field | Detail |
| --- | --- |
| Objective | Present the preview and implementation plan and stop. |
| Dependencies | PV-07, PV-10, PV-12, PV-14, PV-15, PV-16, PV-17, RV-04 |
| Source instructions | STRUCTURE G1; prompt 07; project instructions 8; owner review of 2026-12-22, part 6 |
| Required deliverables | approval-checklist.md; handoff.md |
| Acceptance criteria | Written approval names the preview revision and the implementation scope. |
| Status | Approved |
| Evidence | Approved in writing on 2026-12-23, 05:11 UTC, for the plan at 5ba23ab. Words in approval-checklist.md. |
| Approval | GATE G1 passed. It does not cover the Design Freeze, main, or any release. |

### RV-04 Plan update of 2026-12-23

| Field | Detail |
| --- | --- |
| Objective | Bring the plan and its documents up to date with all work after P3. |
| Dependencies | RV-02, PV-16, PV-17 |
| Source instructions | Owner message of 2026-12-23, 04:56 UTC |
| Required deliverables | task-backlog.md, build-tasks.json, coverage-matrix.md, approval-checklist.md and the related documents |
| Acceptance criteria | All ten stages and all task fields stay; finished work has evidence; build tasks cover the six themes, logo, shell, both product layouts and all open findings; open decisions stay open. |
| Status | Review |
| Evidence | Version 2 of this file. |
| Approval | Owner approval of the plan is part of G1. |

## Stage 8. React and TypeScript library implementation

### IM-01 Lozema Core

| Field | Detail |
| --- | --- |
| Objective | Build framework-neutral tokens, six themes, the logo and the shared base, with checks and baselines first. |
| Dependencies | RV-03, PV-18, O-1, O-2 |
| Source instructions | Prompt 08; owner messages of 2026-12-22, 12:26, 17:27, 20:26 and 21:32 UTC |
| Required deliverables | src/Lozema.Core; tests/ |
| Acceptance criteria | 2,136 locked values and the approved values of each newer theme stay equal; no component style names a theme; the logo appears on its red box in all six themes; both directions pass visual checks against the baseline. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. Haly White also needs O-2; Haly Teal and Haly Red need O-1. |

### IM-02 Primitives and form controls

| Field | Detail |
| --- | --- |
| Objective | Build the base components on the shared layer, with typed APIs. |
| Dependencies | IM-01 |
| Source instructions | Prompt 08 |
| Required deliverables | src/Lozema.Core/components (base) |
| Acceptance criteria | Each has typed API, keyboard, RTL, unit and accessibility tests, and a library page. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### IM-03 Navigation, overlays, feedback and record pages

| Field | Detail |
| --- | --- |
| Objective | Build the approved shell, dialogs, search, forms and the shared record page. |
| Dependencies | IM-01, IM-02, O-1, O-4 |
| Source instructions | Prompt 08; owner messages of 2026-12-22, 18:38 and 21:53 to 22:19 UTC |
| Required deliverables | src/Lozema.Core/components (shell, overlays, search, forms, record) |
| Acceptance criteria | The shell equals the approved preview; Focus and Escape behaviour is tested in both directions; a record keeps its input when the layout changes. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. Record page parts also need O-4. |

### IM-04 React library, data grid and advanced patterns

| Field | Detail |
| --- | --- |
| Objective | Build the React components, grid wrapper, charts and the approved advanced features. |
| Dependencies | IM-01, IM-03, IM-05 |
| Source instructions | Prompt 08 |
| Required deliverables | src/Lozema.React; charts in src/Lozema.Core |
| Acceptance criteria | Each component behaves as its core relative; the grid meets the approved row count and speed budget. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### IM-05 Native Serenity adapters

| Field | Detail |
| --- | --- |
| Objective | Connect Lozema styles and components to Serenity widgets. |
| Dependencies | IM-01, IM-02 |
| Source instructions | Prompt 08; ST-21 decision |
| Required deliverables | src/Lozema.Bridge, the name chosen by the owner on 2026-12-22; STRUCTURE.md still lists it as src/Lozema.Serenity |
| Acceptance criteria | Works with free packages only; no duplicate runtime without a decision record; column names, totals and pages stay in view in the real Serenity grid. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### IM-06 Component library site and playground

| Field | Detail |
| --- | --- |
| Objective | Publishable docs with live examples and theme editor. The library is the permanent visual reference. |
| Dependencies | IM-02 |
| Source instructions | Prompt 08; owner message of 2026-12-22, 17:27 UTC |
| Required deliverables | docs/ |
| Acceptance criteria | Every released component has a page in Arabic and English with its states in all six themes. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

## Stage 9. ASP.NET Core admin panel implementation

### AD-01 Admin host on PostgreSQL

| Field | Detail |
| --- | --- |
| Objective | Create the ASP.NET Core and Serene application with migrations and seed data. |
| Dependencies | IM-01 |
| Source instructions | Prompt 09 |
| Required deliverables | examples/Lozema.Admin; src/Lozema.AspNetCore |
| Acceptance criteria | Runs from documented local steps against PostgreSQL. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### AD-02 Sign-in, users, roles and permissions

| Field | Detail |
| --- | --- |
| Objective | Implement server-enforced access. |
| Dependencies | AD-01, IM-03, IM-05 |
| Source instructions | Prompt 09; ST-22 |
| Required deliverables | Admin security modules |
| Acceptance criteria | Denied access is tested on the server, search for people included. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### AD-03 Server localization

| Field | Detail |
| --- | --- |
| Objective | Render Arabic RTL on first response, with an English switch. |
| Dependencies | AD-01, IM-05 |
| Source instructions | Prompt 09; ST-19 |
| Required deliverables | Localization module |
| Acceptance criteria | First HTML response has lang=ar and dir=rtl. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### AD-04 Dashboard, catalog and product page

| Field | Detail |
| --- | --- |
| Objective | Implement dashboard, search, tables, orders and the product page. |
| Dependencies | AD-01, AD-02, IM-03, IM-04, IM-05, O-4 |
| Source instructions | Prompt 09; owner message of 2026-12-22, 18:38 UTC |
| Required deliverables | Admin modules |
| Acceptance criteria | Real persistence and validation tested; the product page works in the layouts the owner approved. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. The product page also needs O-4. |

### AD-05 Settings, profile and audit

| Field | Detail |
| --- | --- |
| Objective | Implement settings, account and audit log. |
| Dependencies | AD-02, AD-04, IM-02, IM-03, IM-04 |
| Source instructions | Prompt 09 |
| Required deliverables | Admin modules |
| Acceptance criteria | Changes are audited with user and time and read correctly in both languages (F-002); theme, menu and layout choices are stored with the user account. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

## Stage 10. Testing, documentation, performance and release

### QA-01 Automated verification

| Field | Detail |
| --- | --- |
| Objective | Run build, lint, types, unit, integration and end-to-end tests. |
| Dependencies | All above |
| Source instructions | Prompt 10 |
| Required deliverables | Test reports |
| Acceptance criteria | Commands, revisions and failures recorded. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### QA-02 Accessibility and visual regression

| Field | Detail |
| --- | --- |
| Objective | Check WCAG 2.2 AA and visuals in both directions, in all six themes, at three sizes, and on real devices. |
| Dependencies | QA-01 |
| Source instructions | Prompt 10 |
| Required deliverables | Audit reports |
| Acceptance criteria | Failures fixed or waived by the owner; Safari, Firefox, Windows, phones and screen readers are covered. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### QA-03 Performance, security and licenses

| Field | Detail |
| --- | --- |
| Objective | Measure budgets; scan dependencies, secrets and provenance. |
| Dependencies | QA-01 |
| Source instructions | Prompt 10 |
| Required deliverables | Reports; notices |
| Acceptance criteria | No secret, commercial asset or unlicensed file; no speed limit exceeded. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### QA-05 Branding and naming audit

| Field | Detail |
| --- | --- |
| Objective | Make sure that the product presents itself only as Lozema. |
| Dependencies | QA-01 |
| Source instructions | Owner's Independent Branding and Naming Policy, 2026-12-22 |
| Required deliverables | Automated branding check; branding-audit.md |
| Acceptance criteria | No Serenity, Serene or StartSharp branding in the areas listed under Branding and naming policy; every remaining mention is on the allowed list; legal notices are complete. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. |

### QA-06 Design Freeze and default theme

| Field | Detail |
| --- | --- |
| Objective | Prepare the evidence for two separate owner decisions and carry them out. |
| Dependencies | QA-02, O-3 |
| Source instructions | Owner message of 2026-12-22, 17:27 UTC |
| Required deliverables | Evidence report; one setting for the default theme |
| Acceptance criteria | No finding that blocks the freeze is open, F-002 first; each decision is recorded in the owner's words. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. O-6 and O-3 are separate decisions. |

### QA-04 Release candidate

| Field | Detail |
| --- | --- |
| Objective | Prepare packages, documentation and rollback plan. |
| Dependencies | QA-03, QA-05, QA-06, O-6 |
| Source instructions | Prompt 10 |
| Required deliverables | Release candidate |
| Acceptance criteria | Reproducible from a clean checkout. |
| Status | Blocked |
| Evidence | None. |
| Approval | BLOCKED by G1. Needs Husam's written approval of the preview and the plan. Publishing, deployment and merge each need separate approval (O-7). |

## Detailed build tasks

Added by RV-02, revised by RV-04 on 2026-12-23. Every task here is **Blocked by G1** (decision O-5). Claude builds and tests; the owner approves at the gates. Source instructions and approval are those of the parent task above, evidence is None, and the deliverables are the folders in the second table. The complete record of each task is in `build-tasks.json`. Each task also needs its own tests, Arabic and English text and a library page before it can be called done.

Size compares the tasks with each other. S is small, M is medium and L is large. It is not a promise of time.

The 166 core and advanced components are each assigned to one task. The 6 deferred components are in no task: footer, rating, signature pad, carousel, stage board and map.

O-1, O-2, O-3, O-4 and O-6 are owner decisions, listed at the start of this file. A task that names one waits for that answer as well as for G1.

| ID | Task | Components | Depends on | Size | Finished when |
| --- | --- | --- | --- | --- | --- |
| IM-01.1 | Workspace, build and MIT notices | - | G1 | S | A clean checkout builds with one command; the license check runs |
| IM-01.5 | Design rules, pictures and speed as checks in the repository | - | IM-01.1, PV-18 | M | The 21 design rules, the locked value list, the baseline of PV-18 and the speed limits run on every change and stop it when they fail; one planted fault for each check is caught |
| IM-01.2 | Token layers, three blue themes, high contrast, densities and icons | FND 01, 02, 03, 04, 05, 06, 07 | IM-01.5 | M | 2,136 locked values equal the frozen list; Haly Blue, Haly Blue Dark and high contrast pass all color pairs; Haly Blue Classic keeps only its listed weak colors; ids stay azure-accessible, azure-classic and azure-dark |
| IM-01.3 | Direction, focus, type and motion base | FND 08, 09 | IM-01.2 | M | No left or right properties in the CSS; pictures match in both directions; repeated fixed lengths become tokens and the allowance only shrinks |
| IM-01.4 | Arabic text functions and search rule in TypeScript | - | IM-01.5 | S | 34 bilingual queries and the shared test list for search, digits and plurals pass |
| IM-01.6 | Logo from the owner's files | - | IM-01.2 | S | Made from logo/ without redrawing; white on its own red box in all six themes and high contrast; only the L up to 1199px; motion plays once on opening, after sign-in and under the pointer; a still file is used with reduced motion, because the animated SVG does not check that setting itself; it never mirrors |
| IM-01.7 | Haly White values (lozema-white) | - | IM-01.2, O-2 | S | Equal to the approved specification, own primitive names; locked list unchanged |
| IM-01.8 | Haly Teal values (haly) | - | IM-01.2, O-1 | S | Equal to haly.tokens.json of the approved revision; 86 color pairs pass; header and rail #47423E |
| IM-01.9 | Haly Red values (haly-red) | - | IM-01.8 | S | Equal to haly-red.tokens.json of the approved revision; 89 color pairs pass |
| IM-02.1 | Buttons and menus | ACT 01, 02, 03, 04, 05, 06, 07, 08, 09, 10; OVL 05, 06 | IM-01.3 | M | Keyboard and axe tests in both directions |
| IM-02.2 | Fields | INP 01, 02, 03, 04, 05, 06, 07, 08, 11, 12; FRM 01 | IM-02.1, IM-01.4 | L | Arabic digits accepted; error text is linked to the field; field edges reach 3:1; one disabled look |
| IM-02.3 | Choice controls | SEL 01, 02, 03, 04, 05, 06, 07, 08, 09 | IM-02.1, IM-01.4 | L | Search matches Arabic letter forms; list keys work; 20px boxes, larger on touch |
| IM-02.4 | Date and time | DAT 01, 02, 03, 04, 07, 09 | IM-02.2 | L | Typed and chosen dates agree; arrows mirror; Hijri display is right for a list of known dates |
| IM-02.5 | Status and messages | FBK 01, 02, 03, 04, 05, 06, 07, 08, 09, 10; OVL 07 | IM-02.1 | M | Messages are announced once; the count sits inside the bell button |
| IM-02.6 | Old and new value | LST 08 | IM-01.3 | S | 132 value pairs and empty values read in the right order in both directions; each value is isolated and the arrow points to the new value. F-002 stays open until AD-05.2 |
| IM-03.1 | Dialogs and panels | OVL 01, 02, 03, 04 | IM-02.1 | M | The page behind stays locked; focus enters, stays and returns; Escape works |
| IM-03.2 | Shell: header, back arrow, rail and side menu | NAV 01, 02, 03, 05, 06, 07, 08, 09, 10, 11, 12, 13, 16 | IM-03.1, IM-01.6, O-1 | L | Header always visible at every size; back arrow asks before losing changes and never leaves the app; side menu 240px in Arabic and 264px in English; two arrows at the foot of the rail close and open it and the choice is kept; rail only from 992 to 1199px; every page reachable with the menu closed; works at 320px; skip link and landmarks present |
| IM-03.3 | Command palette and notifications | OVL 09, 10 | IM-03.1, IM-01.4 | M | Keyboard only use; Arabic and English search; right shortcut on a real Mac and none on touch |
| IM-03.4 | Content display | LST 01, 02, 03, 04, 05, 06, 09, 11 | IM-02.1 | M | Long and mixed text does not overflow |
| IM-03.5 | Forms, filter bar and wizard | FRM 02, 04, 05, 06, 08, 10 | IM-02.2, IM-03.1 | L | Error summary, unsaved changes and translation fields tested; filters stay in the address and one step clears them; the first order starts at 330px or higher on a phone, or the owner accepts the difference |
| IM-03.6 | Record page: one form, two layouts, image manager | INP 13 | IM-03.5, IM-03.2, O-4 | L | Changing between Classic and Tabbed keeps input, errors and running uploads and sends no request; errors are counted on closed tabs; layout is a template, so no field exists twice; only layouts the owner keeps are built |
| IM-04.2 | Charts | CHT 01, 02, 03, 05, 06, 08, 09 | IM-01.3 | M | Each chart has a data table and keyboard reading; direction and dates are shown and read out; nine digit amounts fit |
| IM-05.1 | Serenity theme | - | IM-01.3 | M | Free Serenity editors, dialogs and menus follow the tokens in both directions and all six themes |
| IM-05.2 | Grid adapter with accessibility | - | IM-05.1 | L | Grid roles and sort state appear in the page; column names, totals and pages stay in view with and without a pinned column; 10,000 rows within the budget; 21 order rows at 1920 x 1080, or the owner accepts fewer; offered to the Serenity project if the owner agrees |
| IM-05.3 | Property form and adapted editors | FRM 03 | IM-05.1, IM-02.4 | L | Forms from C# definitions work in Arabic and English |
| IM-05.4 | React bridge | - | IM-05.1, IM-02.2 | M | Repeats the study tests: field, grid, dialog, clean removal |
| IM-04.1 | React grid wrapper | GRD 01, 02, 03, 04, 05, 08, 09, 10, 11, 14, 15, 20, 22; SEL 10 | IM-05.2, IM-05.4 | L | Keyboard, sort state and row counts are exposed; 10,000 rows within the budget |
| IM-04.3 | Advanced components, first group | NAV 04, 15; INP 09, 10, 14, 15, 16, 19; SEL 11, 12, 13; DAT 05, 06, 08; FRM 07, 09; FND 10 | IM-03.5, IM-03.2 | L | As their core relatives |
| IM-04.4 | Advanced components, second group | GRD 06, 07, 12, 13, 16, 17, 18, 19, 21; LST 07, 10; FBK 11, 12; OVL 08, 11; CHT 04, 07, 11, 12 | IM-04.1, IM-04.2 | L | As their core relatives |
| IM-06.1 | Component library site in Arabic and English | - | IM-02.5 | L | Every released component has a page, an example, its states in all six themes and its test evidence; it grows with each component task |
| IM-06.2 | Theme editor | - | IM-06.1 | M | Warns when a color pair is hard to read; exports tokens; cannot change a locked theme |
| AD-01.1 | Serene host on .NET 10 and PostgreSQL | - | IM-01.5 | M | First run on an empty database by the written steps |
| AD-01.2 | Migrations and fictional data | - | AD-01.1 | M | Up and down migrations run; no real data |
| AD-01.3 | Arabic search in the database | - | AD-01.2, IM-01.4 | S | Same shared test list as TypeScript |
| AD-02.1 | Sign-in, sessions and account | ADM 10, 12 | AD-01.1, IM-05.3 | L | SEC-01, 02, 04, 08 and 19; the logo stands on the sign-in page |
| AD-02.2 | Second factor | ADM 11 | AD-02.1 | M | SEC-03 |
| AD-02.3 | Users, roles and permissions | ADM 06, 07 | AD-02.1, IM-05.2, IM-03.5, IM-03.3, AD-01.3 | L | SEC-05, 06 and 07; each endpoint is called without rights; global search shows people only to those allowed to see them; search and filters among 500 people |
| AD-05.4 | Invitations and activity for each person | - | AD-02.3, AD-05.2 | M | Send, expire, resend and withdraw an invitation; one page with the sign-ins, sessions and changes of a person |
| AD-03.1 | Arabic first response and language switch | - | AD-01.1 | S | First HTML has lang=ar and dir=rtl |
| AD-03.2 | Language and text manager | ADM 08 | AD-03.1, IM-05.2 | M | A missing text shows Arabic and is recorded |
| AD-04.1 | Dashboard | ADM 01 | IM-04.2, IM-03.4, AD-02.3, IM-05.4 | M | Figures equal the database; each part fails alone |
| AD-04.2 | Products list and orders | ADM 02 | IM-05.3, AD-02.3, AD-01.3, IM-03.5 | L | Workflows WF-2 and WF-4 end to end; two people editing one record |
| AD-04.3 | Product page | ADM 03 | AD-04.2, IM-03.6, O-4 | L | WF-3 end to end in each approved layout; saving, rights, image storage and conflicts are real; the layout choice is kept for each person; only fields that the owner confirmed are in the database |
| AD-05.1 | Settings | ADM 05 | AD-02.3, IM-03.2, IM-03.3 | M | WF-5; secrets are never returned; theme and side menu choices are stored with the account; every setting that can be reset shows its default |
| AD-05.2 | Audit log | ADM 09 | AD-02.3, IM-02.6, IM-04.2, IM-03.5 | M | SEC-14; F-002 proven on real records in both languages, empty values included; filters work together; days follow the reader's time zone; 12 rows at 1280 x 760, or the owner accepts fewer |
| AD-05.3 | Advanced admin patterns | ADM 04, 13, 14, 15 | AD-04.2 | L | Each has a workflow test |
| QA-01.1 | Full automated run from a clean checkout | - | All above | M | Commands, revision and failures are written down |
| QA-02.1 | Checks by people, on real devices and with screen readers | - | QA-01.1 | L | NVDA, VoiceOver and TalkBack, Safari, Firefox, Windows and real phones, in Arabic and English; failures fixed or accepted by the owner |
| QA-02.2 | Picture comparison with the baseline | - | QA-01.1 | M | Both directions, three sizes, six themes and high contrast; every difference is intended and reviewed |
| QA-03.1 | Speed, security and license checks | - | QA-01.1 | M | Budgets in quality-plan.md and all SEC controls; fonts, logo files and pictures have a known origin |
| QA-05.1 | Branding and naming audit, automated | - | QA-01.1 | M | The check runs in CI; no mention outside the allowed list; pictures reviewed by a person; notices complete |
| QA-06.1 | Evidence for the Design Freeze | - | QA-02.1, QA-02.2 | S | All 74 findings have a final status with evidence; F-002 is Verified in production; the owner's decision O-6 is recorded |
| QA-06.2 | Default theme | - | QA-02.1, O-3 | S | One setting changes only if the owner decides so; people who chose a theme keep it; the way back is tested |
| QA-04.1 | Release candidate and way back | - | QA-06.1, QA-03.1, QA-05.1, O-6 | M | Builds again from a clean checkout; the owner decides on release |

### Folders, findings and roadmap steps

One folder has one owner, so tasks can run side by side. The findings are those of the audit; all 55 that need work are here, and the other 19 are accepted differences. The last column links to the step in `white-proposal/docs/03-implementation-roadmap.md`. **This file replaces that roadmap** where they differ; the roadmap stays as the record of 2026-12-22.

| ID | Folder | Findings | Roadmap step |
| --- | --- | --- | --- |
| IM-01.1 | `build/`<br>`.github/workflows/` | - | P-01 |
| IM-01.5 | `tests/` | - | P-01 |
| IM-01.2 | `src/Lozema.Core/tokens/`<br>`src/Lozema.Core/icons/` | F-027, F-028 | P-02 |
| IM-01.3 | `src/Lozema.Core/base/` | F-034, F-057, F-067, F-069 | P-05 |
| IM-01.4 | `src/Lozema.Core/text/` | F-005, F-006, F-016, F-017, F-019 | P-03 |
| IM-01.6 | `src/Lozema.Core/logo/` | - | new |
| IM-01.7 | `src/Lozema.Core/themes/white/` | F-009, F-023, F-024, F-025, F-026, F-030, F-041, F-045, F-048, F-062 | W-01 |
| IM-01.8 | `src/Lozema.Core/themes/haly/` | - | new |
| IM-01.9 | `src/Lozema.Core/themes/haly-red/` | - | new |
| IM-02.1 | `src/Lozema.Core/components/actions/` | - | P-08 |
| IM-02.2 | `src/Lozema.Core/components/fields/text/` | F-040, F-049, F-050 | P-11 |
| IM-02.3 | `src/Lozema.Core/components/fields/choice/` | F-052 | P-11 |
| IM-02.4 | `src/Lozema.Core/components/fields/date/` | - | P-11 |
| IM-02.5 | `src/Lozema.Core/components/feedback/` | F-053 | P-08 |
| IM-02.6 | `src/Lozema.Core/components/change/` | F-002 | P-06 |
| IM-03.1 | `src/Lozema.Core/components/overlays/` | F-007, F-042, F-043, F-044, F-054 | P-12 |
| IM-03.2 | `src/Lozema.Core/components/shell/` | F-008, F-010, F-035 | P-16 |
| IM-03.3 | `src/Lozema.Core/components/search/` | F-011, F-013, F-014, F-015 | P-17 |
| IM-03.4 | `src/Lozema.Core/components/content/` | - | P-13 |
| IM-03.5 | `src/Lozema.Core/components/forms/`<br>`src/Lozema.Core/components/filters/` | F-036, F-073 | P-18 |
| IM-03.6 | `src/Lozema.Core/components/record/` | - | new |
| IM-04.2 | `src/Lozema.Core/components/charts/` | F-001, F-022, F-055, F-056 | P-09 |
| IM-05.1 | `src/Lozema.Bridge/theme/` | - | P-10 |
| IM-05.2 | `src/Lozema.Bridge/grid/` | F-004, F-038, F-065 | P-15 |
| IM-05.3 | `src/Lozema.Bridge/forms/` | - | P-19 |
| IM-05.4 | `src/Lozema.Bridge/react/` | - | P-19 |
| IM-04.1 | `src/Lozema.React/grid/` | - | P-20 |
| IM-04.3 | `src/Lozema.React/advanced-forms/` | - | P-20 |
| IM-04.4 | `src/Lozema.React/advanced-data/` | - | P-20 |
| IM-06.1 | `docs/library/` | - | P-14 |
| IM-06.2 | `docs/theme-editor/` | - | P-14 |
| AD-01.1 | `src/Lozema.AspNetCore/hosting/`<br>`examples/Lozema.Admin/Host/` | - | P-04 |
| AD-01.2 | `examples/Lozema.Admin/Migrations/` | - | P-04 |
| AD-01.3 | `src/Lozema.AspNetCore/search/` | - | P-07 |
| AD-02.1 | `examples/Lozema.Admin/Modules/Administration/Account/` | F-074 | P-21 |
| AD-02.2 | `examples/Lozema.Admin/Modules/Administration/SecondFactor/` | F-074 | P-21 |
| AD-02.3 | `examples/Lozema.Admin/Modules/Administration/Users/` | F-018, F-071 | P-21 |
| AD-05.4 | `examples/Lozema.Admin/Modules/Administration/Invitations/` | F-071 | P-21 |
| AD-03.1 | `src/Lozema.AspNetCore/culture/` | - | P-04 |
| AD-03.2 | `examples/Lozema.Admin/Modules/Texts/` | - | P-25 |
| AD-04.1 | `examples/Lozema.Admin/Modules/Dashboard/` | - | P-22 |
| AD-04.2 | `examples/Lozema.Admin/Modules/Sales/` | - | P-23 |
| AD-04.3 | `examples/Lozema.Admin/Modules/Catalog/Product/` | - | new |
| AD-05.1 | `examples/Lozema.Admin/Modules/Settings/` | F-072 | P-25 |
| AD-05.2 | `examples/Lozema.Admin/Modules/Audit/` | F-002, F-003, F-020, F-021 | P-24 |
| AD-05.3 | `examples/Lozema.Admin/Modules/Advanced/` | - | P-23 |
| QA-01.1 | `results/run/` | - | Q-01 |
| QA-02.1 | `results/people/` | - | Q-02 |
| QA-02.2 | `results/pictures/` | - | Q-01 |
| QA-03.1 | `results/checks/` | - | Q-01 |
| QA-05.1 | `results/branding/` | - | Q-01 |
| QA-06.1 | `results/freeze/` | - | D-01 |
| QA-06.2 | `src/Lozema.Core/default-theme.json` | - | D-02 |
| QA-04.1 | `release/` | - | D-03 |

### Findings that are not closed yet

| Finding | Status | What is missing | Closed by |
| --- | --- | --- | --- |
| F-002 | Pending production verification | Old and new values must read correctly on real audit records. **Blocks the Design Freeze** | IM-02.6, then AD-05.2 |
| F-004 | Pending production verification | Fixed column names in the real Serenity grid | IM-05.2 |
| F-013 | Pending production verification | Shortcut hint on a real Mac | IM-03.3 |
| F-018 | Pending production verification | The server hides people from those without rights | AD-02.3 |
| F-021 | Pending production verification | Days follow the reader's time zone and calendar | AD-05.2 |
| F-020 | Partially resolved | 6 rows are visible at 1280 x 760; the audit asked for 12 | AD-05.2 |
| F-036 | Partially resolved | The first order starts at 372px in English and 381px in Arabic; the audit asked for 330 | IM-03.5 |
| F-038 | Partially resolved | 19 order rows at 1920 x 1080; the audit asked for 21 | IM-05.2 |
| F-071 | Partially resolved | Invitations and activity for each person are not built | AD-02.3, AD-05.4 |
| F-072 | Partially resolved | 9 of 15 settings show a default and a reset | AD-05.1 |
| F-074 | Deferred | Real sign-in, second factor and outside sign-in | AD-02.1, AD-02.2 |

The 44 Verified findings are verified in the proposal, not in production. Their tasks must prove them again there.

### Order

Tasks on one line can run at the same time. The order takes the owner decisions as given; a task whose decision is open waits, and tasks that do not depend on it go on.

| Step | Tasks |
| --- | --- |
| 1 | IM-01.1 |
| 2 | IM-01.5 |
| 3 | IM-01.2, IM-01.4, AD-01.1 |
| 4 | IM-01.3, IM-01.6, IM-01.7, IM-01.8, AD-01.2, AD-03.1 |
| 5 | IM-01.9, IM-02.1, IM-02.6, IM-04.2, IM-05.1, AD-01.3 |
| 6 | IM-02.2, IM-02.3, IM-02.5, IM-03.1, IM-03.4, IM-05.2 |
| 7 | IM-02.4, IM-03.2, IM-03.3, IM-03.5, IM-05.4, IM-06.1, AD-03.2 |
| 8 | IM-03.6, IM-05.3, IM-04.1, IM-04.3, IM-06.2 |
| 9 | IM-04.4, AD-02.1 |
| 10 | AD-02.2, AD-02.3 |
| 11 | AD-04.1, AD-04.2, AD-05.1, AD-05.2 |
| 12 | AD-05.4, AD-04.3, AD-05.3 |
| 13 | QA-01.1 |
| 14 | QA-02.1, QA-02.2, QA-03.1, QA-05.1 |
| 15 | QA-06.1, QA-06.2 |
| 16 | QA-04.1 |

### What changed in this version

- New tasks: IM-01.5 to IM-01.9, IM-02.6, IM-03.6, AD-05.4, AD-04.3, QA-06.1 and QA-06.2. Other ids keep their meaning.
- Checks and baselines now come before the first token or server file.
- Dependencies that were missing: Arabic text functions before choice controls and global search; filters, charts and the old and new value part before the audit log; filters, search and database search before users; shell and search before settings; content parts before the dashboard.
- AD-01 no longer waits for the Serenity adapters. The sign-in and user pages do.
- Dependencies of the parent tasks are now calculated from their detailed tasks.

### Smaller first scope

If you want to see a working admin sooner, approve only the core components. IM-04.3, IM-04.4, IM-06.2, AD-05.4 and AD-05.3 then wait for a later decision. Before the release checks nothing else depends on them. Prompt 08 asks for the theme editor, so leaving it for later is your choice.
