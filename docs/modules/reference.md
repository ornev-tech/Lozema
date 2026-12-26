# Everything a module can use

The types stand in the package `Lozema.Modules`, and each has a description that your editor shows. Whatever is not listed here is not part of the interface and may change at any time.

## module.json

| Field | Meaning |
| --- | --- |
| `schema` | `1` |
| `id` | `publisher.name`: small letters, digits and dots, at most 40 letters. Ids that begin with `core.` are taken. |
| `version` | The version, such as `1.4.0` or `1.5.0-beta.1` |
| `name`, `description` | Texts in `ar` and `en` |
| `publisher`, `license` | Who made it, and the short name of the license |
| `homepage` | Optional, `https://` only |
| `core` | The versions of Lozema that fit: `>=0.1.0 <0.2.0`, `^1.2.0`, `~1.2.0` or `1.2.0` for exactly one |
| `dependencies` | Other modules with the versions that fit: `{ "example.announcements": "^1.0.0" }` |
| `assembly` | The `.dll` with the module class |
| `rights` | `key`, `name`, and in `implies` the rights that come with it. In the application the right is `Module:<id>:<key>`. |
| `menu` | `page`, `name`, `icon`, `right` |
| `access` | `network`: servers with `host` and a `reason` in `ar` and `en`. `events`: events of the core and of other modules, such as `core/sales.order/*`. [What a module asks for](isolation.md#what-a-module-asks-for) |
| `features` | What the publisher can switch from outside: `key`, `kind`, `name`, `default`. [Features](features.md) |

An unknown field is a mistake and not ignored. `^1.2.3` fits up to `2.0.0`, `^0.2.3` up to `0.3.0`, `~1.2.3` up to `1.3.0`. A version before a release, such as `1.5.0-beta.1`, fits only when the range names one of the same version.

The icon of a line in the menu is a name, or a drawing of the module itself: what stands in `d` of one path on a grid of 24, such as `M4 12h16M12 4v16`. The names are those of the page [Icons](https://github.com/Lozema/Lozema/blob/develop/src/Lozema.Core/icons/library/icons.txt), where each stands with its words, and these: `menu search bell globe sun moon user users home box cart gear book palette history shield text plus x check next back last first down up arrow more edit trash copy download upload refresh filter columns list cards eye calendar clock info alert stop done image file lock out pin panel chart phone mail star key send`.

## The module class

One public class that inherits from `LozemaModule`, with a constructor without arguments.

| Method | When | When it fails |
| --- | --- | --- |
| `Configure` | At each start | The module does not start |
| `InstalledAsync` | After the tables were made | The installation is taken back |
| `UpdatedAsync` | After a newer version took over | The update is taken back, with all rows as before |
| `CheckAsync` | At the end of each change of the version. Throw when something that the module needs is missing. | The same |
| `ActivatedAsync` | After it was switched on | It stays off |
| `DeactivatedAsync`, `RemovingAsync` | Before that | It happens all the same |

## IModuleBuilder

| Method | What it adds |
| --- | --- |
| `Page(name, right, draw)` | `/m/<id>/<name>`. The first page has an empty name. |
| `Action(name, right, run)` | A POST request that only pages of the application can send |
| `Part(place, name, right, draw)` | A part of a page: `ModulePlaces.Home`, `Dashboard`, `Product`, `Order`. For the last two, `request["record"]` is the number of the record. |
| `On(eventName, hear)` | Hears an event. The name may end with `*`. Events of the core and of other modules must stand in `access.events`, also for modules that are trusted. |

Names have small letters, digits and hyphens. `files` is taken.

## IModuleContext

| Member | What it is |
| --- | --- |
| `Caller` | Who asks: number, name, language, rights. `Has("Edit")` asks for a right. For events and steps it is the application itself. |
| `CompanyId` | The company that the call is for |
| `Database` | `QueryAsync<T>`, `ExecuteAsync`, and `RunAsync` for several commands in one transaction. The column `created_date` fills `CreatedDate`. |
| `Network` | `SendAsync(new ModuleWebRequest("GET", address))` asks a server in `access.network` and gives status, headers and body. `ModuleNetworkException` when it is not allowed or nobody answers. In a closed process this is the only way out. |
| `Features` | `IsOn(key)`, `Number(key)`, `Text(key)`, `ToJson()`: the [features](features.md) of the manifest with the values for this company |
| `Settings` | `ReadAsync`, `WriteAsync`: small values for each company |
| `Events` | `PublishAsync("name", data)`: others hear it as `<id>/name` |
| `Text(key)`, `Text(key, values)` | A text of the module in the language of the caller |
| `PageAddress(page)`, `FileAddress(path)` | Addresses for links and pictures |
| `Log(level, message)` | A line in the log of the application. Never write what people typed. |

## Events of the core

Every change that the audit log records is an event `core/<type>/<action>` in small letters, such as `core/sales.order/update`. `CoreEvents.Orders`, `Products` and `People` stand for every change of one type.

The data is a `CoreRecordEvent`: type, id, action, and who did it. It does not hold the values, because not everyone who uses the module may read them.

A module does not hear what happened while it was switched off.

## Limits

| What | Limit |
| --- | --- |
| Package | 30 MB, 120 MB unpacked, 2000 files |
| One call | 10 seconds (`Modules:CallSeconds`) |
| One command to the database | 10 seconds, 10,000 rows, 8 MB in one call, 100 commands in one transaction. `ModuleDatabaseException` has the code of PostgreSQL and the name of the constraint. |
| One request to another server | 1 MB out, 5 MB back, 30 seconds |
| One request to an action | 1 MB |
| One value in settings, one event | 100 KB |
| Events | Kept for 7 days |
| Features | 100 in a module |
| Files in `web/` that a browser gets | `.js .css .json .svg .png .jpg .webp .woff2` |
| Not possible | Native files, satellite assemblies with texts, and a folder `web/kit`, because the [components of the application](react.md) stand there |

## In a closed process

Write a module so that it works in both ways. Then a server can run it that does not trust you:

- Reach servers with `context.Network`, not with a client of your own. Read and write no files.
- Give every table that people change a `company_id`, as in the guide. Make no functions, triggers, rules or policies.
- Keep nothing in memory that must stay. The process ends when nobody uses it, and each company has its own.
- In scripts, use `call` and `data-action`. `fetch`, cookies, `localStorage`, `alert`, new windows and links out of the module do not work in the closed frame.
- `~/` addresses and links lead to pages of the module only.

- Components: [React components in a module](react.md#in-a-closed-frame) says what is different in the frame.

The package must not hold `Lozema.Modules.dll`. Other packages that the module needs travel with it, and two modules can use different versions of one.
