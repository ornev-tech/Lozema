# Visual decisions for the owner's review

The owner reviews the whole application once, after the implementation (decided on 2026-12-23). Until then nobody asks about single pages, colors, spacing or icons. Whoever makes a visual choice that the approved design does not settle adds an entry here and goes on.

**What belongs here:** a choice that the owner may want otherwise. **What does not:** a fault. Repair it.

## How to add an entry

1. Take the pictures from the real application with invented data, in Arabic and in English, at double pixel density. Save them as `docs/review/<number>-<short-name>-ar.png` and `-en.png`. Only Lozema may be seen in them, never another product or real people.
2. Copy the block below to the end of "Open", with the next free number. A number is never used twice.
3. When the owner has decided, move the entry to "Decided" with the owner's words and the date.

```
### 1. What the choice is about, in a few words

![Arabic](review/1-short-name-ar.png) ![English](review/1-short-name-en.png)

- **Where:** https://staging.lozema.com/...
- **Question:** one sentence that can be answered with yes, no or a name.
- **Built meanwhile:** what is there now, and why.
- **Other way:** what else is possible, and what it costs.
- **Task and pull request:** AD-04.2, #0
```

## Open

### 1. Old and new value in the audit log (finding F-002)

![Arabic](review/1-old-and-new-value-ar.png) ![English](review/1-old-and-new-value-en.png)

- **Where:** https://staging.lozema.com/audit, then the time of any entry. Entries exist there after `first-data` and a first change.
- **Question:** is F-002 closed? It is the only finding that blocks the Design Freeze, and only the owner closes it.
- **Built meanwhile:** the old value comes first in the direction of reading, crossed out on red; then an arrow, then the new value on green. "Empty" and "Removed" are written as words, so color is never the only sign. Codes, sizes, prices and dates keep their own direction inside Arabic text.
- **Checked:** `tests/app/audit.test.ts` changes records in the running application, reads the entries from the database and compares every value, its order and its direction with the page, in both languages, on every pull request.
- **Other way:** two columns, "before" and "after". Easier to compare many fields, but too wide for the panel and for phones.
- **Task and pull request:** AD-05.2, #113

### 3. Which notices also go by email at first

![Arabic](review/3-notice-choices-ar.png) ![English](review/3-notice-choices-en.png)

- **Where:** https://staging.lozema.com/account/notices/choices
- **Question:** may every notice stay inside the application until a person asks for email?
- **Built meanwhile:** yes. Each person chooses alone, and email starts off, so that nobody receives letters without asking.
- **Other way:** email on from the start for changes of rights and ended sessions, because they concern security. One value in `NoticeKinds.cs`.
- **Task and pull request:** IM-03.3 and AD-05.1, #126

### 4. Settings of the system as three lines in the menu

![Arabic](review/4-settings-pages-ar.png) ![English](review/4-settings-pages-en.png)

- **Where:** https://staging.lozema.com/settings/company
- **Question:** may system settings, company details and outgoing email stay three lines in the menu?
- **Built meanwhile:** three lines, because each page is then found by its name in the menu and in the search.
- **Other way:** one line "System settings" with three tabs. The menu becomes shorter, and two of the pages need one more click.
- **Task and pull request:** AD-05.1, #127

### 10. Digits, calendar and first day of the week in Arabic

![Arabic](review/10-digits-and-dates-ar.png) ![English](review/10-digits-and-dates-en.png)

- **Where:** https://staging.lozema.com/dashboard
- **Question:** Should Arabic pages show 0-9, dates of the Gregorian calendar such as 23/12/2026, and weeks that begin on Sunday?
- **Built meanwhile:** Yes to all three. Codes, prices and phone numbers then look the same in both languages, and can be copied.
- **Other way:** Arabic digits (٠-٩) or Hijri dates. The formatting is in one place, but every table and chart must be measured again.
- **Task and pull request:** AR-18, AR-19, AR-23

### 11. Names of the themes

![Arabic](review/11-theme-names-ar.png) ![English](review/11-theme-names-en.png)

