# The usage report

An installation can send a short report once a day, so that whoever develops the system knows how many installations there are and which versions they use. **It is off, and it stays off until an administrator agrees.** The application works the same without it, and never waits for it.

## What leaves the server

This is the whole report. The page `/settings/usage-report` shows the next one, letter for letter, and before a consent the most that it could hold.

```json
{
  "kind": "lozema-usage-1",
  "installation": "0f8fad5b-d9cb-469f-a165-70867728950e",
  "version": "0.1.0",
  "accounts": { "day": 12, "month": 48 },
  "modules": [{ "id": "example.announcements", "version": "1.0.0" }],
  "country": "SA"
}
```

| Field | Meaning |
| --- | --- |
| `kind` | The content of the report. More or other fields get a new name, and every administrator is asked again |
| `installation` | A random number, made at the consent and forgotten when it ends. It is not made from anything about the server |
| `version` | The version of the application |
| `accounts` | How many accounts were used in the last 24 hours and in the last 30 days. Accounts are people, `installation` is a server: never add them up or show one as the other |
| `modules` | The running modules. Only if the administrator chose it, because the name of an own module can point to a company |
| `country` | Two letters that the administrator typed. Nobody guesses it from the address |

Never in it: names, email addresses, the name of the company, addresses of visitors, orders, products, or any other record. The receiver sees the IP address of the server, as with every connection, and the page says so.

## Consent

- The right `Settings:System` and the password are needed. The audit log keeps who agreed to what, and who withdrew it.
- A consent holds for one receiver and one `kind`. When either changes, sending stops until somebody agrees again.
- Withdrawing works at once. The page then shows the number of the earlier reports one last time, for whoever wants the receiver to delete them. It is not kept anywhere, and the audit log only notes that it changed. A new consent gets a new number.

## Settings

| Setting | Meaning |
| --- | --- |
| `UsageReport:Address` | Where the reports go. It begins with `https://`; `http://` is taken only on the same machine. **Empty at the start**, and then the page offers no consent and the job does not run |

The job "Usage report" on `/jobs` sends it. A failed report is not kept or sent later: the next one leaves a day after. The reason stands on the page. To stop everything without the page, empty the address and restart.

## For a receiver

A receiver takes a `POST` with `application/json` and answers with any 2xx. Its answer is not read, a redirect is not followed, and nothing it says can change an installation.

- Ask for no credentials. They would say whose report it is. For the same reason the application sends no token here, not even to a host that gets one for updates.
- Treat every report as a claim: anyone can send one. It is not signed and proves no license.
- The first and last activity of an installation are the days of its first and last report. An installation without a report for 30 days may have ended, or only withdrawn.
- Only installations that agreed are counted, so every number is "of those that take part".
- Do not keep the IP address with the report, and delete the reports of a number when somebody asks for it.

Lozema has no receiver. Its address would have a version in its path, and it is a setting of the server: see [the architecture](../study/v1/results/architecture-proposal.md#adr-16-one-project-and-its-meeting-points).

## Recover

The migration `202612240540` adds the table `UsageReport` with one row and touches nothing else. Going back to an older version leaves the table unused.

Tests: `tests/dotnet/Lozema.Admin.Tests/UsageReportTests.cs` and `tests/app/usage-report.test.ts`.
