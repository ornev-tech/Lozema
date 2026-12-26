# Comparison with OWASP ASVS 5.0, level 2

Made on 2026-12-24 for the admin application (`examples/Lozema.Admin`, `src/Lozema.AspNetCore`, `src/Lozema.Modules.Hosting`) with the list of [ASVS 5.0.0](https://github.com/OWASP/ASVS), all 253 requirements of levels 1 and 2. **The people who built the application read their own code.** This is not an independent review, not a penetration test and no certificate. Nothing was tried on the staging server, whose Nginx and certificate only its administrator sees.

"Met" means: found in the code, and mostly held by a test of [SECURITY-CONTROLS.md](SECURITY-CONTROLS.md). A number in the last column is a requirement that is not fully met; [Open points](#open-points) explains each one.

## Result

| Chapter | Result | Not fully met |
| --- | --- | --- |
| V1 Encoding | Met. Queries take parameters, pages write text as text, formulas in exports stay text, no command, LDAP, XPath, LaTeX or template is built from input. Letters are written with MimeKit | - |
| V2 Validation and business rules | Met for what is documented: [order-rules.md](development/order-rules.md), stock with locks and one transaction for each step, repeated requests are recognized | 2.1.1 |
| V3 Browser | Met. Content Security Policy, `nosniff`, HSTS of a year, tokens on every form and service, no CORS, no `postMessage` from other sites | 3.3.1 and 3.3.3 for two cookies, 3.5.4 |
| V4 Services | Met. No GraphQL and no WebSocket | 4.1.2 |
| V5 Files | Met. Kind by content, sizes before and after unpacking, names made by the server, pictures only for people with the right | 5.4.3 |
| V6 Sign-in | Met with the second step switched on for everyone. Administrators need it from the start on a real installation. No SMS, no other identity provider | 6.3.3 |
| V7 Sessions | Met. See the rules below | 7.2.4 |
| V8 Rights | Met. No tenants. The rights and what they open are in the code of each module and on the page of roles | 8.1.2 |
| V9 Tokens that carry their content | Met. Only the cookie of the framework, protected with the keys of the server, and signed releases and modules | - |
| V10 OAuth, V17 WebRTC | Not used | - |
| V11 Cryptography | Met. Only .NET and OpenSSL: AES with HMAC or GCM, SHA-256 and SHA-512, PBKDF2, random numbers of the system | - |
| V12 Transport | Met in the application. TLS versions and ciphers belong to Nginx and were not measured | 12.1.1, 12.1.2, 12.3.1 |
| V13 Configuration | Met. Two database users possible, no default passwords, no server name, no debug pages outside development | 13.3.1 |
| V14 Data | Met. Pages are never kept by the browser, its storage holds only choices of look | - |
| V15 Code and dependencies | Fixed versions, licenses and known vulnerabilities at every change, only fields of the row can be written | 15.1.1, 15.1.2 |
| V16 Logs and errors | Met since this review. See the list below | 16.4.3 |

## Repaired in this review

| Requirement | Before | Now |
| --- | --- | --- |
| 3.3.1, 3.3.3 | Cookies of session, second step and form token without a protecting name | `__Host-` in front: a browser takes them only over HTTPS and from this host |
| 3.4.1 | HSTS of 30 days | A year. Addresses below join with `Hsts:IncludeSubDomains` |
| 2.4.1, 15.2.2 | A person could export without end | 20 exports in a minute |
| 2.4.1, 15.2.2 | A list had no limit in time, and without a number of rows it answered with all of them | 1,000 rows and 15 seconds at most, 20,000 rows and 30 seconds for an export (`LightnessTests.cs`) |
| 8.2.2 | Whoever could see orders saw all of them, and whoever saw products saw their cost | Rights for the own orders, those of the team, of the warehouse and all (`OrderScopeTests.cs`), and one for the cost (`ProductCostTests.cs`) |
| 5.2.3 | Unpacked size limited, number of parts not | At most 1,000 parts in an Excel file |
| 6.2.4, 6.2.11, 6.2.12 | Only the length was checked | 20,000 common passwords, the username and the name of the application are refused |
| 6.2.5 | Small, capital, digit and sign were required, though the page said "12 characters or more". An Arabic password was refused | Any signs in any script, 12 to 256 long |
| 6.5.2 | Recovery codes with 80 bits | 120 bits. Codes that people already have keep working |
| 16.3.1, 16.3.2 | Only a blocked sign-in was in the log | Every wrong password, wrong code, missing right, missing token and too many tries |

## Open points

| Requirement | What is missing | Who |
| --- | --- | --- |
| 2.1.1, 8.1.2 | The rules for single fields are in the code and in the messages of the pages, not in one document | Development, with the documentation of the modules |
| 3.3.1, 3.3.3 | The language and the copy of the form token that scripts read (`CSRF-TOKEN`) have no `__Host-` in front. The first is no secret, the second is worth nothing without its protected partner; its name belongs to the framework | Accepted |
| 3.5.4 | The Component Library stands under the same address as the application, only on staging | Accepted for staging |
| 4.1.2 | Services move from HTTP to HTTPS like pages do. The cookies are never sent over HTTP | Accepted |
| 5.4.3 | No server has a virus scanner yet. Pictures are checked by content, and a list is read once and not kept. Files of tasks go through `IFileScanner` (ClamAV), and everything but a picture is refused without one | The scanner belongs to the server; each further module with attachments asks the same `IFileScanner` |
| 6.3.3 | Administrators need the second step from the start on a real installation. For everybody else it is their own choice until an administrator turns it on in the system settings | The administrator, before real data |
| 7.2.4 | Giving the password again marks the session on the server and keeps its number. Signing in always makes a new one | Accepted |
| 12.1.1, 12.1.2 | TLS versions and ciphers of Nginx | The administrator of the server |
| 12.3.1 | The database is reached without TLS, because it only listens on the same machine. With a database on another one, `SSL Mode=VerifyFull` belongs into the connection. Mail without TLS can be chosen, and then no password is sent | The administrator of the server |
| 13.3.1 | Passwords come from a file that only the service can read. There is no vault | The owner, for production |
| 15.1.1 | A time in which a known vulnerability must be repaired. Proposal: critical 2 days, high 7, others 30 | The owner decides |
| 15.1.2 | Names and versions are in the lock files, and licenses in [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md). `pnpm sbom` writes the list in a standard form (CycloneDX 1.6), and every build keeps it. It is added to the first release | Release |
| 16.4.3 | The log stays on the server that writes it | The owner, for production |

## Rules that ASVS wants written down

### Signing in

- A name and an address together have 10 wrong tries, and then even the right password is refused for a while. The name alone has a higher limit, whatever the address is. The answer is always the same. `AccountRateLimit` in `appsettings.json` also limits every form of the account by address, 20 requests.
- Words that a password must not stand on: the username and "Lozema". 8 signs must be left without them, and 5 of all signs must differ.
- There are three ways in: password (with the second step), the link of an invitation (once, within 7 days; the server keeps only its SHA-256) and the command on the server for the first administrator. Whoever loses the second step uses a recovery code, or another administrator turns it off after making sure who asks.

### Sessions

- A session ends after the time without use in the system settings, and after 12 hours in any case. It is kept on the server, so an ended one is over at the next request.
- One person may have any number of sessions, sees them all and can end them. A new password ends the others, and so does a changed second step. A person who is switched off loses all. Administrators see the sessions of a person on the page of their activity and can end one or all.
- Changing people, roles or rights needs the password again after 15 minutes.

### Keys and secrets

| What | Where | When it is lost or seen |
| --- | --- | --- |
| Keys of cookies, second steps and the mail password | `DataProtection:FolderPath`, renewed by .NET every 90 days | Lost: everybody signs in again, second steps only with recovery codes, the mail password is typed again. Seen: empty the folder |
| Passwords of the database users | Environment file of the service | Change them in PostgreSQL and in the file |
| Key of the encrypted copies | Only with the owner; the server has the public part | Lost: those copies cannot be opened. Seen: make a new key and new copies |
| Keys of publishers of modules and releases | Only with the publisher; the server has the public part | Take the public key out of the settings |

### Outgoing connections

| To | When | Limit |
| --- | --- | --- |
| The mail server of the settings | A letter is due | Certificate checked. Letters to customers only from the live server |
| The list of releases and the signed configuration (`https` only) | Once a day and every 15 minutes, when they are set | Signature checked, 5 minutes |
| The receiver of the usage report | When the owner of the installation agreed | Follows no redirect, 30 seconds |
| Hosts that a module names | When an administrator allowed them for that module | Only those, `https` only |

### Data

| Kind | Examples | Rule |
| --- | --- | --- |
| Secret | Passwords, codes, keys, tokens | Hashed or encrypted, never in the audit log, in the log of the server or in an export |
| Personal | Names, email and network addresses, sessions | Only with the right for it. Sessions 90 days, audit log five years. The log of the server has numbers of people and network addresses, not names. The reason that a mail server gives for a refused letter can hold an email address |
| Business | Orders, products, stock | Only with the right of the module, changes in the audit log |
| Open | Texts and look of the sign-in page | Everybody |

### What is logged

| Where | What | Kept |
| --- | --- | --- |
| Log of the server (journal of systemd, with time and time zone) | Refused passwords and codes, refused requests, blocked sign-ins, changes of accounts and roles, failed jobs and letters, unexpected errors with their reference | As the journal of the server is set |
| Table `Sessions` | Each successful sign-in: person, way, time, address, browser, and how it ended | 90 days |
| Table of the audit log | Each change of data with old and new value, and each export | Five years, see the system settings |

The log of the server never holds what somebody typed as a name or password, and addresses of pages stand in it without what was searched.