- **Where:** https://staging.lozema.com/account/appearance
- **Question:** Are the six names right: Haly Teal, Haly Red, Haly White, Haly Blue, Haly Blue Classic and Haly Blue Dark?
- **Built meanwhile:** These names. That all begin with "Haly" is the owner's decision; the words "Teal", "Classic" and "Dark" are only a proposal.
- **Other way:** Any other words. Only the shown names change, no saved choice is lost.
- **Task and pull request:** IM-01.7 to IM-01.9

### 12. When the logo moves

![Arabic](review/12-logo-movement-ar.png) ![English](review/12-logo-movement-en.png)

- **Where:** https://staging.lozema.com/
- **Question:** Is it enough that the logo moves once when the application opens, once after signing in, and when the pointer comes to it?
- **Built meanwhile:** Yes, and it stays still for people who ask their device for less motion. The pictures show the logo at rest.
- **Other way:** A movement that repeats. It then needs a button to stop it, because of the accessibility rule WCAG 2.2.2.
- **Task and pull request:** IM-01.6

### 13. Error pages without the side menu

![Arabic](review/13-error-page-ar.png) ![English](review/13-error-page-en.png)

- **Where:** https://staging.lozema.com/nothing-here
- **Question:** Should "page not found" and "you may not open this page" stay without the side menu and the search?
- **Built meanwhile:** Only the logo, the message and the way home, so that the page also works when another part of the application fails.
- **Other way:** The full frame with menu and search. That needs the database, so a page for failures of the server would stay as it is now.
- **Task and pull request:** IM-03.2, pull request 108

### 14. A menu line of two rows

![Arabic](review/14-long-menu-line-ar.png) ![English](review/14-long-menu-line-en.png)

- **Where:** https://staging.lozema.com/account/sessions
- **Question:** May the menu line "الأجهزة التي سجلت الدخول منها" ("Where you are signed in") be shortened?
- **Built meanwhile:** The full words, which take two rows in the menu.
- **Other way:** "أجهزتي" ("My devices") in the menu only. The title of the page keeps the full words.
- **Task and pull request:** AD-02.1

### 15. Short name of the saved views on a phone

![Arabic](review/15-saved-views-phone-ar.png) ![English](review/15-saved-views-phone-en.png)

- **Where:** https://staging.lozema.com/orders on a phone.
- **Question:** may the button show only the name of the view on a phone, without the word "Views"?
- **Built meanwhile:** yes, so that it shares a line with the export. Screen readers still hear the whole name, and wide screens show it.
- **Also:** the row under the pointer has a light background now, in every list.
- **Other way:** the full name, which takes a line of its own.
- **Task and pull request:** IM-04.4, #132

### 16. Where the audit log settings and the archive stand

![Arabic](review/16-audit-retention-ar.png) ![English](review/16-audit-retention-en.png)

- **Where:** https://staging.lozema.com/audit/retention, opened from the line under the title of https://staging.lozema.com/audit
- **Question:** may the page about retention and holds stay a link of the audit log, without its own line in the side menu?
- **Built meanwhile:** a link, because few people have the right. The archive is a button above the table of the audit log, "With the archive". As one more filter it would cost a row of the table on a small window.
- **Other way:** a line in the side menu, or a section on the page of system settings, which other people may open.
- **Task and pull request:** AD-05.2, #117

### 18. An order beside the list

![Arabic](review/18-order-beside-list-ar.png) ![English](review/18-order-beside-list-en.png)

- **Where:** https://staging.lozema.com/orders
- **Question:** Should a press on an order number open the order beside the list?
- **Built meanwhile:** Yes. On a wide screen the list keeps number, customer and status, and the order stands beside it with all its steps. On a tablet or a phone the order takes the place of the list. The link "Page of the order" still opens it alone.
- **Other way:** The number opens the page of the order at once, as before.
- **Task and pull request:** AD-05.3

### 17. Where the hint of a search field begins

![Arabic](review/17-search-field-ar.png) ![English](review/17-search-field-en.png)

