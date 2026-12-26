# Risk and license register

2026-12-23. Likelihood and effect are Claude's judgement: low, medium or high.

## Risks

| ID | Risk | Likelihood | Effect | What we do | Watch for |
| --- | --- | --- | --- | --- | --- |
| R-01 | Copying commercial StartSharp code, icons or images | Low | High | Work from behaviour and measurements only; private pictures stay outside the repository; check at each review | A file without a clear origin |
| R-02 | The Serenity and React versions of a component drift apart | Medium | Medium | One CSS layer and one shared test list; build twice only when needed | A test passes in one version only |
| R-03 | The C# side was read but never run in this study | Medium | High | AD-01.1 is among the first build tasks | Trouble in the first run |
| R-04 | Free Serenity templates target SQL Server; PostgreSQL differs | Medium | Medium | Test migrations and queries on PostgreSQL from the first day | Failing migration |
| R-05 | Grid accessibility needs changes inside SleekGrid | Medium | High | Extension first; offer the change to the project; a table view as fallback | Screen reader test in IM-05.2 |
| R-06 | Serenity updates break the adapters | Medium | Medium | Fixed versions; adapters in one package; tests before each update | Failing adapter test |
| R-07 | Scope is large: 172 components and a full admin | High | Medium | Core first; advanced parts can wait without blocking | Tasks open for long |
| R-08 | Arabic wording is judged by one person only | Medium | Medium | Word list and review by a second Arabic reader before release | Different words for one idea |
| R-09 | TypeScript 7.1 and new libraries do not fit together | Medium | Medium | Fixed versions; check in IM-01.1 | Type errors in outside packages |
| R-10 | Security features missing from free Serenity are built wrongly | Medium | High | Follow security-plan.md; tests for each control; outside review before real data | Any failed SEC test |
| R-11 | A font fails to load and the system font takes its place | Low | Low | Fonts are served by the application; text stays visible while they load | Text wraps differently |
| R-15 | Haly Blue Classic (`azure-classic`) keeps 16 weak colors by the owner's choice | High | Medium | Haly Blue is the default; the picker names the limit; themes.md lists it | A site that must meet WCAG 2.2 AA uses Classic |
| R-14 | Reference branding stays in a text, file or package name | Medium | Medium | Automated branding check, QA-05 | A mention outside the allowed list |
| R-12 | The previews were tested in Chromium only | Medium | Medium | Owner review on the Mac; more browsers in the build | Reports from the review |
| R-13 | The name Lozema or package names are already in use | Medium | Medium | Check package names and trademarks before release | Name taken |
| R-16 | Audit log shows a change backwards in the product (F-002) | Low | High | Own component IM-02.6; proof on real records in AD-05.2; blocks the Design Freeze | A value pair in mixed languages |
| R-17 | Two plans exist: this one and the roadmap of 2026-12-22 | Medium | Medium | task-backlog.md is the plan; the roadmap is a record, and every task names its step | Work that cites only the roadmap |
| R-18 | Four previews drift apart, and the wrong one is approved or built | Medium | High | PV-18 makes one final revision; G1 names it | An approval without a revision |
| R-19 | Six themes multiply test time and small differences | High | Medium | Themes change values only; pictures are compared by a script | Long runs, skipped themes |
| R-20 | Color values of Haly Teal come from pictures of a commercial product | Medium | Medium | Only values are used, no code, icon or picture; own component design; pictures stay private. A legal check before release is the owner's choice | A picture or name of that product in the repository |
| R-21 | Proposed product fields are mistaken for real ones | Medium | High | They carry a mark in the pilot; the owner confirms each before AD-04.3 | A migration with an unconfirmed field |
| R-22 | Product page with images loads later than the page of today | Medium | Medium | Measured in the pilot; budget in the build; open tab first | Form ready above the baseline |
| R-23 | Logo red and shape differ between previews and official files (solved in revision P4) | Low | Low | PV-18 uses the files in `logo/` | #E31F01 in a build |

## Licenses

| Part | License | Use | State |
| --- | --- | --- | --- |
| Serenity, Serene, SleekGrid, DomWise | MIT | Base of the admin | Read in source |
| StartSharp | Commercial | Seen in the public demo and documentation only | No code or image used |
| React | MIT | React components | Verified |
| PostgreSQL | PostgreSQL License | Database | Verified |
| Poppins, IBM Plex Sans Arabic | SIL Open Font License 1.1 | Fonts of every preview | Used; license texts are in `preview/assets/fonts/` |
| Lozema logo files in `logo/` | Supplied by the owner on 2026-12-23 | Logo and motion | The owner should confirm whether the logo is covered by the MIT license or kept as a protected mark |
| Preview code and icons | Original, MIT with the project | Preview | Written for Lozema |
| axe-core | MPL-2.0 | Test tool only, not shipped | Used outside the repository |
| Playwright | Apache-2.0 | Test tool only, not shipped | Used outside the repository |

Sources and versions are in source-register.md and technical-baseline.md.

## Missing evidence

- C# build and run of Serene on PostgreSQL: needs .NET installed. Planned as AD-01.1.
- Screen reader tests: need people and devices. Planned as QA-02.1.
- Demo pages that could not be opened are listed with reasons in capture-coverage.md.
