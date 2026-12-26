# Approval checklist

**State since 2026-12-23, 05:11 UTC: the design direction, both product layouts and the start of implementation are approved. The Design Freeze (O-6) and every release (O-7) are not.** Only the owner can fill in the last section. Silence, finished research, passing tests, a push or a merge are not approval.

## What to look at

| Item | Where |
| --- | --- |
| **Newest preview:** six Haly themes, red logo, new header and side menu, product page in two layouts | [Private preview](https://claude.ai/artifact/5dzRfWreT92QWjMTqxvhsX); source in `study/v1/haly-theme/`, merged in `fc778ee` |
| Haly White, full app and component library | [Private proposal](https://claude.ai/artifact/7cZYHhuV8MDcurJDsqTker); documents in `study/v1/white-proposal/docs/` |
| Product page pilot and its eight questions | [Private pilot](https://claude.ai/artifact/VuDXPShVSQFSXHdre36hCF); `study/v1/pilot-product-page/docs/REPORT.md` |
| Audit findings | `study/v1/white-proposal/docs/01-findings-matrix.md` |
| Preview P3, fingerprint `00d2fd04b7c4`, kept as the unchanged starting point | `study/v1/preview/index.html`, or the [private link](https://claude.ai/artifact/42SCkdDJMXWWVFg1sJjfXh) |
| Themes and color changes | themes.md |
| Implementation plan, version 2 | task-backlog.md, section "Detailed build tasks" |
| Architecture, quality targets, risks | architecture-proposal.md, quality-plan.md, risk-register.md |

## The seven decisions

O-1 to O-5 are answered; see the last section. O-6 and O-7 are open. The table keeps the wording that was put to the owner. Each needs its own answer. A yes to one says nothing about the others.

| ID | Decision | A yes allows | It does not allow | Recommendation |
| --- | --- | --- | --- | --- |
| O-1 | **Haly design:** Haly Teal, Haly Red, logo use, header and side menu | The final preview with its baseline (PV-18), and these parts in the build once O-5 is also a yes | Start of production, a new default theme or the Design Freeze | Look at the newest preview first; everything else builds on it |
| O-2 | **Look of Haly White** | Haly White as a choice in the product | White as default | Can be decided with O-1 or later; only IM-01.7 waits |
| O-3 | **Default theme** of the product, one of the six | One setting changes; people who chose a theme keep it | Removing or changing any theme | Later, after use in the product. Until then Haly Blue stays. White was planned as a future default before the other Haly themes existed |
| O-4 | **Product page:** Classic, Tabbed or both; which one is the default; which proposed fields are real | IM-03.6 and AD-04.3 | The same layout in other modules | Keep both and Classic as default until five to eight people have tried them |
| O-5 | **Start of production,** gate G1. The answer names the preview revision and this plan | The tasks of stages 8 to 10 in their order | Freeze, release or deployment | After O-1 and PV-18, so that the approved revision is the final one. It can also be given together with O-1 |
| O-6 | **Design Freeze** | From then on a visible change needs a new decision | Release or a new default theme | Not yet. F-002 must first be proven in production |
| O-7 | **Release, publishing, deployment** | Each only where named | - | At the end of stage 10 |

## Smaller open points

These do not stop the design decision.

| Point | Proposal | Needed before |
| --- | --- | --- |
| Red of the logo | Decided on 2026-12-23: #E52405, as in the files in `logo/`. The older #E31F01 was measured from a picture. | Done in PV-18 |
| Default digits and calendar in Arabic | 123 and Gregorian, with ١٢٣ and Hijri as each user's choice | AD-03.1; can change later |
| Partly met audit targets F-020, F-036, F-038 | Improve in the build, or accept the measured result | O-6 |
| Invitations and activity for each person (F-071) | Build after the audit log, AD-05.4 | O-6 |
| Arabic theme names | Haly names are set; the Arabic wording is a proposal | PV-18 |
| How long audit records are kept | Decided on 2026-12-23: five years by default, set for each company; see "Decided". | AD-05.2 |
| What an order does to the stock | Decided on 2026-12-23: reservations; see "Decided". | AD-04.2 |
| First scope | Core components and the admin first; advanced later | O-5 |

## Decided

| Decision | By the owner |
| --- | --- |
| Option A, shared design system with a bridge | 2026-12-22, 11:30 UTC |
| Reference theme Azure for measured colors; P1 colors not accepted | 2026-12-22 |
| P2 and the plan approved 12:22 UTC, **put on hold** 12:26 UTC | 2026-12-22 |
| Package name Lozema.Bridge instead of Lozema.Serenity | 2026-12-22, 12:22 UTC |
| Fonts Poppins and IBM Plex Sans Arabic in White | 2026-12-22, 15:07 UTC (D3) |
| Control edges #8A8A8A and main button #171717 in White (D1, D2); Azure themes stay and White does not become the default yet (D4) | 2026-12-22, 15:07 UTC |
| Time in Arabic charts runs right to left, with dates and direction shown (D5) | 2026-12-22, 15:07 UTC |
| Long tables scroll inside on desktop, the page scrolls on small screens (D6); rail only from 992 to 1199px, search 364px (D7) | 2026-12-22, 15:07 UTC |
| Soft blue glow in White, mirrored in Arabic (D8); audit chart closed at first, choice kept (D9) | 2026-12-22, 15:07 UTC |
| Shared design enforced by checks; component library is the reference; 2,136 blue values locked; baselines before production changes | 2026-12-22, 17:27 UTC |
| Header and rail of Haly Teal #47423E | 2026-12-22, 21:17 UTC |
| Red logo with its red box in every design; only the L on phones and tablets | 2026-12-22, 21:32 UTC |
| Full-height moving logo, back arrow, header always visible, narrower side menu with two arrows, Haly names | 2026-12-22, 21:53 to 22:19 UTC. The finished result waits in O-1 |
| Push and merge of all this work into `main` | 2026-12-23, 04:44 and 04:47 UTC. **Not an approval of design or production** |
| Stock: draft orders change nothing; confirmed orders reserve; processing keeps the reservation; shipping deducts the stock and releases the reservation; delivery deducts nothing; cancelling releases what is not shipped; returns come back only after receipt, inspection and approval. On hand, reserved and available are kept apart, available = on hand - reserved, never below zero by default. Partial shipments, cancellations and returns, several warehouses, a complete ledger of movements, no double deduction | 2026-12-23, 13:02 UTC |
| Audit log: five years by default, set for each company; the last 12 months are quick to search; older records are archived and stay readable for those with the right; entries are only added; holds; changes of these settings are recorded; **no automatic deletion yet** | 2026-12-23, 13:02 UTC |
| The owner's visual review comes once, after the implementation; open choices are collected in `docs/PENDING-OWNER-VISUAL-REVIEW.md` | 2026-12-23, 13:03 UTC |

## Owner's words on approval so far

| Time, 2026-12-22 | Words | Effect |
| --- | --- | --- |
| 12:22 UTC | "غير الخط و كمل / غير اسم الحزمة زي المقترح منك و دلوقتي تمت الموافقة ممكن تبدا ف الخطة" | P2 and the plan approved. **Superseded four minutes later.** |
| 12:26 UTC | "This decision is not approval to begin production implementation. Wait for my explicit approval." | Production on hold. No product code was written between the two messages. |
| 20:32 UTC | "كمل تمام" | Direction of Haly Teal accepted from the first picture. Not an approval of the finished theme. |

## Approval by the owner

| Decision | Owner's words | Revision named | Date and place |
| --- | --- | --- | --- |
| O-1 Haly design | "Haly design direction: APPROVED." "Haly Red: Preserve as an additional theme." "Use the official Lozema logo assets." "Minor visual adjustments will be provided after I review the working implementation." | Plan at `5ba23ab` | 2026-12-23, 05:11 UTC, project thread |
| O-2 Look of Haly White | "Haly White: APPROVED for implementation." | Same | 2026-12-23, 05:11 UTC, project thread |
| O-3 Default theme | "Haly Teal: APPROVED as the intended default theme." "Haly Teal as the default theme in development." | Same | 2026-12-23, 05:11 UTC, project thread |
| O-4 Product page | "I approve both Product Page layouts." "Tabbed View becomes the default layout for applicable record and detail pages. Classic View must remain available." "Keep proposed fields documented separately until their business requirements and database mappings are confirmed." | Same. **The proposed fields are still open.** | 2026-12-23, 05:11 UTC, project thread |
| O-5 Start of production, G1 | "I explicitly authorize actual implementation to begin. Follow the updated study/v1 roadmap and its ten stages." | Commit `5ba23ab` | 2026-12-23, 05:11 UTC, project thread |
| O-6 Design Freeze | Not given. "F-002 remains a Design Freeze blocker until verified against the actual application implementation and representative persisted audit records." | | |
| O-7 Release | Not given. "Do not merge implementation into main without my explicit approval." | | |
| Haly Red, official red | Chose "Logo and notification count" on the question "Choose where Haly Red uses the official red #E52405". Delete buttons and errors keep their darker red. | Pictures of the three options | 2026-12-23, 07:31:34 UTC, project thread |
| Contrast of Haly White and Haly Blue Classic | Chose "Correct both themes" on the question "Approve the contrast corrections for these two themes?". It changes locked values in Haly Blue Classic only. | `docs/development/contrast-proposal.md` at `48b7df6` | 2026-12-23, 07:31:44 UTC, project thread |
| Code text in Haly Blue Classic | Chose "Use Haly Blue's pink" on the question "Also darken the code text in Haly Blue Classic?". `#d63384` becomes `#c62077`, a locked value. | `docs/development/contrast-proposal.md` | 2026-12-23, 08:16:57 UTC, project thread |

### Still needs the owner's own words

Final Design Freeze, merging implementation into `main`, production deployment, public release, paid infrastructure, DNS changes, destructive database operations, major architecture changes.
