# Staging

**State: running since 2026-12-23 at https://staging.lozema.com, behind a password of the server.** Every page: [STAGING-MAP.md](../STAGING-MAP.md).

Every change of `develop` publishes the admin application, starts it as a staging server does and keeps the package for 14 days as `staging-<commit>` in the run's artifacts. The page footer shows the version and the commit.

The package also holds the component library and the theme editor in the folder `library`. The application shows them at `/library`, and only when `ASPNETCORE_ENVIRONMENT` is `Staging`. They need no sign-in of the application, so the password before the application protects them.

## What the server needs

- Linux with the ASP.NET Core 10 runtime, and PostgreSQL 18 with a database only for Lozema staging
- A proxy that ends HTTPS and sends `X-Forwarded-Proto` and `X-Forwarded-For`; the application itself listens on the machine only
- Access protection before the application, for example a sign-in of the proxy, because staging is private
- A folder for the keys that protect cookies, kept between deployments

## Settings

They live on the server or in the secrets of the repository, never in a file here.

| Variable | Value |
| --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `Staging` |
| `ASPNETCORE_URLS` | `http://127.0.0.1:<port>` |
| `ASPNETCORE_HTTPS_PORT` | `443`, or a plain request is answered without HTTPS |
| `Lozema_UseForwardedHeaders` | `true` |
| `Lozema_DataProtection__FolderPath` | The folder for keys |
| `Lozema_Data__Default__ConnectionString` | A user that may read and write data |
| `Lozema_Data__Migrations__ConnectionString` | A user that may also change tables |

## A deployment

`deploy/staging/` holds everything. After all checks of a push to `develop` are green, the job "Deploy to staging" sends the package over SSH. Its key can call `lozema-staging` and nothing else.

`lozema-staging deploy <commit>` unpacks the build beside the running one, stops the application, saves a copy of the database, runs `migrate`, switches, starts, and waits until `/health/ready` answers and the page shows the right commit. If any step fails, it puts the copy into a new database, swaps the names and starts the earlier build. It drops no database: the other one stays as `<name>_failed_<time>`.

`lozema-staging rollback` goes back to the build before. It refuses when the running build changed tables. The usual way back is to revert the change in `develop`, which deploys the result.

A server can also fetch a signed release by itself, with `deploy/server/lozema-update`: [Updates](../modules/updates.md). Staging does not use that.

The job needs the variables `STAGING_HOST`, `STAGING_PORT`, `STAGING_USER`, `STAGING_HOST_KEY` and the secret `STAGING_SSH_KEY`; `STAGING_QUICK_PASSWORD` is optional. Without `STAGING_HOST` it does not run. `tests/staging/deploy.test.sh` tries all of this on every change, a broken build included.

## The quick sign-in

The owner can open staging with the username `admin` and a short password of their own choice. It is the secret `STAGING_QUICK_PASSWORD` of the repository, which the owner sets [on GitHub](https://github.com/Lozema/Lozema/settings/secrets/actions/new). The deployment writes it into the file `quick-sign-in.json` of the package that goes to the server (`deploy/staging/quick-sign-in.sh`), never into the package that GitHub keeps for download. The application makes the account at every start: an administrator, switched on. It adds no invented data. A new value works from the next deployment on.

- It works only when `ASPNETCORE_ENVIRONMENT` is `Staging` **and** the file is there. The database never holds this password, so a copy of it elsewhere opens nothing. `QuickSignInTests` and `tests/staging/smoke.mjs` prove it with the same package and database in `Production`.
- The rules for passwords stay as they are for everybody.
- A short password can be guessed. The password of the server before the application keeps strangers out, so keep that one on, and put no real data on staging while the quick sign-in is there.
- To end it, delete the secret. From the next deployment on the short password is refused. The account stays with a random password that nobody knows.

With it there is an administrator already, so `first-data` stops at its first step. The invented data alone comes with `cd ~/lozema/current && (set -a; . ~/lozema/config/app.env; ./Lozema.Admin demo-data)`.

## Looking at the pages after a deployment

The job "Deploy to staging" proves that the server answers with the new commit, not that its pages work. After it, "What of staging can be verified" decides what a browser can look at, and two jobs, each in Arabic and in English, look: "Verify the library on staging" opens every page of the library, the Playground, the guides and the theme editor, "Verify the application on staging" every page of [STAGING-MAP.md](../STAGING-MAP.md) that has a link. A page fails with an error, in the wrong language or direction, wider than the window, or without its example or heading. The jobs only read, also the language of the account stays, and the log holds addresses, never a password or something from a page.

The summary of the run says one of three words for each part:

| Word | Meaning |
| --- | --- |
| VERIFIED | A browser opened the pages and found nothing wrong |
| FAILED | A page is wrong, or the server refused the secrets. The run turns red |
| NOT VERIFIED | Nobody looked, with the reason. The job is skipped, which GitHub shows as skipped and not as passed, and the run carries a warning |

A run without a word for a part has not come that far, so that part is not verified either.

It needs secrets that only the owner sets [on GitHub](https://github.com/Lozema/Lozema/settings/secrets/actions/new): `STAGING_WEB_USER` and `STAGING_WEB_PASSWORD`, the password of the server. The application also needs `STAGING_QUICK_PASSWORD`, the quick sign-in. From then on every deployment is looked at by itself. To look at the last one again, open its run and start the job "What of staging can be verified" once more; the jobs behind it follow.

## Encrypted copies

Each deployment keeps a plain copy of the database on the server, for the way back. `deploy/server/lozema-backup` makes copies for the day when the server is lost:

| Step | Where | What |
| --- | --- | --- |
| `lozema-backup key <folder>` | A computer of the owner | Makes `backup.pem` for the server and `backup.private.pem`, with a password, which never goes there. **Without the private half and its password no copy can be opened**, so keep both in two places |
| `lozema-backup make` | The server | Copies the database while people go on working, together with the keys of the cookies and the settings. Brings the copy into a trial database, compares the number of rows of every table, removes the trial, then encrypts. A copy that cannot be brought back is not kept. The newest 14 stay in `backups/sealed` |
| `lozema-backup open <copy> <private key>` | Where the copy should come back | Checks and opens it, and puts it into a new database beside the present one. It changes nothing else and prints the name |

To use it, copy the script to `~/lozema/bin/` and `backup.pem` to `~/lozema/config/`, run `make` once by hand, and then turn on `lozema-backup.timer` for every night. It needs free space of three times the database.

On a new server, first make the users of the database: `users.sql` in the opened copy names them, without passwords. Then `open` the copy, give the new database the name of the old one, and put `keys/` and `config/` back.

**A copy on the same server does not help when that server is lost.** Something has to fetch `backups/sealed` to another place. Which place is the owner's decision. The copies are unreadable there without the private half.

Every change tries all of this in `tests/staging/deploy.test.sh`, with a wrong key and a damaged copy. **It is not set up on the staging server yet.**

## On the server, once

`deploy/staging/setup.sh` does it on Ubuntu 24.04 with CloudPanel. `setup.sh check <domain>` only looks; `setup.sh install <domain>` adds one Linux user with one site, PostgreSQL 18 with its own database that only the machine itself reaches, and the .NET runtime in the user's home, with limits of 768 MB for the application and 512 MB for the database. It refuses if PostgreSQL is there already. At the end it prints the five values for GitHub.

On a server without the quick sign-in, `~/lozema/bin/lozema-staging first-data` makes the administrator, one test person for each role and invented data, and prints the passwords once.

The script was checked in parts (settings, rights of both database users, copy and restore), and it set up the real CloudPanel server on 2026-12-23.
