# Run modules on a server

## Settings

```json
"Modules": {
  "Enabled": true,
  "TrustedPublishers": { "Acme": "-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----" }
}
```

| Setting | Meaning |
| --- | --- |
| `Modules:Enabled` | `false` starts the application without any module. Use it when a module harms the whole server. |
| `Modules:TrustedPublishers:<name>` | The public key of a publisher. **Its modules can do everything the application can.** Without any key nothing can be installed. |
| `Modules:IsolatedPublishers`, `AllowUnknownPublishers`, `Isolation` | Modules in a closed process, see [Modules that you do not trust](isolation.md) |
| `Management` | Publishers that may set the features of their modules here. Nobody can without it: [Features](features.md#manage-an-installation) |
| `Modules:AllowUnsigned` | Takes packages without a signature. For development only |
| `Modules:CallSeconds` | How long a module may take for one answer. Default: 10 |
| `Modules:LookSeconds` | How often the server looks for events and for changes made on another server, in seconds. Default: 5. While nothing changed a look is one short question; events that are too old are removed once an hour |
| `Modules:PathBase` | When the application stands below an address such as `/office` |

As environment variables: `Lozema_Modules__TrustedPublishers__Acme`. A public key is not a secret.

A key that is taken out of the settings stops the modules that it signed, at the next start.

## Install, switch off, remove

The page **Administration, Add-on modules** (`/modules`) needs the right `Modules:Manage`, and the password again when it was given more than 15 minutes ago. Give this right only to people who may change the whole application.

1. **Add a package.** The server checks its signature and its files, and shows what it is and what it can reach. Nothing of it runs yet.
2. **Install** asks you to agree to what it can reach, and makes its tables. After an error everything is as before.
3. **Turn on** shows its pages. Then give its rights to roles.
4. **Turn off** hides everything. Its data stays.
5. **Remove** deletes the module and the rights that people had for it. The tables stay for a later installation. With **Delete its data too** they are gone, and only a backup brings them back.

**Emergency stop** and **Activity**: [Watch and stop](isolation.md#watch-and-stop).

Each step is in the audit log. Several servers on one database follow each other within seconds.

New versions: [Updates, the way back, and recovery](updates.md).

## Where everything is

Everything is in the database, so **the usual backup of PostgreSQL holds the modules too**: the packages, the settings and the tables. A restored database starts with the same modules in the same versions.

**Give the application two database users**, as [staging](../development/staging.md) has: one owns the tables and makes the backup, the other one runs the application. When one user does both, PostgreSQL must hide the rows of other companies from the owner too, and `pg_dump` then refuses to run for that user. Such a server needs a superuser for its backups.

| Place | What |
| --- | --- |
| `Modules`, `ModulePackages` | What is installed, and the signed packages |
| `ModuleMigrations` | Which changes of tables ran |
| `ModuleSettings`, `ModuleEvents` | Settings of modules, and events of the last 7 days |
| `ModuleHosts`, `ModuleRoles` | The database users of closed modules |
| `ModuleActivity` | What each module did, counted by the hour, for 90 days |
| `ModuleConfigurations`, `ModuleManagement` | The signed configurations of publishers, and when they were last asked |
| Schema `mod_<id>`, dots as underscores | The tables of one module |
| `Updates`, `ReleaseLists` | The history of versions, and the last list of each publisher |
| Schemas `mod_<id>__copy_<number>` and `__aside_<number>` | Copies from before a change of the version, see [updates](updates.md) |

The migration `202612240500` makes the first five tables. Going back before it removes them with the installed packages, and leaves the schemas `mod_…`. Remove the modules first when you want that.

Modules that were installed before `202612240520` stand still until somebody agrees to what they can reach. The page `/modules` asks for it.

The user in `Data:Migrations` makes the tables of modules, and that in `Data:Default` only reads and writes them.

## When something fails

| What you see | What to do |
| --- | --- |
| A page of a module says that something went wrong | The reason is in the log of the application, with the id of the module. The rest of the application goes on. |
| A module "does not run" | The page `/modules` says why: it does not fit this version of Lozema, another module is off, its package is damaged, or its publisher is no longer in the settings. |
| The application does not start, or is too slow | Set `Modules:Enabled` to `false` and start it. Every module is off, and nothing is lost. Then turn the harmful one off and set it back. |
| It waits for your approval | Nobody agreed to what this version can reach. **Review and approve** shows it. |
| It was stopped in an emergency | Somebody stopped it, or the server did after its process had to be ended five times. The reason stands there, and **Activity** shows what came before. Turn it on when you know why. |
| An event is not handled | The log says so after five tries. The next events go on. |

With `Modules:Enabled=false` the page can still turn a module off and remove it. It cannot install or turn on.