- **Where:** https://staging.lozema.com/products
- **Question:** Should the hint of an empty search field begin where the page begins, on the right in Arabic, and end with dots when it is too long?
- **Built meanwhile:** Yes. Before, a long Arabic hint lost its first word on a phone, and the search sign touched the edge of the field.
- **Other way:** Shorter hints that fit on every screen. The search would then say less about what it finds.
- **Task and pull request:** IM-02.3, pull request 107

### 19. Where the button for a new order stands

![Arabic](review/19-new-order-button-ar.png) ![English](review/19-new-order-button-en.png)

- **Where:** https://staging.lozema.com/orders
- **Question:** may the button stand beside the title, and not in the row of the filters as on the products page?
- **Built meanwhile:** yes, on every screen. In the row of the filters it took a line of its own on a phone and pushed the first order below the height that finding F-036 allows.
- **Other way:** in the menu beside the export on a phone, where it is harder to find.
- **Task and pull request:** AD-04.2, #125

### 20. The page for add-on modules

![Arabic](review/20-modules-ar.png) ![English](review/20-modules-en.png)

- **Where:** https://staging.lozema.com/modules, and the side menu.
- **Question:** may the page be called "Add-on modules" (الوحدات الإضافية) and stand under "Administration"? The pages of installed modules then stand in a menu group of their own, "Modules" (الوحدات), above "Administration".
- **Built meanwhile:** yes. The group appears only when an installed module has a page that the person may open.
- **Other way:** a tab of the system settings, and the pages of modules at the end of the menu.
- **Task and pull request:** module system, phase 1

### 21. Prices written in the list

![Arabic](review/21-prices-in-list-ar.png) ![English](review/21-prices-in-list-en.png)

- **Where:** https://staging.lozema.com/products, then a double-click on a price, or F2.
- **Question:** may a price be changed in the list of products?
- **Built meanwhile:** yes, for those who may change prices, on a computer. A changed cell has another background and a corner until "Save" is pressed. Every change stands in the audit log.
- **Other way:** only on the page of the product. Safer against slips, slower for many products.
- **Task and pull request:** IM-04.4, #151

### 22. Links to the sections of the Classic product page

![Arabic](review/22-classic-sections-ar.png) ![English](review/22-classic-sections-en.png)

- **Where:** https://staging.lozema.com/products/1, layout "Classic"
- **Question:** should the Classic layout get a list of links to its sections, beside them?
- **Built meanwhile:** no. The pictures show the layout as it was approved, about two screens high. The library has the part (`InPageNav`).
- **Other way:** the links stay in sight while the page scrolls. They take width from the fields. The Tabbed layout does not need them.
- **Task and pull request:** IM-04.3, #151

### 23. New versions of a module

![Arabic](review/23-module-update-ar.png) ![English](review/23-module-update-en.png)

- **Where:** https://staging.lozema.com/modules, when a module is installed that has a newer version.
- **Question:** may the new version stand in a blue notice inside the card of the module, with what changed and the button? The way back is a small button at the end of the card, and the history of all versions stands at the end of the page.
- **Built meanwhile:** yes.
- **Other way:** a page of its own for updates, with a number in the side menu.
- **Task and pull request:** module system, phase 2

### 24. What a module can reach, before it is installed

![Arabic](review/24-module-approval-ar.png) ![English](review/24-module-approval-en.png)

- **Where:** https://staging.lozema.com/modules, "Install" on a package that was added.
- **Question:** may the list of what a module can reach stand first in the question before the installation, with a box that has to be ticked? An update shows the same list, with "New" beside what the installed version could not reach.
- **Built meanwhile:** yes. The card of an installed module also has a red button "Emergency stop" and the button "Activity".
- **Other way:** two steps, first the facts and then the approval on a page of its own.
- **Task and pull request:** module system, phase 3

### 25. What a publisher switched in its module

![Arabic](review/25-module-features-ar.png) ![English](review/25-module-features-en.png)

