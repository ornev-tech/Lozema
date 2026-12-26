# The 74 findings of the interface audit

State on 2026-12-23, measured on the real application and not on the preview. The findings and their acceptance rules are in [01-findings-matrix.md](../study/v1/white-proposal/docs/01-findings-matrix.md). A test named here runs on every pull request. Files without a folder are in `tests/browser/` or `tests/dotnet/Lozema.Admin.Tests/`.

| State | Findings |
| --- | --- |
| Proven | 57 |
| Kept on purpose | 15 |
| Waits for the owner | 1 |
| In progress | 1 |

"Proven" is the result of an automatic test in Chromium. It is not the approval of the owner, and not a look on real devices (QA-02.1).

| Finding | Where | State | Proof, or what is missing |
| --- | --- | --- | --- |
| F-001 | Dashboard: KPI card | Proven | `tests/app/findings.test.ts`, nine widths; `charts.test.ts` |
| F-002 | Audit log: Old and new value pair | Waits for the owner | `tests/app/audit.test.ts`: stored entries against the page. Entry 1 of [PENDING-OWNER-VISUAL-REVIEW.md](PENDING-OWNER-VISUAL-REVIEW.md) |
| F-003 | Audit log: Filters | Proven | `tests/app/findings.test.ts` |
| F-004 | Orders, audit log, users: Table header | Proven | `tests/app/findings.test.ts`, four lists. Pinned columns: `grid.test.ts` |
| F-005 | All pages: Global search | Proven | `tests/app/findings.test.ts` |
| F-006 | All pages: Global search | Proven | `tests/app/findings.test.ts` |
| F-007 | Any page: Dialog | Proven | `tests/app/findings.test.ts`; `dialogs.test.ts` |
| F-008 | All pages: Navigation | Proven | `tests/app/findings.test.ts`; `shell.test.ts` |
| F-009 | All pages: Active navigation item | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-010 | All pages: Search box | Proven | `tests/app/findings.test.ts` |
| F-011 | All pages: Search box | Proven | `tests/app/findings.test.ts`, 364px from 1024px |
| F-012 | All pages: Search box | Proven | `tests/app/findings.test.ts` |
| F-013 | All pages: Search shortcut hint | Proven, a real Mac is missing | `tests/app/findings.test.ts`, with an imitated Mac |
| F-014 | All pages: Search dialog | Proven | `tests/app/findings.test.ts` |
| F-015 | All pages: Search dialog | Proven | `tests/app/findings.test.ts` |
| F-016 | All pages: Search results | Proven | `tests/app/findings.test.ts` |
| F-017 | All pages: Search results | Proven | `src/Lozema.Core/text/text.test.ts`: a word is found at its start or after the article, not inside |
| F-018 | All pages: Search records | Proven | `tests/app/findings.test.ts`; `SalesTests.The_search_of_the_header_finds_only_what_the_person_may_open` |
| F-019 | Audit log: Page name | Proven | `tests/app/findings.test.ts`. The words are in `Host/MainMenu.cs` |
| F-020 | Audit log: Activity summary | Proven | `tests/app/findings.test.ts`: 12 entries below the line of the day. The chart is closed at first and stays as the reader left it |
| F-021 | Audit log: Rows | Proven | `AuditTests.A_day_is_the_day_of_the_reader_and_filters_work_together` |
| F-022 | Dashboard: KPI card | Proven | `tests/app/findings.test.ts` |
| F-023 | All pages: Primary text | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-024 | All pages: Page canvas | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-025 | All pages: Header and rail | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-026 | All pages: Page glow | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-027 | All pages: Header icons | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-028 | All pages: Navigation icons | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-029 | All pages: Navigation label | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-030 | All pages: Navigation section title | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-031 | All pages: Logo text | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-032 | All pages: Page title | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-033 | All pages: Page padding, bottom | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-034 | All pages: Content width | Proven | `tests/app/findings.test.ts` |
| F-035 | All pages: Navigation breakpoint | Proven | `tests/app/findings.test.ts` |
| F-036 | Orders: Filters | Proven | `tests/app/findings.test.ts`: the first order starts at or above 330px in both languages |
| F-037 | Orders, audit log: Table | Kept on purpose | The first column can be pinned: `grid.test.ts` |
| F-038 | All lists: Visible rows | Proven | `tests/app/findings.test.ts`: 21 orders at 1920 x 1080 with the compact table |
| F-039 | Users: Row height | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-040 | Forms: Input border | Proven | `fields.test.ts`: at least 3:1 in every theme |
| F-041 | All pages: Radius | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-042 | Dialogs: Radius | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-043 | Dialogs: Shadow | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-044 | Dropdowns: Shadow | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-045 | Menus: Hover and selected | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-046 | Menus: Keyboard | Kept on purpose | `actions.test.ts` |
| F-047 | Dialogs: Focus after closing | Kept on purpose | `dialogs.test.ts` |
| F-048 | Dropdowns: Highlighted option | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-049 | Forms: Disabled checkbox and radio | Proven | `check.css` gives them a border, a ground and a mark of their own; the pictures of the fields are compared on every change |
| F-050 | Forms: Disabled opacity | Proven | `fields.test.ts`: one look for a disabled field |
| F-051 | Forms: Switch | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-052 | Forms: Checkbox | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-053 | Notifications: Count badge | Proven | `feedback.test.ts` |
| F-054 | Notifications: Panel | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-055 | Dashboard: Time axis | Proven | `charts.test.ts` |
| F-056 | Dashboard: Chart colors | Proven | `tests/browser/tokens.test.ts`: the value equals the approved design |
| F-057 | Tables: Numbers | Proven | `tests/app/findings.test.ts` |
| F-058 | All pages: Text width | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-059 | All pages: Arabic typeface | Proven | `base.test.ts`: every letter comes from the two fonts |
| F-060 | All pages: Arabic translation | Proven | `LanguageTests.Every_Arabic_text_has_an_English_one`; the page of texts names what is missing |
| F-061 | All pages: Arabic numbers and dates | Proven | `LanguageTests.Dates_are_Gregorian_and_numbers_use_the_digits_0_to_9` |
| F-062 | Tables: Row hover | Proven | `tests/app/findings.test.ts` |
| F-063 | Tables: Selected row | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-064 | Tables: Pager buttons | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-065 | Tables: Page size | Proven | `tests/app/findings.test.ts`. One choice for all lists, on the device |
| F-066 | Products: Phone | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-067 | Component page: Heading | Proven | `tests/app/findings.test.ts` |
| F-068 | Compare themes: Contrast | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-069 | All pages: Motion | Proven | `tests/app/findings.test.ts`; `base.test.ts` |
| F-070 | All pages: Mobile navigation | Kept on purpose | Reviewed in the audit, nothing to correct |
| F-071 | Users: Tools | In progress | See the three parts below |
| F-071a | Users: Search and filters | Proven | `tests/app/findings.test.ts`, 500 people |
| F-071b | Users: Invitations | In progress | Inviting, accepting and the copied link: `tests/app/people.test.ts`. Sending needs a mail server of the owner |
| F-071c | Users: Activity per person | Proven | `tests/app/people.test.ts`: from the list to the person's sign-ins, and ending the sessions. What the reader may see: `ActivityTests.cs` |
| F-072 | Settings: Scope | Proven | `tests/app/settings.test.ts`: session, second step, mail and notices name their default. The appearance page did before |
| F-073 | Forms: Shortcut hint | Proven | `tests/app/findings.test.ts` |
| F-074 | All pages: Login, 2FA, external login | Proven, outside sign-in is later | `AccountTests`, `SecondFactorTests`. Sign-in with another service is a later topic of the security plan |
