# Handoff

2026-12-23. For whoever continues this work.

## Where things stand

**Implementation started on 2026-12-23.** The owner approved the design direction, both product layouts and the start of the build; the exact words are in approval-checklist.md. The Design Freeze, merging into `main` and every release still need the owner's own words. The live state of the build is in [docs/IMPLEMENTATION-STATUS.md](../../../docs/IMPLEMENTATION-STATUS.md). The approved design is `study/v1/haly-theme/`, revision P4.

## Counts

- 61 planned tasks: 44 before G1 and 17 after it. The later ones are split into 54 detailed tasks.
- 172 components: 126 core, 40 advanced, 6 deferred.
- 74 audit findings: 44 Verified, 5 Partially resolved, 5 Pending production verification, 1 Deferred, 19 Accepted difference.
- Six themes. 2,136 values of the three blue themes and high contrast are locked.

## The previews

| Folder | What it is | Change it? |
| --- | --- | --- |
| `preview/` | P3, three blue themes | No, it is the unchanged starting point |
| `white-proposal/` | Audit result, Haly White, checks, rules, baselines | No, dated record of 2026-12-22 |
| `pilot-product-page/` | Product page in two layouts, on the Haly White app | No |
| `haly-theme/` | Approved revision P4: the pilot plus Haly themes, official logo and shell. `sh build.sh` builds it | Only for a new revision the owner asks for |

Each one builds on the one before it.

## Read in this order

1. approval-checklist.md: what the owner decides.
2. task-backlog.md: all tasks, their order and the open findings. It replaces the roadmap in `white-proposal/docs/03-implementation-roadmap.md` where they differ.
3. themes.md, then `white-proposal/docs/05-design-system-rules.md`.
4. progress-log.md: what happened and what changed.
5. architecture-proposal.md, arabic-rtl-standard.md, security-plan.md and quality-plan.md: the rules for building.
6. component-specs/README.md, with its changes after P3, and design-tokens.md: what to build.

## Next step

Read [docs/IMPLEMENTATION-STATUS.md](../../../docs/IMPLEMENTATION-STATUS.md). It names the active branches, the finished tasks and what each workstream does next.

## Rules that stay

- `main` is stable, `develop` is for integration and staging, work happens on `feature/*`, `fix/*` and `docs/*` with pull requests. This replaces the earlier rule to work directly on `main`.
- Cloud first: every tested batch is pushed. Nothing may exist only on one computer or in a temporary environment. No force-push and no rewritten history.
- No merge of implementation into `main`, release, production deployment, DNS change or paid service without the owner's own words.
- Never add reference pictures. This repository is public; `study/v1/Haly/` is ignored by git for that reason.
- Theme ids and locked values do not change. Components never name a theme.
- The logo keeps its red box in every design.
- A merge or a passing test is not an approval, and one approval never answers another.
- The package is called Lozema.Bridge, although STRUCTURE.md still says Lozema.Serenity.
- Owner-written prompts and the files in `logo/` are not edited.
- Arabic first in every deliverable.

## Known problems

- Opening a component page directly by its address writes the script error `LZ.ownRadios is not a function`. Fixed in PV-18.
- Two sample texts in the preview library name Serenity. Replaced in PV-18; checked again in QA-05.
- Only Chromium was tested. Safari, Firefox, Windows, real phones and screen readers are planned in QA-02.1.