- **Where:** https://staging.lozema.com/modules, "Features that the publisher sets" on a module that has any.
- **Question:** may the values, where each one comes from, and what the publisher sent stand together in one window?
- **Built meanwhile:** yes. Administrators only read here. Who may set features stands in the settings of the server.
- **Other way:** a page of its own, with a switch for the administrator beside each feature.
- **Task and pull request:** module system, phase 4

### 26. The consent to the usage report

![Arabic](review/26-usage-report-ar.png) ![English](review/26-usage-report-en.png)

- **Where:** https://staging.lozema.com/settings/usage-report, from the end of the system settings. No receiver is set there, so the form is missing on staging.
- **Question:** may the report stand on the page letter for letter, above the consent?
- **Built meanwhile:** yes. The page has no line in the side menu, only a link in the system settings.
- **Other way:** a table with the values in words, and the exact text behind a button.
- **Task and pull request:** module system, open core

### 27. What customers are told about their orders

![Arabic](review/27-customer-notices-ar.png) ![English](review/27-customer-notices-en.png)

- **Where:** https://staging.lozema.com/settings/customer-notices, and "Edit text" beside each line.
- **Question:** are the words of the letters right, and may all eleven be on at first?
- **Built meanwhile:** short letters without colors and without a logo, in the language of the customer. All are on. Nothing leaves staging: such a letter is shown as "Held back from the customer".
- **Other way:** all off until somebody turns them on; or a letter with the logo and a table of the products.
- **Task and pull request:** AD-04.2, #163

### 28. The letters of one order

![Arabic](review/28-order-messages-ar.png) ![English](review/28-order-messages-en.png)

- **Where:** any order on https://staging.lozema.com/orders, then "Customer messages" beside the name of the customer.
- **Question:** is a page of its own right for the letters?
- **Built meanwhile:** yes, with the email and the language of the customer above the letters. The page of the order stays short.
- **Other way:** a card on the page of the order. One press less, but the page grows.
- **Task and pull request:** AD-04.2, #163

### 29. The settings for refunds

![Arabic](review/29-refund-settings-ar.png) ![English](review/29-refund-settings-en.png)

- **Where:** https://staging.lozema.com/settings
- **Question:** may the three choices for refunds stand on the page of the system settings, below the session and the second step?
- **Built meanwhile:** yes, each with its default beside it. The page grows by half.
- **Other way:** a page of its own for the settings of sales.
- **Task and pull request:** AD-04.2, #164

### 30. Choice lists in Safari

- **Where:** every page with a choice list, for example https://staging.lozema.com/audit and https://staging.lozema.com/reports, in Safari only.
- **Question:** may Safari show the same flat field as the other browsers, with a small filled arrow?
- **Built meanwhile:** yes. The list of Safari's own was taller than the fields beside it, so the audit log showed one row less.
- **Other way:** the look of Safari itself, with taller fields.
- **Task and pull request:** QA-02.1, pull request 162

### 31. The money of an order on its page

![Arabic](review/31-order-money-ar.png) ![English](review/31-order-money-en.png)

- **Where:** https://staging.lozema.com/orders, then an order that was paid and cancelled in part.
- **Question:** may the amounts, the payments, the refunds and the history of adjustments stand as four cards on the page of the order?
- **Built meanwhile:** yes. The original total comes first and never changes, then what lowered it with the adjusted total, then what was paid and is still open. All refunds of all orders are also in a list of their own, "Refund requests".
- **Other way:** a tab "Money" beside the products and shipments. The page gets shorter, but the open amount is no longer seen at once.
- **Task and pull request:** AD-04.2, refunds and order adjustments

### 35. Links without a line

![Products](review/35-no-underline-products-ar.png) ![Library](review/35-no-underline-library-ar.png)

