# Modules that you do not trust

A module runs in one of two ways. The page `/modules` says which, before anybody installs it.

| | Inside the application | In a closed process |
| --- | --- | --- |
| For whom | Publishers in `Modules:TrustedPublishers` | Publishers in `Modules:IsolatedPublishers`, and strangers when `Modules:AllowUnknownPublishers` is on |
| What it can do | **Everything that the application can.** What it declares does not hold it back. | What stands below, enforced by Linux, PostgreSQL and the browser |
| What it costs | Nothing | About 60 to 130 MB for each module and company in use, and a slower first call |

Which way a module goes is decided when it is installed, and never changes while it is installed. If its publisher is no longer trusted, a module inside the application stops. It does not move into a closed process with the tables that it made as a trusted one.

## What a module asks for

Every module, trusted or not, lists in `module.json` what it needs beside its own tables, pages and settings:

```json
"access": {
  "network": [{ "host": "api.example.com", "reason": { "ar": "أسعار الصرف", "en": "Exchange rates" } }],
  "events": ["core/sales.order/*"]
}
```

- Nobody can install it without agreeing to exactly this list. The server compares the text that the person saw with what the package holds.
- A newer version that asks for more is not installed before somebody agreed again. **An automatic update waits then**, and the page says so.
- A module gives its list to nobody else: another module does not get more by needing this one.

## What holds a closed module back

| | How |
| --- | --- |
| Files | Landlock: it reads the files of .NET and its own, and writes none. It sees neither the settings of the application, nor its keys, nor other processes. |
| Network | It can open no connection at all (seccomp). It asks the application, which calls only approved servers, over HTTPS on port 443, follows no redirect, and never calls an address of the own network. |
| Other programs | It can start none, and signal none. |
| Memory, time, threads | 128 MB for the module (`MemoryMegabytes`), 10 seconds for a call, 200 threads with stacks of 1.5 MB that count towards the memory, low priority for the processor. Beyond that its process ends, and the next call starts another one. |
| Database | It sends commands through the application, as a PostgreSQL user of its own for each company. This user can read and write the tables of this module and see the rows of this company, and nothing else, whatever the command says. |
| Tables | Another PostgreSQL user makes them. Tables that would not keep companies apart are refused: functions, triggers, rules, policies of its own, materialized views, or a `company_id` that may be empty. A table without `company_id` is the same for all companies, so only migrations write it. |
| Size | When its tables pass 1 GB (`StorageMegabytes`), it can only read and delete. |
| Companies | A process serves one company only, so nothing in its memory passes to another. |
| Pages | Its markup never stands in a page of the application. It is shown in a frame without an origin: no cookies, no way to the page around it, and no request to any server, this one included. It loads only its own files and the [components of the application](react.md). The page around it takes only actions and pages of this module from it. |

When Linux or PostgreSQL cannot give this protection, the module is not started. There is no weaker way.

## Watch and stop

**Activity** on the card of a module shows what it did in the last 7 days: calls, failures, use of its tables, requests to servers, refused attempts, and why its process was ended. The application counts, not the module. The numbers are kept for 90 days, in the table `ModuleActivity`.

**Emergency stop** ends the process and its commands in the database in the middle of what they do, and stops every module that needs this one. It needs the right `Modules:Manage`, but no password again. Without the page, on the server:

```sh
./Lozema.Admin stop-module acme.tasks
```

Other servers on the same database follow within seconds. A module inside the application gets no more calls, but what it does at that moment goes on, because nothing can end a part of a program from outside. When it harms the server, set `Modules:Enabled` to `false` and restart.

A closed module whose process has to be ended five times in 10 minutes is stopped by the server itself.

Installing, agreeing, updating, stopping and removing stand in the audit log.

## What a server needs

| | |
| --- | --- |
| Linux 6.2 or newer, x64 or arm64, with Landlock | Ubuntu 24.04 has it. On other systems trusted modules work, and closed ones are refused with the reason. |
| A database user for the migrations with `CREATEROLE` | `ALTER ROLE lozema_owner CREATEROLE;`, once, as an administrator of PostgreSQL. It can then change only the users that it made itself. |
| Password sign-in for those users | A line in `pg_hba.conf` such as `host all all 127.0.0.1/32 scram-sha-256` |
| Memory | `MostProcesses` × about 130 MB at most in normal use, inside the limit of the service |
| `OOMPolicy=continue` in the systemd unit | Otherwise systemd stops the application when Linux ends one module for want of memory |
| Connections | Up to 5 for each module and company in use, beside those of the application |

