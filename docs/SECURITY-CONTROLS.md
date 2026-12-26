# Security controls and their proof

The 20 controls of [security-plan.md](../study/v1/results/security-plan.md), checked on 2026-12-23. Every test named here runs on each pull request. Tests without a folder are in `tests/dotnet/Lozema.Admin.Tests/`.

These are automated checks by the people who built the application. They are not an independent penetration test, which is still to do before a public release with real data. The comparison with OWASP ASVS level 2, with every open point, is in [SECURITY-REVIEW.md](SECURITY-REVIEW.md).

| ID | Control | State | Proof |
| --- | --- | --- | --- |
| SEC-01 | Password hashing | Proven | PBKDF2 with SHA-512 and 220,000 rounds, set in `appsettings.json`. The stored format is read back in `DatabaseTests.Passwords_are_stored_as_slow_hashes`. `SecurityLogTests`: common passwords and those made of the username are refused, any script and any signs are taken |
| SEC-02 | Limits on sign-in attempts | Proven | `AccessTests`: many wrong tries block the right password too; a wrong name and a wrong password get the same answer. `AccountTests`: guessing the current password and many requests from one address are limited. `SecurityLogTests`: wrong tries and refused requests are in the log, without what was typed |
| SEC-03 | Second factor | Proven | `SecondFactorTests`: a code works once, also when sent many times at once; late codes and codes of others fail; nothing readable is stored. `SystemSettingsTests`: on a real installation an administrator sets it up before anything else opens. Passkeys are a later topic |
| SEC-04 | Sessions | Proven | `AccountTests`: a copied cookie fails after signing out; a new password ends the other sessions; one, all others or all sessions can be ended. `SystemSettingsTests`: length without use. `HostingTests`: cookie flags |
| SEC-05 | Permission on every request | Proven | `AccessTests.Every_service_refuses_people_without_rights` and `SecurityTests.Every_page_refuses_visitors_and_people_without_rights` ask every address of the application |
| SEC-06 | Check of each record | Proven for what exists | `AccessRulesTests`, `AccountTests` (session of another person), `SavedViewTests`. `OrderScopeTests`: own orders, those of the team, of the warehouse or all, asked through every list, sum, export, search, report, page and step. `ProductCostTests`: the cost needs its own right, also in exports and the audit log. The application has no tenants, and products belong to nobody in particular |
| SEC-07 | Limits on granting rights | Proven | `AccessRulesTests`: nobody changes their own access or gives more than they have (`OrderScopeTests` for the orders of teams and warehouses); one active administrator always remains, also when two are switched off at once |
| SEC-08 | Requests from other sites | Proven | `SecurityTests.Every_form_and_service_refuses_a_request_without_the_token` |
| SEC-09 | Output encoding and cleaning | Proven for plain text and for the cleaner | `tests/app/security.test.ts` stores a script as the name of a category, product, role, person, view and customer, then opens every page in both languages. Formatted text is cleaned on the server before it is stored: `Host/Services/RichText.cs`, tested with script samples in `TaskTests.cs`. No page shows such a text yet |
| SEC-10 | Content Security Policy | Proven | The same test: no page breaks the policy, and a script written into the page is stopped |
| SEC-11 | Safe queries | Proven | `SecurityTests.Every_list_treats_hostile_input_as_text`: search, sort, filter and column names of every list; PostgreSQL never complains about a statement. An unknown name can be answered with a general error (500) that shows no details |
| SEC-12 | Upload checks | Proven | `PictureTests`, `ImportTests`: recognized by content, everything else and cut-off files refused, limits on size, download needs the right. No virus scan: only pictures and lists of products are accepted. A list (Excel or CSV) is read once for its values and never kept |
| SEC-13 | Exports | Proven | `ExportTests`: same rows and rights as the screen, formulas stay text in Excel and CSV, an entry in the audit log |
| SEC-14 | Audit log | Proven | `AuditTests`: written with the change or not at all, secrets never, entries cannot be changed or deleted. `tests/app/audit.test.ts`: the page shows what is stored |
| SEC-15 | Password again | Proven | `PasswordAgainTests`: every service that changes access asks for it |
| SEC-16 | Secrets | Proven | The job "Secrets and known vulnerabilities" reads every commit |
| SEC-17 | Error pages | Proven | `HostingTests.An_error_shows_a_reference_and_no_details` |
| SEC-18 | Dependencies | Proven, weekly run waits | Fixed versions, license list, and a stop on a known serious problem at each change. The weekly run is written, but GitHub starts it only from `main` |
| SEC-19 | Transport | Proven in the application | `HostingTests` (headers), `SecurityTests.A_real_address_is_only_served_over_https`. The certificate and Nginx belong to the server |
| SEC-20 | Return address after sign-in | Proven | `AccessTests.Sign_in_never_leads_to_another_site`, `PasswordAgainTests.Confirming_never_leads_to_another_site` |

## Still open before a public release

- An independent penetration test (its cost is the owner's decision).
- The open points of the comparison with ASVS level 2: [SECURITY-REVIEW.md](SECURITY-REVIEW.md#open-points).
- Encrypted backups on a real server. The program for it exists and is tried on every change, restore included: [staging.md](development/staging.md#encrypted-copies). The owner makes the key and chooses the place outside of the server.
