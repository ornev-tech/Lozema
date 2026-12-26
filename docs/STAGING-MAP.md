# All pages of the application

Every page at https://staging.lozema.com, which asks for the password of the server first and then for the sign-in of the application. A test fails when a page is missing here (`StagingMapTests.cs`).

**The right** says who may open a page. The invented people of the examples are `demo-manager`, `demo-editor` and `demo-viewer`; they exist on staging after the invented data is added ([OWNER-BLOCKERS.md](OWNER-BLOCKERS.md)). An administrator opens everything.

The component library and the theme editor stand beside the application, behind the same password of the server and without a sign-in. The side menu leads to both, on this server only:

- [Component library, Arabic](https://staging.lozema.com/library/ar/index.html) and [English](https://staging.lozema.com/library/en/index.html): every component with its states, its code and its tests
- [Theme editor, Arabic](https://staging.lozema.com/library/ar/theme-editor.html) and [English](https://staging.lozema.com/library/en/theme-editor.html)

| Page | Address | The right | What to look at |
| --- | --- | --- | --- |
| Sign in | [/account/sign-in](https://staging.lozema.com/account/sign-in) | Everyone | Both languages, a wrong password |
| Second step | [/account/second-step](https://staging.lozema.com/account/second-step) | After the password | Opens only for a person who turned it on |
| After signing in | [/](https://staging.lozema.com/) | Signed in | Leads to the dashboard, or to the first page that the person may open |
| Dashboard | [/dashboard](https://staging.lozema.com/dashboard) | Orders or products | Four periods, a figure opens its orders |
| Products | [/products](https://staging.lozema.com/products) | `Products:View` | Search with conditions, views, several at once, import, export |
| New product | [/products/new](https://staging.lozema.com/products/new) | Edit and price | Errors, saving, both layouts |
| Product | [/products/1](https://staging.lozema.com/products/1) | `Products:Edit` | Tabbed and Classic layout, pictures, stock, history |
| Picture of a product | /products/{product}/pictures/{picture} | `Products:View` | A file, opened by the product page |
| Categories | [/categories](https://staging.lozema.com/categories) | `Products:View` | A tree that is searched and sorted in the page, moving a category with those below it |
| Orders | [/orders](https://staging.lozema.com/orders) | `Orders:View` | Status tabs, groups, sum, unfolding a row |
| Order | [/orders/10241](https://staging.lozema.com/orders/10241) | `Orders:View` | Reserving, shipping, cancelling and returning, also in parts |
| Messages to the customer of an order | [/orders/10241/messages](https://staging.lozema.com/orders/10241/messages) | `Orders:View` | Email and language of the customer, each letter and its state. On staging every letter is held back |
| New order | [/orders/new](https://staging.lozema.com/orders/new) | `Orders:Edit` | Choosing products, quantities, sums; it is saved as a draft |
| Draft of an order | /orders/{order}/edit | `Orders:Edit` | Only a new order can be changed |
| Task overview | [/tasks](https://staging.lozema.com/tasks) | `Tasks:View` | Six numbers that open the list they count, what is due next, the latest changes, open projects with their progress |
| My tasks | [/tasks/mine](https://staging.lozema.com/tasks/mine) | `Tasks:View` | What is assigned to the person by day, other views, own order, several at once, completing with undo |
| Task | /tasks/{id} | `Tasks:View` and the task itself | All fields, activity and related records, both layouts, a warning when somebody else saved first |
| Refund requests | [/refunds](https://staging.lozema.com/refunds) | Payments, approving or paying out refunds | Approving, refusing and writing down a payment; no money moves |
| Movements of stock | [/stock-movements](https://staging.lozema.com/stock-movements) | `Inventory:View` | The ledger, with filters and export |
| Warehouses | [/warehouses](https://staging.lozema.com/warehouses) | `Inventory:View` | Quantities per warehouse |
| Sample for the import | /products/import-sample | `Products:Edit` | A file, opened by the import on the products page |
| Reports | [/reports](https://staging.lozema.com/reports) | `Orders:View` | Pivot table over the stored orders, export |
| People | [/people](https://staging.lozema.com/people) | Administration | Adding, rights, switching off |
| Activity of a person | [/people/1/activity](https://staging.lozema.com/people/1/activity) | Administration | Sign-ins, sessions and changes |
| Invitations | [/invitations](https://staging.lozema.com/invitations) | Administration | Inviting, copying the link, taking back |
| Accept an invitation | [/account/invitation](https://staging.lozema.com/account/invitation) | Everyone with a link | Without a valid link it says so |
| Roles and rights | [/roles](https://staging.lozema.com/roles) | Administration | Rights of a role |
| Languages and texts | [/texts](https://staging.lozema.com/texts) | Translate | Missing texts, a changed text |
| System settings | [/settings](https://staging.lozema.com/settings) | Settings | Length of a session, second step for everyone |
| State of the modules | [/module-states](https://staging.lozema.com/module-states) | Settings | What is ready, incomplete or not available yet |
| Background jobs | [/jobs](https://staging.lozema.com/jobs) | Jobs | Three real jobs, their runs, starting one by hand |
| Company details | [/settings/company](https://staging.lozema.com/settings/company) | Settings | Names, email for answers, a wrong address |
| Mail server | [/settings/mail](https://staging.lozema.com/settings/mail) | Settings | Server, test letter, letters that wait |
| Mail server, after a button | /settings/mail/test | Settings | Leads back to the page above |
| Mail server, after a button | /settings/mail/again | Settings | Leads back to the page above |
| Customer notifications | [/settings/customer-notices](https://staging.lozema.com/settings/customer-notices) | Settings | Which steps of an order the customer is told about |
| Text of a customer notification | /settings/customer-notices/{event}/{channel} | Settings | Arabic and English text, what it can name, a preview |
| Usage report | [/settings/usage-report](https://staging.lozema.com/settings/usage-report) | Settings | The most that a report can hold. No receiver is set there, so nobody can agree and nothing is sent |
| Add-on modules | [/modules](https://staging.lozema.com/modules) | `Modules:Manage` | Adding a package, installing, turning on and off, removing, new versions, the way back, the history, what a module can reach, its activity and the emergency stop. Needs the key of a publisher in the settings |
| Page of a module | /m/{module}/{page} | A right of the module | Only when a module is installed |
| Page of a closed module, inside its frame | /m/{module}/frame/{kind}/{name} | A right of the module | Opened by itself it leads to the page |
| Parts of modules | /m/parts/{place} | Signed in | Asked for by the dashboard, products and orders |
| Files of a module | /m/{module}/files/{version}/{path} | Everyone | Scripts, styles and pictures, nothing secret |
| Audit log | [/audit](https://staging.lozema.com/audit) | Audit log | Old and new value (F-002), chart by day, export |
| Audit log retention | [/audit/retention](https://staging.lozema.com/audit/retention) | Audit log and `Audit:Retention` | Period, holds, what stands in the archive |
| Name and email | [/account/profile](https://staging.lozema.com/account/profile) | Signed in | |
| Notices | [/account/notices](https://staging.lozema.com/account/notices) | Signed in | What the bell holds, which kinds arrive |
| Newest notices | /account/notices/latest | Signed in | A part for the bell, not a page |
| Which notices arrive | [/account/notices/choices](https://staging.lozema.com/account/notices/choices) | Signed in | Each kind in the application and by email |
| Appearance | [/account/appearance](https://staging.lozema.com/account/appearance) | Signed in | Six themes, table density, layout of records |
| Where you are signed in | [/account/sessions](https://staging.lozema.com/account/sessions) | Signed in | Ending other sessions |
| Two-step sign-in | [/account/second-factor](https://staging.lozema.com/account/second-factor) | Signed in | Code for the application, recovery codes |
| Change password | [/account/password](https://staging.lozema.com/account/password) | Signed in | |
| Password again | [/account/confirm-password](https://staging.lozema.com/account/confirm-password) | Signed in | Asked before a change of rights |
| File of a task | /tasks/files/{fileId} | Whoever sees the task | Saves the file. Only a link inside a task |
| Picture or PDF of a task | /tasks/files/{fileId}/view | Whoever sees the task | Shows it in the browser |
| Quick search | /search | Signed in | An answer for the search in the header (Ctrl K), not a page |
