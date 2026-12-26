# Lozema.Admin

The admin application, on ASP.NET Core 10 and PostgreSQL 18. It holds fictional data only.

## First run

Needs the .NET 10 SDK, Node 22 with pnpm 10, and an empty PostgreSQL database (18 is the version the checks use). Run from the root of the repository.

```sh
pnpm install --frozen-lockfile
pnpm build

# The connection stays in your own environment, never in a file of the repository.
export Lozema_Data__Default__ConnectionString="Host=localhost;Database=lozema;Username=...;Password=..."

cd examples/Lozema.Admin
dotnet run -c Release -- migrate
dotnet run -c Release -- create-admin your-name    # prints a password, once
dotnet run -c Release                              # http://localhost:5000
```

To choose the password yourself, set `Lozema_AdminPassword` for that one command. No account with a known password is ever created.

## Settings

Every setting can be given as an environment variable that starts with `Lozema_`; two underscores separate the parts.

| Setting | Meaning |
| --- | --- |
| `Data:Default:ConnectionString` | The database, for the running application |
| `Data:Migrations:ConnectionString` | Optional. A second database user that may change tables, used only by migrations |
| `Database:MigrateOnStart` | On in development. Elsewhere the server refuses to start on a database that is behind |
| `Audit:ArchiveDaily` | On by default. Once a day a job moves audit entries older than 12 months to the archive; `/jobs` shows each run |
| `Database:AllowDemoData` | Allows the command `demo-data`. On in development. Never set it for a database with real people |
| `DataProtection:FolderPath` | Where the keys that protect cookies are kept. Needed when more than one server runs, or people are signed out at each restart. **Keep and back up this folder:** without it the second step of everyone stops working, and only recovery codes help |
| `UploadSettings:Path` | A folder the application may write to, `App_Data/upload` by default. It is made at the first save, although nothing is uploaded yet |
| `UseForwardedHeaders` | On behind a proxy that ends HTTPS |
| `SecondStep:RequiredForAdministrators` | Whether an administrator has to set up the second step before anything else opens. On in production, off in development and on staging. See [Second step](#second-step) |
| `Hsts:IncludeSubDomains` | Off by default. Browsers remember for a year that this address is only served over HTTPS; with this, also every address below it. Turn it on only when all of those have a certificate |
| `Membership:MinPasswordLength` | 12 by default. A new password is also refused when it is one of 20,000 common ones, or little more than the username or the name of the application |

## Commands

| Command | Does |
| --- | --- |
| `migrate` | Brings the database up to date |
| `migrate-down <version> --accept-data-loss` | Goes back to a version; `0` removes every table and its data |
| `create-admin <username>` | Creates the first administrator, and refuses when there is one |
| `second-step-off <username>` | For a person who lost both the phone and the recovery codes, when no other administrator can do it on the page of people. Ends all their sessions |
| `archive-audit` | Moves audit entries older than 12 months to the archive now, and says how many |
| `demo-data` | Adds 500 invented people, the roles manager, editor and viewer with their rights, and 68 invented products in 8 categories with 520 orders. Prints one password for `demo-manager`, `demo-editor` and `demo-viewer`, or takes `Lozema_DemoPassword`. A second run finds them, adds nothing and still succeeds. Refuses when the database has other people besides administrators, and always when `ASPNETCORE_ENVIRONMENT` is `Production` |

`/health/live` answers when the process runs. `/health/ready` also needs the database with every migration.

## Folders

| Folder | Holds |
| --- | --- |
| `Host/` | Start, order of a request, sign-in check, rights, database updates |
| `Migrations/` | Numbered changes of the database, each with a way back |
| `Modules/Administration/` | Accounts, roles, rights and invitations |
| `Modules/Audit/` | Who changed what |
| `Modules/Texts/` | The texts of the interface in both languages, and what is missing |
| `Modules/Sales/` | Products, categories and orders |
| `Modules/Inventory/` | Warehouses, quantities and the ledger of movements |
| `Modules/Settings/` | What each person chose: theme, table density, page layout. `Company/` holds the company, `Mail/` the outgoing email |
| `Modules/Notices/` | The notices behind the bell, and which ones a person wants |
| `Modules/Dashboard/` | The figures of the dashboard |
| `Host/Jobs/`, `Modules/Jobs/` | Work that the server does by itself, and its page |
| `Modules/AddOns/` | Modules that somebody installs while the application runs: their pages, rights and texts, and the page that installs them. See [docs/modules](../../docs/modules/README.md) |
| `Modules/Reports/` | Reports that the reader arranges in rows and columns |

## A page in the menu

Every page of a signed-in person stands in the header and side menu of `Host/Views/_Shell.cshtml`, so a view writes only its content and no `<main>`. Its line in `Host/MainMenu.cs` puts it into its section of the menu, with an icon and the right that it asks for (a new section gets its icon in `MainMenu.For`); a test opens each of them. The theme and the closed menu are saved with the account by `wwwroot/host/shell.js`. Icons come from `@LozemaIcons.Of("name")`.

## Languages

Arabic is the default and is what every page falls back to. The server chooses the language before it draws a page: the choice saved with the account, then the cookie, then Arabic. The language of the browser is not used. `lang` and `dir` come from the server, and no script sets them.

Arabic texts are written in the code, next to what they describe; `Host/SourceLanguage.cs` tells the framework so. `texts/resources/site.texts.ar.json` holds only the names of columns that come from the framework. English is in `site.texts.en.json` beside it, and a test fails when a text is missing in either language. Dates are Gregorian and day first, with the digits 0 to 9, in both languages.

### Changing texts in the application

People with the right `Texts:Translate` change the texts of the interface without a new version. A changed text is saved in `SavedTexts` and written to the audit log. Emptying it brings back the one that comes with the application. The places that the code fills in, such as `{0}`, must stay, and an HTML tag must be one that the shipped text has, letter for letter. The change shows at the next page of the server that saved it; **other servers show it after a restart**.

When a page needs a text that its language does not have, it shows the other language, and the text is noted once in `MissingTexts` and in the server log. Texts that only scripts use are not noted, but the list of missing texts holds them too, because it compares the two languages.

## Database changes

A migration that is in `develop` is never edited; a new one follows it. Each has a way back, and a test goes back and forward over every one and compares the tables. Migrations add no people and no business records.

## Search and order

A list that derives from `SearchListHandler` finds أحمد from احمد, and a number typed in Arabic digits. Every typed word must be found, in any order. A column that is searched needs an index on `lozema_search_text("Column")`, and one that people read in order has the collation `ar-x-icu`. The database must use UTF-8 and a locale that knows Arabic letters, such as `C.UTF-8` or `en_US.UTF-8`; with plain `C` the results are the same and the index does not help. The extension `pg_trgm` is added by the migration.

A list answers with 1,000 rows at most, however many a request asks for, and `TotalCount` says how many there are. It is stopped after 15 seconds with the error `TooSlow`, an export after 30. Any other statement ends after 30 seconds, the limit of the database driver.

Lists stay fast with 200,000 rows (`ManyRowsTests.cs`). Three things of `SearchListHandler` do that. A table can have a column `SearchText`, which the database calculates from all searched columns (`HasSearchText`, migration 202612240220). A value that comes from another table is named in `AllTogether`, so that sorting and filtering by it reads the other table once and not for each row. And a page is read in two steps, first its keys and then its rows, so a query that a handler changes in `PrepareQueryAsync` runs twice.

`ProductStock` and `OrderSizes` hold the stock of each product and the number of lines of each order. Triggers keep them in step. Nothing else writes them: change `WarehouseStock` and `OrderLines`.

## Sessions

Each sign-in is a row in `Sessions`, checked on every request. The same question reads the rule for the second step and the preferences of the person, and the rest of the request uses that answer (`RequestKnown.cs`). Nothing of it is kept for the next request, so a change holds at once on every server. The time of the last use is written once a minute at most. It ends after 30 minutes without use, after 12 hours in any case, on sign-out, when the password changes, and when the account is switched off. Rows are removed after 90 days. Ten wrong passwords for one name from one address close that name for that address for 30 minutes, and one address may send 20 sign-ins a minute. These counts are in the memory of one server and start again when it restarts.

## Second step

People can turn on a second step with any authenticator app. They scan a QR code or type the key. The server draws the code into the page (`Net.Codecrete.QrCodeGenerator`), so the key goes to no other service, and the page is never cached. The secret is encrypted with the keys of the server and recovery codes are stored as hashes. Every code works once. Ten wrong codes close the step for that address for 30 minutes. Turning it on, turning it off and making new recovery codes ask for the password again.

On a real installation nobody works as an administrator with a password alone: the first page after signing in sets up the second step, and until then no page and no service answers. It is asked again of whoever becomes an administrator later. For everybody else an administrator turns it on in the system settings. Whoever loses the phone uses a recovery code; without one, another administrator turns the step off on the page of people, or `second-step-off <username>` does on the server.

## Audit log

`AuditEntries` holds who changed what, when, and each field before and after, written in the transaction of the change. `Services/Audit/AuditEntry/List` reads it, with the right `Audit:Read`.

- A row with `DataAuditLog` is logged by the save and delete handlers. A test fails when a saved row lacks it. Code that changes a table with its own SQL calls `AuditLog.Write` itself.
- Fields that are never sent out (`MinSelectLevel.Never`) are never logged. `Audited(KeepValues = false)` writes that a field changed, without its values; passwords and recovery codes use that.
- A field with a right of its own, such as the cost of a product, keeps it here: a reader without the right sees that it changed, not from what to what, and does not find it by searching for the number (`HiddenChanges.cs`).
- Changes have no names in a language: a screen shows the field in the language of its reader. Moments are in UTC.
- Not logged: signing in and out, which `Sessions` holds; the chosen language; everything that `demo-data` adds.
- Entries are never deleted. That is the safe state until the owner decides how long they are kept.

### Archive, period and holds

- **Archive.** Entries older than 12 months move from `AuditEntries` to `AuditArchive`, unchanged and with their numbers. The view `AuditRecords` shows both. List, chart and export read the archive with `WithArchive`, under the same right; the page has the button "With the archive", and turns it on by itself for older days. The history of a record always reads both. A migration that adds a column to one table must add it to the other and make the view again.
- **Append-only.** Triggers refuse every change, and every removal except one: an entry leaves `AuditEntries` when it is older than 12 months and an equal copy is in the archive. The archive takes only such copies and lets nothing out. The user of the application cannot switch this off, because it does not own the tables; that needs the second database user of `Data:Migrations:ConnectionString`. With one database user for both, that user could.
- **Period.** `AuditRetention` holds the years for each company, 5 at first, changed at `/audit/retention` with the right `Audit:Retention` beside `Audit:Read`, and the password again. **Nothing deletes an entry.** The page only counts those past the period. Deleting would need a migration that opens the archive, and the owner's own words.
- **Holds.** A hold in `AuditHolds` keeps entries past their period: the whole log, or one type, one record, one person, some days, or these together. It is released once, with a reason, and never deleted.
- Every change of the period and of a hold is an entry of the log itself. Entries do not say which company they belong to; there is one company so far.

`tests/browser/data/audit-entries.json` holds entries that this code saved. After a wanted change, write it again with `LOZEMA_WRITE_SAMPLES=1` and the tests of this application.

## Choices of each person

`/account/appearance` is the page, `Services/Settings/Preference/Retrieve` and `Update` are the services. `Update` takes only what changes (`Choices`) and the names that go back to the default (`Reset`), so each choice is independent of the others. A column without a value is the default. The page saves a choice at once through `wwwroot/host/appearance.js` and `shell.js`; without scripts each choice has a button.

The layout writes the choices on the `html` element, and styles and scripts read them there:

| Attribute | Values |
| --- | --- |
| `data-lz-theme` | A theme, or `contrast`. With "dark when my device is dark", a small script changes it to `azure-dark` |
| `data-grid-density` | `compact` (default), `comfortable` |
| `data-record-layout` | `tabbed` (default), `classic` |

### The default theme

`Appearance:DefaultTheme` in `appsettings.json` (or `Lozema_Appearance__DefaultTheme`) is the only setting that changes the default. It is `azure-accessible`, Haly Blue, since the owner chose it on 2026-12-25. After a restart everyone without a theme of their own sees the new one; whoever chose a theme keeps it, also someone who chose Haly Teal itself. Nothing is written to the database, so putting the old value back brings everything back. `DefaultThemeTests` proves both ways. An unknown theme stops the start.

## Outgoing email

There is no mail server at the start, and everything else works without one. `/settings/mail` (right `Settings:System`) takes the server, the protection of the connection, the account and the sender. Answers go to the contact email of `/settings/company`, or to the sender without one. The password is encrypted, is never shown again, and is forgotten when the server, port, protection or username changes, so nobody can send it to another server.

- `MailOutbox.Add` writes a letter in the transaction of its reason, so a letter exists only when the change was saved. Texts and links of a letter are encrypted in the table and removed once it left.
- `MailDelivery` looks every 15 seconds and tries again after 1, 5, 30, 120 and 480 minutes. Then the letter is marked as failed, and the page has a button to try again.
- While sending is off, letters wait. Do not write another module's own way to send.

## Usage report

`/settings/usage-report` (right `Settings:System`) can agree to a short daily report about the installation. It is off, and without `UsageReport:Address` it cannot be turned on. What it holds and never holds, and what a receiver has to do: [usage-report.md](../../docs/usage-report.md).

## Invitations

`/invitations` (right `Administration:Security`) invites a person by name and email with roles. The person opens the link, chooses the username and the password, and is signed in.

- The link holds 32 random bytes. The table keeps only their SHA-256, so the link is shown once, to copy when no mail server is set.
- It works for 7 days and once. Sending again makes a new link and ends the earlier one. A withdrawn or used link gives the same answer as an unknown one.
- `AccessRules` decides which roles may be given, when the invitation is made and again when it is accepted: whoever lost a right since then no longer gives it.

## Activity of one person

`/people/{id}/activity` (right `Administration:Security`) shows the sign-ins and sessions of the last 90 days, and with `Audit:Read` also what the person changed and what was changed in the account. `PersonSession/End` ends one session or all of them by the rules of `AccessRules`, and writes it to the audit log. The page gets a hash of each session, never its id. Failed sign-ins are not kept; the log of the server says when an address was blocked for too many of them.

Two minutes before a session ends, every page says so and offers to stay signed in. `GET /account/session` tells the seconds that are left and does not count as use (`Host/Identity/SessionTime.cs`); `POST` to the same address does. After the end the page stays open with everything that was typed.

## Letters to customers

Each step of an order can tell its customer: confirmation, cancellation, shipment, delivery, a return and its decision, a refund and its completion, also for a part. `/settings/customer-notices` (right `Settings:System`) turns each on or off and changes its words in Arabic and English. All are on at first. The code is in `Modules/Sales/CustomerNotices/`.

- **Only the live server writes to customers.** `CustomerReach` is open only in the environment `Production`, and only if somebody named it: `ASPNETCORE_ENVIRONMENT=Production` has to be in the setup of the live server, because .NET takes a server without any for the live one. Everywhere else, such as on staging, a letter to a customer gets the state "held back" and its content is thrown away, also when a mail server is set and turned on. No setting opens it, and a held letter never leaves later. `CustomerNoticeTests.cs` proves it with a mail server that works.
- An order holds the email of the customer and the language of the letters. Without an email nobody is told. `/orders/{number}/messages` shows every letter of an order and its state, and changes the address, also of letters that still wait.
- `CustomerNotices.Tell(connection, kind, orderId, goods, amount)` writes the letter in the transaction of the step. The confirmation waits five minutes, so a step back takes it away again. A later step sends it at once, so that letters arrive in order. A cancelled draft tells nobody, and the reason that somebody types is never sent.
- Texts name data in braces, such as `{order}`. A name that the kind does not know is refused when saving.
- **WhatsApp and SMS** are not built. `ICustomerChannel` is where they join: a class, one line in `AdminHost.cs`, and a migration with a row for each kind. The page then shows the new channel beside email. A channel must write into an outbox and never send in the step, and on a server that is not live it is not called unless it says that its outbox holds letters back. The phone number of a customer is not stored yet.

## Notices

The bell of the header shows the newest eight, `/account/notices` all of the last 90 days, and `/account/notices/choices` lets each person choose the kinds, in the application and by email. In the application is on at first, email is off.

To send one from a module:

1. Add a line to `NoticeKinds.All` with its name, sentence, icon and the right that a reader needs.
2. Call `NoticeStore.Tell(connection, kind, userId, address, values)` for one person, or `TellEveryoneWith(connection, kind, exceptUserId, address, values)` for all active people with the right of the kind. Use the connection of the change, so a change that is undone tells nobody.

- Only the names and numbers are stored. Each reader gets the sentence in the own language.
- The same notice again takes the place of the one that was not read yet.
- Whoever lost the right of a kind no longer sees its notices.
- The number is read with each page and when the bell opens. There is no regular asking in between, because it would keep a session alive that nobody uses.

## State of the modules

After signing in people reach the dashboard, or the first page of the menu that they may open (`Host/HomeController.cs`). The page `/module-states` lists every module as ready, incomplete or not available yet, from `Host/ModuleStates.cs`. Change its line in the pull request that changes the module.

## Rules

- Rights come from roles. The role `administrator` has every right; no username is special.
- Each service states its right with `ServiceAuthorize`. A test calls every service without rights and fails when one answers.
- `AccessRules` guards every change of access: nobody changes their own, nobody touches or gives more rights than they have, and one active administrator always remains. A new service that changes access goes through it.
- A service that changes people, roles or rights also has `RequiresRecentPassword`: the person signed in or gave the password again on `/account/confirm-password` in the last 15 minutes. Otherwise it answers with the code `RequiresElevation`. A test fails when such a service lacks it.
- After an administrator sets a password, its owner can only choose a new one, change the language or sign out.
- People are switched off, never deleted.
- Times are stored as `timestamptz` in UTC.

## Tests

`LOZEMA_TEST_DATABASE` names a PostgreSQL server whose user may create databases. Each run creates its own database and removes it.

```sh
dotnet test --solution Lozema.slnx -c Release
```

## Products and orders

The tables have the fields of today's product and order pages and no others. A field that the product page marks as proposed gets a migration only after the owner confirms it. A test holds the list of columns.

| Service, under `Services/Sales/` | Right |
| --- | --- |
| `Product/List`, `Product/Retrieve`, `Category/List` | `Products:View` |
| `Product/Update`, `Product/SetStatus`, `Category/Create` | `Products:Edit`; price, cost and tax also need `Products:Price`, which brings the right to see the cost, stock and its limit `Products:Stock` |
| `Product/Create` | `Products:Edit` and `Products:Price`, because a product has a price from the start |
| `Product/ReadImport`, `Product/Import` | `Products:Edit`; the columns for prices and for stock need the same rights as on the page |
| `Product/Delete` | `Products:Delete` |
| `Order/List`, `Order/Retrieve`, `Order/CountByStatus` | `Orders:View` |
| `Order/SaveDraft` | `Orders:Edit` |
| The steps of an order, see [Stock](#stock-and-the-way-of-an-order) | `Orders:ChangeStatus`, `Orders:Cancel`, `Orders:Returns`, `Orders:ApproveReturns` |
| `OrderMoney/Preview`, `Refund/List`, `Refund/Export`, see [Money](#payments-adjustments-and-refunds) | `Orders:View` |
| `OrderMoney/Pay`, `OrderMoney/VoidPayment`, `OrderMoney/RequestRefund` | `Orders:Payments` |
| `OrderMoney/ApproveRefund`, `OrderMoney/RefuseRefund` | `Orders:ApproveRefunds` |
| `OrderMoney/CompleteRefund` | `Orders:CompleteRefunds` |

- **Whose orders.** `Orders:View` opens the orders that a person added. `Orders:Team` adds those of everybody in their active teams, `Orders:Warehouse` those that reserved, left or came back in their warehouses (chosen on the page of people), `Orders:All` every order. Of several roles the widest counts. The rule stands in `OrderAccess.cs` alone and is part of every query for people: lists, counts, sums, exports, search, the dashboard, reports, refunds, notices, tasks and each step. An order that somebody may not see is answered like one that does not exist. Whoever could see orders before migration `202612260900` keeps seeing all. Only somebody with `Orders:All` hands out `Orders:Team`, `Orders:Warehouse` or a warehouse, or puts people into a team whose members see by it.
- **What a product costs** is in lists, pages, exports and the audit log only for `Products:Cost`. A role with `Products:Price` has it already.
- **Two people, one record.** `Update` must send the `Version` that was read. When somebody saved in between, the answer is the error `ConcurrencyConflict` and nothing is saved; `Retrieve` then has `LastChangedBy` and `LastChanged`. For a product, `IgnoreConcurrencyVersion` overwrites on purpose. An order has no such way.
- **Several products at once.** `SetStatus` and `Delete` take up to 100 products. The ones that are refused come back in `Failed` with the reason, and the others are done. To undo a status change, send `Changed` back with `Status` and `WasStatus` swapped.
- **Import from Excel and CSV** (`ProductImport.cs`, `Host/Services/ImportFiles.cs`). The code of a product says which one a row means: a known code changes the product, a new one adds it. An empty cell changes nothing. The quantity counts only for a new product, as its first movement; a row with another quantity for a product that exists is refused, because the file may be older than the last sale. A check does all that the import does and takes it back, so both give the same answer. A bad row is named and left out, and the others are saved. At most 2,000 rows and 5 MB; formulas are not worked out; the file stays in the memory of the server for at most half an hour, for that person only.
- A press on an order number in `/orders` opens the order beside the list, with all its steps, and `?order=10758` in the address opens it again. Below 1200px the order takes the place of the list. The page `/orders/{number}` shows the same (`OrderView.tsx`).
- A product in an open order is not deleted. The lines of finished orders stay and lose only the link to the product.
- `Order/SaveDraft` writes a new order as a draft, or changes a draft: customer, payment and up to 100 products. The server takes the price and the tax from the product and works out the total; a product that is in the draft already keeps its price. The same `RequestId` makes one order, however often it arrives. The pages are `/orders/new` and `/orders/{number}/edit`.
- After its confirmation an order is changed only by its steps.
- `Settings/SavedView/*` keeps the views of a list. Whoever may open the list has own ones; sharing one, and changing a shared one, needs `Settings:ShareViews`.
- Customers are told by email, see [Letters to customers](#letters-to-customers).
- `Total` is what was agreed and never changes after the confirmation. What became of it stands beside it, see [Money](#payments-adjustments-and-refunds).

## Stock and the way of an order

The owner's rules of 2026-12-23. `Modules/Inventory/StockLedger.cs` is the only code that changes a quantity, and `Modules/Sales/Orders/OrderFlow.cs` has the steps.

| Step (`Services/Sales/Order/...`) | From | On hand | Reserved |
| --- | --- | --- | --- |
| `Confirm` | draft | - | plus the whole order, or nothing when something is missing |
| `StartPacking` | confirmed | - | - |
| `StepBack` | confirmed, processing; nothing shipped, cancelled or paid yet | - | back to a draft: minus what was reserved |
| `Ship`, all or a part, from one warehouse | processing | minus | minus |
| `Deliver`, one shipment | processing, shipped | - | - |
| `Cancel`, all or a part of what has not left | draft, confirmed, processing | - | minus |
| `ExpectReturn`, `ReceiveReturn`, `InspectReturn`, `RefuseReturn` | something was shipped | - | - |
| `ApproveReturn` | the return was inspected | plus what can be sold again; the damaged part goes into quarantine | - |

- **Available = on hand - reserved**, for each product in each warehouse. The database itself refuses a row where on hand is below reserved or below zero. There is no switch that allows it.
- **Which warehouse.** One that has the whole line is taken before two, and the default one before the others.
- **At the same moment.** A step locks the order and then the quantities in the order of their numbers, so two people wait for each other and never block each other.
- **Twice.** Every step and every change by hand carries a `RequestId`. The same one again changes nothing and answers with the present state; with other content it is refused.
- **The ledger.** Every change is a row of `StockMovements` with both quantities after it, the order, the person and the reason. The database refuses to change or delete one. The sum of a product's movements is its stock, and tests hold that.
- **By hand** (`Services/Inventory/Stock/Receive`, `Count`, `Transfer`; right `Products:Stock`): counting needs a reason and the quantity that the person saw. The stock is not a field of the product any more; only a new product brings an `OpeningStock`.
- **Quarantine.** `WarehouseStock.Quarantined` holds the damaged goods of approved returns. They are no part of on hand. `Restore` brings them back into the stock, `Scrap` takes them out of the house; both need a reason and the right `Products:Stock`.

**Low stock.** When a confirmed order, a count or a shipment takes a product to its limit, everybody with `Products:Stock` gets one notice, as far as they want it. A transfer between warehouses does not count.

**A database from before** (migration `202612240200`): the stock of each product goes to the new main warehouse. Orders in preparation reserve what they need, the oldest first, as far as the stock reaches; the page of an order that lacks something says so and offers to reserve the rest. Shipped and finished orders get their shipment without a movement, because their goods had left before. Orders that were "new" are drafts now. The old column `Products.Stock` stays, unread, and `Down` writes the quantities back into it.

## Payments, adjustments and refunds

The owner's rules of 2026-12-23 stand in [order-rules.md](../../docs/development/order-rules.md). `Modules/Sales/Orders/OrderMoney.cs` is the only code that works out what changes. Nothing here talks to a bank or a payment service, on any server: a payment and a refund are facts that a person records.

- **The amounts.** Adjusted total = `Orders.Total` minus every row of `OrderAdjustments`. Outstanding = adjusted total minus payments, plus the refunds that are requested, approved or completed. The database refuses to change the amounts of an order after its confirmation.
- **Every cent once.** The part of the discount and of the tax is worked out from all units that are gone so far, minus what was adjusted before. So several partial returns add up to exactly the whole line. Quantities, not amounts, are what a person enters.
- **A refund request** comes by itself when a cancellation or an approved return leaves more paid than the adjusted total. What was not paid yet is taken off first. After a refusal the money is still owed, and `RequestRefund` asks again, for at most that amount.
- **The way of a refund:** `requested`, `approved`, `completed`, or `refused` before it is completed. Completing needs the way of paying, the day and a reference, such as the number of the transfer or of the receipt.
- **Two people at once, or twice.** All steps lock the order and use its `Version` and `RequestId`, like the other steps. In the database, a trigger adds up the refunds of an order and refuses one that would give back more than is owed, or more than was paid. Another refuses to adjust a line for more than was ordered.
- **History.** Payments, adjustments and the steps of refunds are only added. A payment recorded by mistake gets a second line with the opposite amount.
- `Preview` says what a cancellation or a return would change, with the same code as the step itself.

| Setting (`/settings`) | Default | Other way |
| --- | --- | --- |
| Shipping | Paid back only when the whole order is cancelled before anything is shipped | Also when all of it comes back, or in proportion |
| Damaged returns | Paid back | Only what can be sold again counts |
| Second person | Whoever caused the refund does not approve it | The same person may |

**A database from before** (migration `202612240710`): totals stay as they are. An order of which something was cancelled or returned gets one adjustment for it. Payments were not kept before, so old orders have none and show their amount as outstanding. The tax of a line is filled in where the rates of today give exactly the stored total; elsewhere the difference between the total and the lines is spread over the lines.

## Dashboard

Each part has its own service, so one can fail, or be refused, without the others. The latest orders and the products low in stock are the ordinary lists.

| Service, under `Services/Dashboard/` | Right | Answer |
| --- | --- | --- |
| `Sales` | `Orders:View` | Orders, total with tax and average, for the period and the one before, and the points of the chart |
| `TopCategories` | `Orders:View` and `Products:View` | The six categories that sold most, before tax. Lines of deleted products are left out |
| `Progress` | `Orders:View` | How many orders of the period were placed, confirmed, packed, shipped and delivered. An order that has gone further counts for every step before |
| `Restock` | `Products:View` | Products on sale, and how many of them are out of stock or below their limit |

- `Days` is 7, 30, 90 or 365, and the period ends today. A year is this month and the eleven before it, so its bars add up to its total.
- `TimeZone` is required, such as `Asia/Riyadh`: it decides when a day begins. `Start` and `End` in the answer open the list of orders with the same period.
- Cancelled orders are not counted.

## Reports

`/reports` adds up the stored orders for the days that the reader chooses. The database makes the sums and the page only arranges them (`PivotTable`), so another arrangement needs no new answer.

| Service, under `Services/Reports/` | Right | A row of the answer |
| --- | --- | --- |
| `Orders` | `Orders:View` | A day, a status and a way of paying: how many orders, and their total with tax |
| `Products` | `Orders:View` and `Products:View` | A month and a product with its category: how often, how many and the amount before tax. Deleted products are one row |

- `From` and `To` are days of the reader and both belong to the report. `TimeZone` is required. Cancelled orders are counted only with `WithCancelled`.
- More than 20,000 rows are refused, and never cut off without a word.
- The report, its period and its arrangement stand in the address and can be saved as a view. A period such as "last 90 days" moves on with the days.
- The page writes the CSV file itself. It holds only sums and names no customer, so unlike the export of a list it is not in the audit log.

## Scheduled jobs

A job is a class with `IJob` in `Host/Jobs/`, registered with `AddSingleton<IJob, …>`: a key, texts, how often, and `RunAsync`, which returns how many records it handled. `JobRunner` looks once a minute, starts what is due and writes every run to `JobRuns`. `/jobs` shows them.

- Only one server runs a job at a time. The lock belongs to a connection of the database, so it goes away when a server stops, and the run is then shown as interrupted. A job must do no harm when it runs again.
- A job that fails is tried again at its next time. The page shows the message of the error to whoever has `Jobs:View`; starting a job needs `Jobs:Run`.
- The latest 100 runs of each job are kept.
- `Jobs:Enabled` set to `false` stops this server from starting jobs by itself. A person can still start one.

## Dashboard

The dashboard is a row of parts, each with a width in quarters of the page. A new part needs three lines: its key and widths in `board.ts`, its right in `DashboardBoards.cs`, and how it looks in `OnePart` of `DashboardPage.tsx`. A part loads and fails alone. The server stores what a person arranged and leaves out a part whose right is gone; without an own arrangement everyone has the standard one.

The parts "Progress of orders" and "Products with enough stock" are not in the standard arrangement; a person adds them. The list of products to restock measures what is available against the alert limit of each product. The dial of enough stock has no colors for good and bad, because nobody has said how many products are too few.

## Filters in the headers of a list

`ListColumnFilters` in `Modules/Shared/tools.tsx` puts a filter into the header of each column of numbers, dates or choices. It writes its condition into the search field, so the address and saved views keep it like a typed one. Columns of text have none, because the search field finds text and a title needs the room at 1280 pixels. A phone shows cards without headers, and the list of stock movements has too many columns: there conditions are typed. A list that wants them passes its grid (`ListGrid`), its fields and what is asked; a column whose field has another name than its condition says so in `conditionOf`.
