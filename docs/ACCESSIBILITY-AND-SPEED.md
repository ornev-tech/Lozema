# Accessibility and speed of the application

Measured on 23 December 2026 on the branch `feature/verify-orders`, which contains `feature/together-5`. Everything here was measured in Chromium on one cloud machine, with invented data. The limits are those of the [quality plan](../study/v1/results/quality-plan.md).

**Result.** No open fault on the 40 pages checked, in Arabic and English. Seven faults were found and repaired. All 35 pages measured for speed are inside every limit. Tests repeat this on every change. What only people with real devices can check is [at the end](#only-people-can-check).

## What was checked

| What | How much | Result |
| --- | --- | --- |
| Automatic rules for WCAG 2.2 A and AA (axe) | 40 pages, two languages, at 1280, 640 and 320 pixels | No finding |
| Contrast of text | 31 of these pages in the six themes and in high contrast; the nine later ones, of orders, refunds, customer messages and usage, in the check of the pictures | No finding |
| Keyboard only | 3,352 stops of the Tab key: each is in sight, not covered, has a visible ring, and the focus goes on | Two faults, repaired |
| Dialogs, panels, menus, filters | 71 openers on 15 pages, in each language: Enter opens, the focus goes in, Escape closes, the focus returns to the button | One more button, "Arrange" on the dashboard, lost the focus; repaired |
| An order with the keyboard alone | From its confirmation over payment, cancelling, shipping, a return, inspection and approval to a refund that was paid back: 13 dialogs in each language, each closed with Escape, opened again and sent | Three faults, repaired |
| 200 percent zoom | A window of 1280 pixels at 200 percent, which is 640 by 400 | No sideways scrolling, nothing cut off |
| 320 pixels | 320 by 640 | One fault, repaired |
| Reduced motion | Nothing moves after the page has opened and the Tab key went through it | No finding |

The pages are all in `tests/app-pictures/pages.ts`, and three more that only a link leads to: choices of notices, repeating the password, and an invitation.

## What was wrong

| Fault | Where | Repair |
| --- | --- | --- |
| The ring around a focused name was cut off above and below, only two strokes at its sides were left | Lists with a name to open in each row, the number of an order, the button "Actions" of a person, and the arrow of a group in the audit log | The ring stands inside the cell |
| The ring around a focused list was cut off by the frame of the list | The same lists, when the Tab key reaches the rows | The ring stands inside the frame |
| "Arrange" vanishes when it is pressed, and the focus was lost with it | Dashboard | The focus goes to the first tool of the editor, and back to "Arrange" at the end |
| The page was 31 pixels too wide for 320 pixels | Dashboard in English | The choice of the period scrolls inside its own frame |
| After a step such as "Ship" its button is gone, and the focus was lost with it | Order, return, refund; every page made with React could have it | The focus goes to the heading of the part around the button, where a screen reader says what is there now. Not to the next button, so a second press of Enter takes no step |
| A message started its six seconds anew each time a dialog opened or closed, so messages piled up beyond the edge of the window | Everywhere, seen on an order with many steps | The time goes on, and a fifth one takes the place of the oldest. An error stays until somebody closes it |
| Closing a message with the keyboard lost the focus when somebody came to it with Tab | Everywhere | The focus goes back to where it came from |

The new tests failed for each of these faults before its repair, except the last, which has a test of the component that was written with the repair.

Two notes are not faults of WCAG. On a phone, a message may lie over the head of a dialog for up to six seconds; it can be closed, and the dialog has a second button to close. And on the texts page the framework's filter "All texts" is an input field that calls itself a button. Screen readers get its name and its state. axe lists it only under good practice.

## First visit on a phone

390 by 844 pixels, 10 Mbit/s down with 40 ms delay, empty cache, Arabic. Limits: largest content 2,500 ms, movement 0.1, styles of Lozema 30 KB, scripts 320 KB and 100 KB more for a page with a React part. The processor was not slowed down, so a weak phone needs longer.

| Page | Largest content | Movement | Scripts | Limit | Styles |
| --- | --- | --- | --- | --- | --- |
| `/dashboard` | 1,436 ms | 0.001 | 373 KB | 420 KB | 27 KB |
| `/products` | 1,336 ms | 0 | 384 KB | 420 KB | 26 KB |
| `/products/{product}` | 892 ms | 0 | 381 KB | 420 KB | 26 KB |
| `/orders` | 1,100 ms | 0 | 385 KB | 420 KB | 26 KB |
| `/orders/{order}` | 928 ms | 0.001 | 371 KB | 420 KB | 24 KB |
| `/people` | 524 ms | 0 | 384 KB | 420 KB | 26 KB |
| `/roles` | 524 ms | 0 | 370 KB | 420 KB | 26 KB |
| `/audit` | 536 ms | 0 | 384 KB | 420 KB | 27 KB |
| `/texts` | 1,108 ms | 0 | 298 KB | 320 KB | 24 KB |
| `/settings` | 192 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/account/sessions` | 168 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/` | 184 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/products/new` | 888 ms | 0 | 370 KB | 420 KB | 26 KB |
| `/orders/new` | 860 ms | 0 | 371 KB | 420 KB | 26 KB |
| `/orders/{order}/messages` | 188 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/refunds` | 540 ms | 0 | 383 KB | 420 KB | 26 KB |
| `/settings/customer-notices` | 192 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/settings/customer-notices/order.confirmed/email` | 196 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/stock-movements` | 540 ms | 0 | 383 KB | 420 KB | 26 KB |
| `/warehouses` | 524 ms | 0 | 367 KB | 420 KB | 24 KB |
| `/reports` | 780 ms | 0.001 | 373 KB | 420 KB | 26 KB |
| `/invitations` | 524 ms | 0 | 365 KB | 420 KB | 24 KB |
| `/settings/company` | 184 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/settings/mail` | 200 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/settings/usage-report` | 192 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/jobs` | 852 ms | 0 | 366 KB | 420 KB | 26 KB |
| `/modules` | 752 ms | 0 | 370 KB | 420 KB | 26 KB |
| `/audit/retention` | 524 ms | 0 | 367 KB | 420 KB | 24 KB |
| `/account/profile` | 180 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/account/appearance` | 184 ms | 0 | 13 KB | 320 KB | 16 KB |
| `/account/notices` | 180 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/account/notices/choices` | 180 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/account/second-factor` | 180 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/account/password` | 192 ms | 0 | 11 KB | 320 KB | 16 KB |
| `/people/{person}/activity` | 868 ms | 0 | 368 KB | 420 KB | 26 KB |

Measured again on 24 December 2026, after the calendar of the framework's date editors stopped loading on pages that have none: 13 KB of scripts and 3 KB of styles less on every list. `/texts` has 22 KB of scripts left, `/dashboard` and `/audit` 3 KB of styles.

## Sorting a list

From the press on the name of a column to the new rows (limit 1,000 ms), and the slowest answer of the page to a press (limit 200 ms).

| List | Sorted | Slowest answer |
| --- | --- | --- |
| `/products` | 137 ms | 24 ms |
| `/people` | 148 ms | 32 ms |
| `/refunds` | 95 ms | 24 ms |
| `/stock-movements` | 175 ms | 32 ms |
| `/warehouses` | 87 ms | 16 ms |
| `/roles` | 117 ms | 16 ms |
| `/invitations` | 108 ms | 16 ms |
| `/texts` | 108 ms | 16 ms |

The list of orders has the same limit of 1,000 ms in its own test. Lists with 200,000 rows are in `ManyRowsTests.cs` and `tests/app/long-list.test.ts`.

## Not checked here

- **The second step of the sign-in** and pages of installed modules.
- **Larger text without zoom**, as a setting of the browser or of the phone. Only the zoom of the page was measured.
- **After 60 stops** of the Tab key on the longest lists, the walk ends: the rest are the same buttons in more rows.
- **Firefox and Safari.** The other tests of the application run there (`LZ_BROWSER`), this one only in Chromium: Safari's Tab key passes over links and buttons unless a setting says otherwise.

## Only people can check

No program can answer these. They stay open until somebody has done them, and the quality plan asks for them before a release candidate.

| What | With what | Try |
| --- | --- | --- |
| Is what the screen reader says understandable, in Arabic and in English? | NVDA on Windows, VoiceOver on a Mac and an iPhone, TalkBack on Android | Sign in, find a product, change it, read the message after saving; read a list with its column names; read the dashboard and its charts |
| Does the voice change between Arabic and English names in one row? | The same | A list of people with names in both languages |
| Is it clear after each step where one is? | The same | Confirm, ship and return an order, and approve a refund |
| Does touch reach everything? | A real phone and tablet | Menus, filters, calendar, sorting, the dashboard editor |
| How fast does it feel? | An older Android phone with a mobile connection | The dashboard and the list of products |
| Are colors and rings clear? | Screens of different quality, in sunlight, and people with weak or color-blind sight | Each theme, and high contrast |
| Does the high contrast of the system work too? | Windows with a contrast theme | Forms, lists, dialogs |
| Does speech control find the buttons? | Voice Control, Voice Access | Buttons that show only a symbol |

## Repeat it

`docs/development/README.md` says how to run the tests of the application. The numbers of a run are in `artifacts/every-page.jsonl` and `artifacts/speed.jsonl`.

- `tests/app/every-page.test.ts`: everything above except speed. It finds new pages by itself from the list of pictures.
- `tests/app/order-keyboard.test.ts`: the order with the keyboard alone.
- `tests/app/speed.test.ts`: the two tables of speed.
- `tests/app-pictures/`: contrast of every page in every theme, at 1440, 768 and 390 pixels.
