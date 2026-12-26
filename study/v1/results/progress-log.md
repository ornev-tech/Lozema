# Progress log

| Date | Task | Status | Entry |
| --- | --- | --- | --- |
| 2026-12-22 | ST-01 | Review | Local repository confirmed as the root. HEAD b33541d, equal to origin/main. All 13 instruction files read. |
| 2026-12-22 | ST-02, ST-05 | Review | Sources, licenses and versions recorded. |
| 2026-12-22 | ST-03, ST-08 | In Progress | 90 menu pages recorded and captured at three sizes. Nested screens outstanding. |
| 2026-12-22 | ST-04 | In Progress | All 50 feature pages mapped. Hands-on checks outstanding. |
| 2026-12-22 | ST-06, ST-11 | In Progress | 12 pages captured and examined in Arabic. |
| 2026-12-22 | ST-12 | In Progress | Shell and Orders grid measured. |
| 2026-12-22 | ST-09, ST-10, ST-12 | In Progress | 28 state captures indexed; shell, grid, form, dialog and dark scheme measured. |
| 2026-12-22 | ST-07 | Review | Carbon, Fiori and Fluent component names compared. |
| 2026-12-22 | ST-09, ST-11 | In Progress | Validation, hover, order form and wizard captured, partly in Arabic. |
| 2026-12-22 | ST-13, ST-14 | In Progress | Draft inventory of 169 components; all features and pages mapped or excluded. |
| 2026-12-22 | ST-03, ST-08 to ST-12 | Review | 20 record screens, 60 nested sample pages, the missing states, message dialogs, edge widths, full pages and dark pages captured. Remaining exceptions are listed with reasons in capture-coverage.md. |
| 2026-12-22 | ST-03 | Correction | Earlier overflow figures were taken after shrinking a wide window and were too high. All pages were loaded again at phone and tablet width; route-inventory.md has the corrected figures. |
| 2026-12-22 | ST-13, ST-14 | Review | Icon picker, gauge chart and funnel chart added. The inventory now has 172 components. |
| 2026-12-22 | ST-15 | Review | Design tokens proposed for light, dark and high contrast; all 96 contrast checks pass. |
| 2026-12-22 | ST-16, ST-17 | Review | 126 core components specified and 46 others scoped, in component-specs/. Library catalog written. |
| 2026-12-22 | ST-18 | Review | Free Serenity client built and tried in both directions. All 172 components mapped. The masked field changed from Reuse to Build, because the free one needs jQuery. |
| 2026-12-22 | ST-04, ST-06 | Review | Open checks closed by the ST-18 tests. |
| 2026-12-22 | ST-19 to ST-22 | Review | Arabic standard, workflows, architecture proposal and security plan written. Option A (shared design layer with a small bridge) is recommended for React and Serenity; the owner decides at G1. |
| 2026-12-22 | PV-01 to PV-05 | Review | Standalone HTML preview built and tested in Arabic and English. See preview-test-report.md. |
| 2026-12-22 | ST-19, ST-20 | Changed | Changing language now keeps typed values instead of asking first. The preview showed that nothing is lost, so the question was not needed. |
| 2026-12-22 | RV-01, RV-02 | Review | Coverage, risks, quality plan and 42 detailed build tasks written. |
| 2026-12-22 | RV-03 | In Progress | Approval checklist and handoff ready. Waiting for the owner. |
| 2026-12-22 | - | Pushed | The owner asked for a commit and push. Results and preview were merged into `main`, and later work goes directly on `main`. This is not an approval of G1. |
| 2026-12-22 | PV-05, RV-03 | Changes requested | The owner did not accept the colors of P1 and asked for a new color audit, an inventory, a revised preview and a comparison. |
| 2026-12-22 | ST-21 | Decided | The owner selected option A, the shared design system with a bridge. This is not approval of production work. |
| 2026-12-22 | PV-06 | Review | The owner chose the theme Azure. 298 color entries measured in light and dark, Arabic and English. Preview P2 built from them and tested. |
| 2026-12-22 | PV-07 | Review | Before and after comparison written. |
| 2026-12-22 | QA-05 | Added | The owner's branding and naming policy was added to the plan, with an automated check before release. |
| 2026-12-22 | RV-03 | In Progress | P2 submitted. Not pushed to GitHub. Waiting for written approval of the revised design and the plan. |
| 2026-12-22 | RV-03 | Approved, then on hold | 12:22 UTC: the owner approved P2 and the plan, with a font change and the package name Lozema.Bridge. 12:26 UTC: the owner put production on hold and asked for three themes first. No product code was written. |
| 2026-12-22 | PV-08 | Review | Poppins and IBM Plex Sans Arabic replace the system fonts in the preview. |
| 2026-12-22 | PV-09 | Review | Three themes on one token file, selector in Settings, Appearance, comparison page, separate tests for each theme. |
| 2026-12-22 | PV-09 | Correction | The first list of 50 color pairs was too short. A longer list and a test of every component state found more weak places; all are corrected in Accessible and Dark and listed for Classic. |
| 2026-12-22 | RV-03 | In Progress | P3 submitted. Not pushed to GitHub. Waiting for written approval of the design and of the start of production. |
| 2026-12-22 | PV-10 | Review | Audit against the reference: 74 findings, 0 critical, 10 high. P3 was not changed and the P3 approval request was withdrawn, because the owner asked for the audit first. |
| 2026-12-22 | PV-11 | Review | Haly White (`lozema-white`) proposal with owner decisions D1 to D9. The first package was incomplete and called some findings resolved too early; both were corrected. 42 of 42 runs pass. |
| 2026-12-22 | PV-17 | Review | 796 baseline pictures and 22 speed measures of the three blue themes and White. |
| 2026-12-22 | PV-12 | Review | Product page pilot, Classic and Tabbed on one form. All executed tests pass; eight owner decisions open. |
| 2026-12-22 | PV-13 | Review | Haly Teal. The owner chose the header color #47423E. |
| 2026-12-22 | PV-14 | Review | Haly Red with the colors of the owner's own app; 13 colors without a match keep the Haly Teal value. |
| 2026-12-22 | PV-15, PV-16 | Review | Red logo in every theme, back arrow, header always visible, narrower side menu with two arrows, Haly names for all themes. |
| 2026-12-23 | - | Pushed and merged | At the owner's request P3, the White documents, the pilot and the Haly themes are on `main` (`fc778ee`). Reference pictures, the 796 baseline pictures and private packages stay outside. **Not an approval of design or production.** |
| 2026-12-23 | PV-15 | New input | The owner added the official logo files in `logo/` (`a13cef1`). Their red is #E52405; the previews use #E31F01. |
| 2026-12-23 | PV-18 | Proposed | Final preview with the official logo and a baseline of all six themes. Waits for decision O-1. |
| 2026-12-23 | RV-04 | Review | Plan version 2: 61 tasks and 54 detailed build tasks. Findings, themes, logo, shell and both product layouts are in the build tasks; checks and baselines come first; missing dependencies added. |
| 2026-12-23 | RV-03 | In Progress | Waiting for the owner. The decisions are O-1 to O-7 in approval-checklist.md. |