- **Where:** every page, for example https://staging.lozema.com/products and https://staging.lozema.com/library/ar/index.html
- **Decided by Husam, 2026-12-24:** no underlined text anywhere.
- **Question:** is this enough to see that a name can be pressed? And may the line below the current tab stay?
- **Built meanwhile:** links have the link color and a heavier weight. The current tab keeps its line, because it is the edge of the tab and not a line below a word. The text editor has no underline tool any more. Lines through old prices and finished tasks stay.
- **Other way for the tab:** a filled background instead of the line.
- **Pull request:** 195

### 38. The theme editor and the foundations

![Editor](review/38-theme-editor-ar.png) ![Before and after](review/38-theme-editor-compare-en.png)

- **Where:** https://staging.lozema.com/library/ar/theme-editor.html, and the six pages from https://staging.lozema.com/library/ar/Spacing.html
- **Question:** is it easy to find a value and to see what it changes?
- **Built meanwhile:** values on the start side in closed groups with a search, real pages beside them. A theme comes out as a file; nothing is published to the application.
- **Pull request:** 202

### 39. The side menu with an icon for each section

![Orders](review/39-side-menu-ar.png) ![Settings](review/39-side-menu-settings-en.png) ![Dashboard](review/39-dashboard-full-width-ar.png)

- **Where:** every page, for example https://staging.lozema.com/orders and https://staging.lozema.com/library/ar/index.html
- **Decided by Husam, 2026-12-24:** the rail holds an icon for each section, an icon opens only the pages of its section, the settings icon stands below the two arrows, and the dashboard opens at the full width.
- **Question:** may the settings icon get a new drawing? The approved gear is a circle with rays and looks almost like the sun of the theme button in the header.
- **Built meanwhile:** the approved gear, because all 57 icons are locked to the approved preview. Its name shows beside it.
- **Other way:** a gear with teeth, everywhere the gear stands.
- **Also to look at:** users, roles and jobs are under Administration, not under Settings. My account is the second part of Settings.

### 41. The tools above a list

![Arabic](review/41-list-tools-ar.png) ![English, on a tablet](review/41-list-tools-en.png)

- **Where:** https://staging.lozema.com/orders, and products, refunds, stock movements, audit log and users
- **Question:** are the column button and the switch between table and cards in the right place, and is it fine that on a tablet they can take a row of their own above the list?
- **Built meanwhile:** both stand before the export button, as icons whose names show beside them. Export opens a dialog, so its arrow is gone. On a phone neither is shown, because each record is a card there already, and the button that opens the products of an order stands in the middle of its card.
- **Other way:** one button "Display" that opens both choices. It saves the row on a tablet and costs one press more.
- **Pull request:** 203

### 42. One height for fields, one weight for the heads of tables

![Fields, before on the left](review/42-fields-height-before-after.png) ![Table heads, before on the left](review/42-table-heads-before-after.png)

- **Where:** https://staging.lozema.com/library/ar/TextInput.html and https://staging.lozema.com/library/ar/PivotTable.html
- **Question:** none is urgent. Is the lighter head of these tables fine?
- **Built meanwhile:** Arabic text fields were 0.4 pixels higher than the button or choice beside them, now they are the same. Heads of the pivot table, the map table and the tables below charts had the weight 700, all other tables 600; now all have 600. No value of a theme changed.
- **Other way:** 700 for all heads. Then Latin figures in them come from another font.

### 43. Columns held at the end of a list

- **Where:** any list, the column button above it
- **Question:** are two buttons for each column, one for each end, clear enough?
- **Built meanwhile:** the pin became two buttons, "Pin to the start" and "Pin to the end", with the arrows that point to the first and the last place. They turn around with the language.
- **Other way:** one button with a menu of the two ends. It is narrower and costs one press more.
- **Pull request:** the one of the branch `feature/grid-phase-2`

### 44. Numbers below the columns

- **Where:** https://staging.lozema.com/orders, below the number of products and the total
- **Question:** is a row of two lines, the name of the number above it, the right place for sum, average, smallest and largest?
- **Built meanwhile:** the name is also the way to another number, and the choice is kept for the person. In one line the two did not fit most columns.
- **Other way:** the sum alone in one line, as before, and the other numbers behind a button above the list.

