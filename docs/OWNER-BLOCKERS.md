# What only the owner can do

One place for everything that waits for the owner. Work goes on around each line. Choices about the look are in [PENDING-OWNER-VISUAL-REVIEW.md](PENDING-OWNER-VISUAL-REVIEW.md).

| Needed | Without it | What goes on meanwhile |
| --- | --- | --- |
| Staging: the output of the read-only server commands | Nobody has confirmed the way from Nginx to the application | Every push to `develop` with green checks is deployed |
| Staging: a short password for the quick sign-in, as the secret `STAGING_QUICK_PASSWORD` on GitHub ([staging.md](development/staging.md#the-quick-sign-in)) | Only the sign-in page can be opened on staging | The same pages are tested on PostgreSQL 18 in CI |
| Staging: the invented data, when the owner allows it, on the server as `root`: `sudo -iu lozema-staging bash -c 'cd ~/lozema/current && set -a && . ~/lozema/config/app.env && ./Lozema.Admin demo-data'`. It prints a new password once for the three test people; it belongs in a password manager, never in a chat | The lists are empty | The same pages are tested on PostgreSQL 18 in CI |
| A virus scanner on staging: whether the free ClamAV may be installed there (about 1.5 GB of memory), then `Lozema_Files__Scanner` is its address | Tasks take pictures only, no PDF, Office or other files | The conversation with the scanner is tested in CI against a stand-in, never with ClamAV itself |
| A mail server for sending | Invitations and the reset of a forgotten password cannot be sent | Outbox, settings and a link to copy |
| What customers are told at first | Every notification about an order is on, and each can be turned off on `/settings/customer-notices`. Letters leave only from the live server, once a mail server is set and the order holds an email | Nothing waits for this |
| Whether a draft order is counted as a sale | It is not: the dashboard and the reports count an order from its confirmation on, because a draft reserves nothing either | Nothing waits for this |
| Refunds: whether the careful defaults fit. Shipping is paid back only when the whole order is cancelled before anything is shipped; an approved return is paid back even when it is damaged; another person than the one who caused a refund approves it | The defaults apply. All three are changed in the system settings | Nothing waits for this |
| Refunds: who counts as having caused one, and when an order is fixed | Whoever cancelled or approved the return may not approve the refund; whoever only registered or inspected the return may. A confirmed order can go back to draft and be changed until its first payment, shipment or cancellation, and from then on its original amount stays | Nothing waits for this |
| Refunds: payments of orders from before 2026-12-24 | They were not kept, so such an order shows its amount as outstanding until somebody records the payment | Nothing waits for this |
| Reports: whether sales are counted before or after cancellations and returns | The dashboard and the reports count the agreed total, without cancelled orders, as before | Nothing waits for this |
| Encrypted copies of the database: a key that only the owner holds, and a place outside of the server ([staging.md](development/staging.md#encrypted-copies)) | The server keeps only the copies of its last 14 deployments, on the same disk | Making, trying and opening such copies is tested on every change |
| Which proposed product fields are real (`study/v1/pilot-product-page/docs/REPORT.md`) | They stay out of the database | The 12 confirmed fields work |
| F-002 confirmed on stored entries | It blocks the Design Freeze | Automatic proof with stored entries |
| People with real phones, Safari on a Mac, NVDA, VoiceOver and TalkBack | QA-02.1 stays open | Firefox and WebKit are tested automatically |
| Publishing the component library site to everyone | It stands on the private staging server only | The site grows with each component |
| Whether the grid work is offered to the Serenity project <!-- dependency-note --> | Nothing is sent | - |
| Releasing the packages: the first version, and when ([packages.md](development/packages.md#when-the-owner-decides-to-release)) | `"private": true` stays, so npm refuses to publish them | They are made as files and tried in an application outside on every change |
| An independent penetration test: yes or no, and its cost | It is recommended before a public release with real data | The 20 controls are tested on every change: [SECURITY-CONTROLS.md](SECURITY-CONTROLS.md) |
| Merging `develop` into `main`, the Design Freeze, every release | QA-04.1 stays closed | - |
| The public key of a publisher in the settings of staging (`Modules:TrustedPublishers`, or `Modules:IsolatedPublishers` for modules in a closed process, then with `Modules:Isolation:MostProcesses` 2) | No module can be installed on staging, and nobody has tried there whether a closed one runs | The whole way is tested in CI with keys made for the test |
| An address with HTTPS that takes usage reports (`UsageReport:Address`), who keeps them and for how long, and a privacy notice that says so | No report can be sent, and no page offers it | Tested in CI with a receiver of the test |
| A place with HTTPS for the list of releases of Lozema, and a key to sign it that only the owner holds (`lozema-module keys lozema`, never in the repository or in a chat) | No server can find a new version of Lozema by itself | Staging gets every version from `develop`; the way over a signed list is tested in CI |
