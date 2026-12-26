# Updates, the way back, and recovery

New versions of modules and of Lozema itself: how a server learns of them, what happens during a change, and what to do when one fails.

**Without an address in the settings the server asks nobody.** Everything below then works with packages that somebody brings by hand.

## Settings

| Setting | Meaning |
| --- | --- |
| `Updates:Publishers:<name>` | The address of the list of releases of a publisher, under the same name as in `Modules:TrustedPublishers`. Its key checks the list. |
| `Updates:Access:<name>` | The access token that this publisher gave the server, for modules that not everybody may have. A secret: give it as an environment variable or in a file that only the application reads. Empty when anybody may have the modules |
| `Updates:CoreAddress`, `Updates:CoreKey` | The list of releases of Lozema itself, and the public key that it is signed with |
| `Updates:CoreChannel` | `Stable` (the usual one), `Beta` or `Development` |
| `Updates:KeptCopies` | How many copies of its tables each module keeps. Default: 3, at least 1 |

Addresses begin with `https://`. The server fetches a file and compares on its own side. It sends nothing about itself but the access token, if there is one:

- as `Authorization: Bearer …`, to the host of the list only. A file on another host, or behind a redirect, is fetched without it.
- never for the list of Lozema itself, which is open to everybody.

When a publisher answers 401 or 403, the page says whom to ask, and everything that is installed goes on.

## Finding a new version

The task `updates` reads the lists once a day. **Look for updates** on `/modules` does it at once. Whoever has the right `Modules:Manage` gets a notice about each new version, with what changed.

- A list must be signed with the key in the settings, and must not be older than the last one. A damaged, foreign or older list is refused, and the last good one stays.
- Each module follows a channel. `Beta` also brings stable versions, `Development` brings all.
- A version that does not fit is shown with the reason: this version of Lozema, or another module that needs the older one.
- A withdrawn version is not offered. Whoever has it sees the reason.
- **Update by itself once a day** is a choice for each module, and off at first. What failed once is not tried again without a person.

## How a module gets another version

The page shows each step, and the history keeps it.

| Step | What happens | If it fails |
| --- | --- | --- |
| Check | Signature, same publisher as before, the versions it needs. The new package is loaded once. | Nothing has changed, and nobody noticed |
| Stop | The module answers no more calls. The rest of the application goes on. | The old version runs again |
| Copy | All its tables and settings are copied inside the database. The copy is compared with them, and brought back once as a trial. | The old version runs again |
| Trial | The new migrations run and are taken back, on the real rows. The tables must then be built as before. | The old version runs again |
| Change | The migrations run. The copy, the change and the new version number are one transaction. | The old version runs again |
| Confirm | The module does its own work (`UpdatedAsync`) and looks whether it is healthy (`CheckAsync`). | The copy is brought back, and the old version runs again |

When the server loses its power in between, the database holds either the old version complete or the new one complete. The next start sees the unfinished change and brings the old version back.

A change of the tables waits up to 30 seconds for whoever holds them. Somebody who only reads them for long, such as a backup, does not hold up the end: the look at the tables afterwards and the removal of old copies wait at most 5 seconds, and the application log says when one of them was left out.

The module stands still for the whole change. That takes as long as copying its tables a few times. The database needs room for the copies.

## Going back

**Go back to …** on `/modules` offers the versions that were here before. **It is refused when anything that people entered would be lost**, and says in which tables and columns.

- When the older version has the same tables, only the program changes.
- Otherwise the newer migrations are taken back, if they hold nothing: no rows in new tables, only default values in new columns, and no other row changes by it.
- When that is not possible, the copy from before the update comes back, but only if nobody wrote anything since.

A module that cannot go back stays as it is. Ask its publisher for a newer version with the repair.

## When a module stands still after a failure

The history says **Failed, the module stands still** when even the copy could not be brought back. The server tries again at each start and before each change. Nothing was deleted: with the number of the change, `42` for example, these stand in the database:

| Schema | What it holds |
| --- | --- |
| `mod_acme_tasks__copy_42` | The rows from before the change |
| `mod_acme_tasks__aside_42` | The tables as they were when the copy came back |

1. Make a backup of the whole database: `pg_dump -Fc`.
2. Read the reason in the history and in the log. The usual ones are a full disk and a table that somebody else holds.
3. Repair that, and start the application again. It tries by itself.
4. If it still fails, restore a backup from before into a **new** database, start a second application on it, and compare. Replace nothing before you have seen it.

Copies go away when `KeptCopies` newer ones exist, and when a module is removed with its data.

## A new version of Lozema itself

A program cannot replace itself safely while it runs, so the application shows a new version, and a command on the server installs it.

```sh
install -m 700 deploy/server/lozema-update ~/lozema/bin/     # once
lozema/bin/lozema-update check                               # is there one, and do the modules fit
lozema/bin/lozema-update apply
```

The build that runs now checks the signature of the list, the checksum of the file, and that every module that is on fits the new version. Then [`lozema-staging`](../development/staging.md) does what it does for each deployment: stop, copy of the database, migrate, start, look whether it is healthy. If anything fails, the copy goes into a new database, the names are swapped, and the earlier build runs. It drops no database.

`lozema-staging rollback` goes back to the build before, and refuses when the tables have changed since.

`deploy/server/lozema-update.timer` does this every night, for those who want it. It is not switched on by anything here.

Another service than that of staging: set `LOZEMA_UNIT` to the name of its systemd service.

## Publish a version

1. Raise `version` in `module.json`. Write `## 1.2.0` with what changed into `CHANGELOG.md` and `CHANGELOG.ar.md`.
2. Try the update from the last version with the rows of a test: `ModuleTestHost.UpdateAsync` and `RollBackAsync`, see [Test a module](testing.md).
3. Make the package and add it to your list:

```sh
lozema-module pack acme.tasks --key acme.private.pem --out releases
lozema-module release releases/acme.tasks-1.2.0.lzmod --key acme.private.pem
```

4. Put the folder `releases` on any web server with HTTPS: first the package, then `releases.json`.

A list may stand under any path, also one with a version such as `/api/v1/updates/releases.json`. Its files are found beside it. For modules that not everybody may have, the web server compares the token with what this customer may have, and answers 403 for every other package. The list may name them all: a name is no package.

`1.3.0-beta.1` and `-rc.1` go into the channel beta, any other version before a release into development. `--channel` says otherwise. `lozema-module withdraw acme.tasks@1.2.0 --ar … --en …` takes a bad one back.

A build of Lozema itself is a `.tar.gz` of the published application: `lozema-module release lozema-0.2.0.tar.gz --version 0.2.0 --commit <40 signs> --changes . --key core.private.pem`.

**Keep the key that signs releases away from the web server**, and out of every repository. Whoever has both can give every server a program of theirs.

## Not covered

- Nobody ran this on a server with real data yet. The tests use invented data on PostgreSQL 18.
- A module that writes to files or to another service must care for that itself. The copy holds its tables and settings.
- Large tables were not measured. The largest in the tests has a few rows.