### 45. Latin or Arabic digits

- **Where:** https://staging.lozema.com/account/appearance, the choice "Digits"
- **Question:** should Arabic pages start with Latin digits, as now, or with Arabic ones?
- **Built meanwhile:** Latin digits stay the default. Whoever chooses Arabic ones sees them in lists, sums, pagers, forms, charts and dates. Codes, order numbers, sentences with a fixed number such as "7 days", and exported files keep Latin digits.

### 46. A page for the categories

- **Where:** https://staging.lozema.com/categories, in the menu under Sales
- **Question:** is a page of its own in the menu right for categories, or should they stand in the settings?
- **Built meanwhile:** a tree in the section Sales, with a search that opens the branches of what it finds, the number of products of each category, and a panel to rename a category or move it below another one. New sample categories stand below two groups, "Office" and "Building", so that the levels can be seen.
- **Other way:** the same tree among the settings. It keeps the menu shorter, and those who add products have farther to go.

### 47. Sixteen new components

![The four essential ones](review/47-essential-ar.png) ![Fields, text and people](review/47-fields-ar.png) ![Rules and repetition](review/47-rules-ar.png) ![Comparison, heatmap and arranging](review/47-overview-en.png)

- **Where:** after the next publishing, https://staging.lozema.com/library/ar/index.html, in the groups for forms and content. The pages are `QrCode`, `Splitter`, `AttachmentManager`, `Divider`, `TimeRangePicker`, `QuantityInput`, `BarcodeInput`, `AddressEditor`, `ShortText`, `CodeBlock`, `AvatarGroup`, `RuleBuilder`, `RecurrenceEditor`, `ComparisonViewer`, `Heatmap` and `Arrange`.
- **Question:** do they look as if they had always belonged to the library? And is it clear enough that the three lines beside an item move it?
- **Built meanwhile:** only existing tokens and the 57 approved icons. No icon for "drag" is among them, so the three lines of the menu stand there. They also open a menu that moves the item without dragging.
- **Other way:** a new icon with six dots, which most people know from dragging.
- **Pull request:** 227

### 48. The scheduler and the Gantt chart

![Arabic](review/48-planning-ar.png) ![A week, and a task that starts too early](review/48-planning-en.png) ![On a phone](review/48-planning-phone-ar.png)

- **Where:** after the next publishing, https://staging.lozema.com/library/ar/index.html, in the group "Scheduling and planning". The pages are `Scheduler` and `GanttChart`.
- **Question:** is it right that the Gantt chart becomes a list with dates on a phone, while the scheduler keeps its hours and scrolls sideways?
- **Built meanwhile:** exactly that. In both, a button opens the ways to move without dragging. In the Gantt chart it shows the approved calendar icon.
- **Other way:** the Gantt chart keeps its time on a phone too and scrolls sideways, with narrower names.
- **Pull request:** 228

### 49. Details of the new frame and of the new Haly Blue

![Dashboard](review/49-dashboard-en.png) ![A list](review/49-orders-ar.png) ![On a phone](review/49-phone-ar.png)

- **Where:** after the next publishing, every page of https://staging.lozema.com
- **Approved already, on 2026-12-25:** the layout with the wider side menu, the colors, Haly Blue as the default theme and the gray of the page, #F5F6F8. On 2026-12-26: one blue bar without a line above the page and the side menu, two arrows at the foot of the app menu, and the side menu open from the start. The questions are only about what the pictures did not show.
- **Question:** is it right that the menus stay white under the blue header, that a phone keeps the logo and the person in its header, and that the third line of a chart is yellow, which is weak on white?
- **Built meanwhile:** exactly that. The app menu and the header are 56 pixels, 48 on a phone. On a window below 1382 pixels the side menu gets narrower, so that a list keeps its last column. The two arrows stand above the settings, show all the time and point to where the side menu goes. The bar has one arrow only, the way back before the icon of the page, as asked for on the same day. The dashboard has no pages of its own, so it keeps the full width, and there the arrows open the menu above it.
- **Other way:** a darker yellow for lines only, and a blue app menu with `data-lz-header="menu"` and the tokens of the header.

