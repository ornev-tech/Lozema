# Roadmap

**Lozema is one project.** One repository, one edition, everything under MIT. There is no basic and no paid edition. Decided by the owner on 2026-12-25; it replaces the split into two repositories of 2026-12-23.

The plan and its state are on GitHub: [milestones](https://github.com/Lozema/Lozema/milestones?state=open) and [issues](https://github.com/Lozema/Lozema/issues?q=is%3Aissue). This page says how they belong together. The details of each task stay in its backlog: [the 54 build tasks](IMPLEMENTATION-MATRIX.md), [the design system](design-system/backlog.md), [the task management](tasks/backlog.md).

## The core

Judged by one person: somebody who takes Lozema and builds modules of their own on it. What this person needs is the core. What only a live installation needs comes after it.

| Milestone | State on 2026-12-25 | Needs |
| --- | --- | --- |
| [1. Foundation](https://github.com/Lozema/Lozema/milestone/1?closed=1) | Done | - |
| [2. Components and design system](https://github.com/Lozema/Lozema/milestone/2?closed=1) | Done | 1 |
| [3. Admin application](https://github.com/Lozema/Lozema/milestone/3?closed=1) | Done | 1, 2 |
| [4. Module system](https://github.com/Lozema/Lozema/milestone/4?closed=1) | Done in code and tests | 3 |
| [5. Approved look](https://github.com/Lozema/Lozema/milestone/5) | In work. Target 2026-12-26 | 2, 3 |
| [6. Core ready for module authors](https://github.com/Lozema/Lozema/milestone/6) | Target 2026-12-28. **The point at which Lozema can be handed over** | 4, 5 |
| [7. Owner review and Design Freeze](https://github.com/Lozema/Lozema/milestone/7) | Waits for the owner and for people with real devices, so it has no date | 5 |
| [8. Release 0.1.0](https://github.com/Lozema/Lozema/milestone/8) | Only with the explicit words of the owner | 6, 7 |

A target is an aim and not a promise. A milestone without a date depends on people.

Before milestone 8 a module author works from the branch `develop`, because `main` still holds only the plan.

## After the core

| Milestone | Why it is not part of the core |
| --- | --- |
| [9. Task management](https://github.com/Lozema/Lozema/milestone/9) | A free part of Lozema, paused by the owner until the core is finished. No module needs it |
| [10. Production and more](https://github.com/Lozema/Lozema/milestone/10) | Mail server, virus scanner, copies, an independent test and further abilities of modules. A live installation needs them, writing a module does not |

## The expansion of the components

Apart from the core and after it: [component expansion](roadmaps/component-expansion/README.md), releases 1.1 to 1.5. Ordered by the owner on 2026-12-26.

## What "closed" means

An issue is closed when its work is built, tested and merged into `develop`. It does not mean released, and it does not mean that somebody looked at it on staging. Work on staging has issues of its own.

GitHub closes an issue by itself only when a pull request reaches `main`. Whoever merges into `develop` therefore closes the issue by hand and names the pull request there.

## The other repository

`Lozema/Lozema-Enterprise` stays as it is, and nobody works on it. Nothing here needs it, not to build, to test or to run. What was private there does not come into this repository without the owner's own words; `tests/boundary/boundary.mjs` watches over that.

Work goes on through GitHub only and depends on nobody's own computer.
