# Component expansion

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

What Lozema still needs so that the author of a module does not have to build components of their own. Ordered by the owner on 2026-12-26. The measure is what a component can do, not how another product looks and not the number of components.

**This is a plan apart from the core.** The [roadmap of the core](../../ROADMAP.md) comes first. Nothing here delays it, and no task of the core is repeated here.

| Document | Question that it answers |
| --- | --- |
| [Gap analysis](SAP-FIORI-GAP-ANALYSIS.md) | What did the check of the 198 elements find? |
| [Master inventory](COMPONENT-MASTER-INVENTORY.md) | Where does each of the 198 stand? |
| [Priorities](COMPONENT-PRIORITIES.md) | What comes first, and why? |
| [Version roadmap](VERSION-ROADMAP.md) | Which release brings what? |
| [Technical dependencies](TECHNICAL-DEPENDENCIES.md) | What waits for what, and which limits hold? |
| [Acceptance criteria](ACCEPTANCE-CRITERIA.md) | When is a component finished? |
| [Implementation tasks](IMPLEMENTATION-TASKS.md) | What exactly is to be built? |
| [Progress](PROGRESS-TRACKER.md) | What is done, with which evidence? |
| [Deferred](DEFERRED-COMPONENTS.md) | What is left out, and when would it come in? |

## State

| Release | Tasks | Merged |
| --- | --- | --- |
| 1.1 Enterprise component expansion | 27 | 2 |
| 1.2 Advanced analytics | 4 | 0 |
| 1.3 Planning and resources | 7 | 0 |
| 1.4 Smart components | 6 | 0 |
| 1.5 Components for AI | 6 | 0 |

## How to change it

The documents are made from `data/elements.mjs` and `data/tasks.mjs`. Change those and run `pnpm roadmap:docs`. `pnpm check:roadmap` fails when a document differs, a gap has no task, a task waits for something later or in a circle, or something is called finished without evidence.

## بالعربية

خطة توسعة المكونات منفصلة عن خطة النواة، والنواة أولًا. راجعنا 198 عنصرًا: 70 مكتمل ومتحقق منه، و48 ينقصه جزء، و10 غير موجود، والباقي مكرر أو يتركب من مكونات موجودة أو خارج النواة. الأعمال كلها في [صفحة المهام](IMPLEMENTATION-TASKS.md).