### 50. The folder icon and the look of the file manager

![Arabic](review/50-file-manager-ar.png) ![English](review/50-file-manager-en.png)

- **Where:** after the next publishing, https://staging.lozema.com/library/ar/FileManager.html
- **Question:** may this folder join the approved icons?
- **Built meanwhile:** none of the 57 approved icons is a folder, so the file manager draws one of its own, with the same lines as the others. It is used nowhere else.
- **Other way:** the approved icon of a box in its place. It means "stock" elsewhere.
- **Task:** DS-35.5

### 51. The document viewer

![Arabic](review/51-document-viewer-ar.png) ![English](review/51-document-viewer-en.png)

- **Where:** after the next publishing, https://staging.lozema.com/library/ar/DocumentViewer.html
- **Question:** is it right that a Word file takes the letters and colors of the theme, so that it is dark in a dark theme?
- **Built meanwhile:** exactly that, with a line below that says that the file itself has the exact pages.
- **Other way:** white paper in every theme. It looks more like Word, and is bright beside a dark page.
- **Task:** DS-35.6

### 52. Special charts, the diagram, the tour and the formula editor

![Charts](review/52-charts-ar.png) ![Diagram](review/52-diagram-ar.png) ![Tour](review/52-tour-ar.png) ![Formula editor](review/52-formula-en.png)

- **Where:** after the next publishing, https://staging.lozema.com/library/ar/index.html. The pages are `SankeyChart`, `TreeMap`, `PolarChart`, `RangeSelector`, `FlowDiagram`, `ProductTour` and `FormulaEditor`.
- **Question:** do they look as if they had always belonged to the library?
- **Built meanwhile:** only existing tokens and the approved colors of charts. A decision in the diagram is a shape with six corners, because the usual diamond leaves too little room for Arabic words. In the tree map a second number shows as a stronger or weaker tone of one color.
- **Other way:** a diamond with its words beside it, and a color of its own for each group of the tree map.
- **Task:** DS-35.1 to DS-35.4

### 53. The filters above the orders

![Arabic](review/53-orders-filters-ar.png) ![English](review/53-orders-filters-en.png)

- **Where:** after the next publishing, https://staging.lozema.com/orders
- **Question:** are the right filters there from the start?
- **Built meanwhile:** the period and the payment. One field for the period, such as "the last 30 days", takes the place of the two days "from" and "to". Each person adds others with the button beside them, and that choice stays with the account.
- **Other way:** the customer or the total from the start too, or the two days as before.
- **Task:** CX-04

### 54. The icons for modules

![Arabic](review/54-icons-ar.png) ![English](review/54-icons-en.png)

- **Where:** after the next publishing, the page Icons of the library, state "Library"
- **Question:** do the 283 new icons fit beside the 57 that you know?
- **Built meanwhile:** the free Tabler set in 13 groups. It has the same grid of 24 and is drawn with the same line as our icons. None of the 57 changed. Growth and decline turn in Arabic, as time does in a chart from right to left.
- **Other way:** leave out single icons, or draw them ourselves.
- **Task:** CX-01

### 55. Four components of the roadmap

![Arabic](review/55-roadmap-components-ar.png) ![English](review/55-roadmap-components-en.png)

- **Where:** after the next publishing, the pages `MessageCenter`, `WorkDialog`, `ComboChart` and `RecordMark` of the library, and https://staging.lozema.com/products for the flag and the star
- **Question:** do they look as if they had always belonged to the library?
- **Built meanwhile:** only existing tokens. The corner of the work dialog is a small angle, and its title is the handle for moving it. A line of the chart is dashed, so that it differs from the columns by more than its color. A lock and a star are amber, a flag is red, and what is on is filled.
- **Other way:** six dots as the handle of the dialog, a solid line, or the marks in gray only.
- **Task:** CX-09, CX-10, CX-12, CX-15

## Decided

No entry yet.