## Next

Stop at G1. The owner decides on the Haly design (O-1). Then PV-18 follows, and after it the decision on the start of production (O-5).

## Decisions by the owner

- 2026-12-22: public MIT release, no deadline; no new branding before the prototype review; continue without Wayfind; keep the ten stages; research and HTML prototype authorized.
- 2026-12-22: work in the local repository; no push to GitHub unless asked. Work directly on `main`.
- 2026-12-22: option A for React and Serenity; the free edition's grids, forms and editors stay.
- 2026-12-22: P1 colors not accepted; measured values of the theme Azure, and no own brand colors yet.
- 2026-12-22: three themes, Lozema Azure Classic, Accessible (default) and Dark; production only after a new explicit approval.
- 2026-12-22: font change, and Lozema.Bridge instead of Lozema.Serenity.
- 2026-12-22: independent branding and naming policy; automated audit before release.
- 2026-12-22, 15:07 UTC: decisions D1 to D9 on Haly White, listed in approval-checklist.md.
- 2026-12-22, 17:27 UTC: shared design enforced by automatic checks, locked blue values, baselines before production changes, truthful finding statuses, separate approvals.
- 2026-12-22, 21:17 to 22:19 UTC: header #47423E in Haly Teal, red logo fixed in every design, shell changes, Haly names.
- 2026-12-23: push and merge into `main`; full update of this plan.
- 2026-12-23, 05:11 UTC: implementation authorized; Haly design, Haly White, Haly Teal as default, both product layouts with Tabbed as default; cloud-first work with `develop`, `feature/*`, `fix/*`, `docs/*` and pull requests; logo red #E52405. Words in approval-checklist.md.

## Blockers

None for the build. F-002 blocks the Design Freeze. Online staging needs a hosting decision; see docs/IMPLEMENTATION-STATUS.md.

## Inconsistencies in the instructions

- START.md asks for the Wayfind skill first; the owner decided to continue without it. The owner decision is followed.
- Project instructions ask to keep GitHub synchronized; the newer message says to push only when asked. The newer message is followed.
- The logo red differs between the first picture (#E31F01) and the official files (#E52405). The files are followed.
- White was planned as the future default before Haly Teal and Haly Red existed. Settled on 2026-12-23: Haly Teal is the default.
- Prompt 06 asks for key components in the gallery; the project instructions ask for the complete catalog and a playground. The broader version is followed.