```json
"Modules": {
  "IsolatedPublishers": { "Acme": "-----BEGIN PUBLIC KEY-----\n…" },
  "Isolation": { "MostProcesses": 2 }
}
```

| Setting | Meaning |
| --- | --- |
| `Modules:IsolatedPublishers:<name>` | The public key of a publisher whose modules always run closed |
| `Modules:AllowUnknownPublishers` | Also takes modules that anybody signed. Their publisher is shown as `key:` and the fingerprint of the key. Default: off |
| `Modules:Isolation:All` | Runs the modules of trusted publishers closed too. For newly installed modules |
| `Modules:Isolation:MemoryMegabytes` | Default: 128, beside what .NET needs for itself |
| `Modules:Isolation:MostProcesses` | Default: 8. The one that nobody used for longest makes room. |
| `Modules:Isolation:IdleMinutes` | A process that nobody used for so long is stopped. Default: 10 |
| `Modules:Isolation:StorageMegabytes` | Default: 1024 |

**The staging server** has 768 MB for the application and 512 MB with 40 connections for PostgreSQL. That carries `MostProcesses: 2`, not the default. The owner gave its database user `CREATEROLE` on 2026-12-23. The application checks that right when a closed module is installed, not when it starts, so a deployment does not show it. Nobody has tried a closed module there: the public key of a publisher is still missing, see [OWNER-BLOCKERS.md](../OWNER-BLOCKERS.md).

**A password of the web server in front of the application** (Basic Auth), as staging has, is not sent for scripts and fonts of a closed frame. Free `/host/`, `/_content/` and `/m/*/files/` from it, which hold nothing secret, or pages of closed modules stay without their styles and scripts.

## Backup and restore

`pg_dump` by the owner of the tables holds everything. The users of the modules belong to the PostgreSQL server and not to the database, so on **another** PostgreSQL server they are made first:

```sh
pg_dumpall --roles-only --no-role-passwords | grep lzm_ > users.sql    # old server
psql -d postgres -f users.sql                                          # new server, as an administrator of PostgreSQL, when the owner of the tables is there
pg_restore --exit-on-error -d lozema backup.dump
```

Their passwords need no copy: the application gives them new ones at the first use. On the same server the restore needs nothing more.

A migration back before `202612240520` removes what the protection needs. Remove closed modules first.

## What this does not promise

- **A module inside the application is not held back by anything here.** A signature says who made it, not that it is harmless.
- A process that works on after its call is ended when it takes more than half a processor for ten seconds. On a server that is busy anyway it gets less than that, and may go on longer. Its low priority lets everything else go first.
- Two processes of one hostile module can signal each other through things that everybody in PostgreSQL can see, such as locks and the list of table names, and through how busy the server is. So a hostile module that already sees the rows of two companies could pass a little from one to the other. It cannot send that out of the server without an approved address.
- A migration of an update works on the rows of all companies of its own module. It has no network, but it could copy rows from one company to another inside its own tables.
- A page of a closed module can still try to send small things out through features of browsers that a content policy does not cover, such as WebRTC. It sees only what the module itself shows on that page.
- What people type into a page of a module goes to that module. The heading and the frame of the page show that they are in a module, and nothing can stop it from asking for things that it should not ask for.
- The protection is as good as Linux and PostgreSQL. Install their security updates.
- Nobody outside this project has tested it. An independent penetration test is still open.

## How it was tested

A module that attacks, in `tests/dotnet/Lozema.Modules.Probe/Attacks.cs`, is run in a real closed process with a real PostgreSQL: `ModuleIsolationTests.cs`. Who may install and what they must agree to: `ModuleApprovalTests.cs`, and in the same file the way to other servers. Backup and restore with the users of a server: `ModuleBackupTests.cs`. A hostile page in a real browser: `tests/app/modules.test.ts`.
