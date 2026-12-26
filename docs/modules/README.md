# Modules

A module adds pages, actions, tables, rights, menu lines and parts of pages to a Lozema application while it runs. Nobody rebuilds the application for it. Lozema is complete without any module, asks no license server, and starts also when a module is broken.

- **[Start here](../guides/en/modules.md)** ([العربية](../guides/ar/modules.md)): from an empty computer to a module of your own in the menu, when a module is the right way, and what it cannot do
- [Write a module](guide.md): pages, actions, tables, rights, events and the package, part by part
- [React components in a module](react.md): the components and the data grid of the application, and the versions you can count on
- [Everything a module can use](reference.md): the public interface, the manifest, events, places and limits
- [Test a module](testing.md)
- [Run modules on a server](operating.md): keys, installing, what is in a backup, what to do when something fails
- [Modules that you do not trust](isolation.md): what a module asks for, the closed process, the emergency stop, and the limits of the protection
- [Features that a publisher can switch](features.md): for publishers who manage installations. The core has none
- [Updates, the way back, and recovery](updates.md): new versions of modules and of Lozema itself
- [Announcements](../../examples/modules/Announcements/README.md), the example module

## How it is built

| Part | What it does | Who uses it |
| --- | --- | --- |
| `src/Lozema.Modules` | The module class, its context, the manifest and the package file. It depends on nothing. | Every module |
| `src/Lozema.Modules.Hosting` | Checks, installs, starts and stops modules, on PostgreSQL | The application |
| `src/Lozema.Modules.Worker` | The closed process in which modules run that nobody trusts | The application |
| `src/Lozema.Modules.Testing` | Installs a module in a test, as the application does | Tests of modules |
| `src/Lozema.Modules.Cli` | The command `lozema-module` | Whoever writes a module |
| `examples/Lozema.Admin/Modules/AddOns` | Connects modules with the audit log, rights, texts, menu and pages | The application |

A module and the application exchange data only: a call goes in, markup or JSON comes out. The module never gets an object of the application. That keeps modules working when the application changes inside, and it lets the same module run inside the application or in a process of its own.

## Trust

**A module of a trusted publisher runs inside the application and can do everything the application can.** The rights in a manifest say what people may do in the module. They do not hold the module back.

A module of anybody else runs in a process of its own, held back by Linux, PostgreSQL and the browser. It reaches its own tables and what somebody agreed to. What that protects and what it does not: [Modules that you do not trust](isolation.md).

A server takes only signed packages, and shows what each one can reach before it is installed.

## Modules of other publishers

Lozema is one free project without a paid edition. Anybody may write modules for it, free or paid, in a repository of their own. They use what stands on these pages and nothing else.

- Their packages, their updates and their switches come from the publisher that the owner of the server wrote into its settings, over addresses that the settings name. Nothing in the code knows an address of Lozema.
- A publisher gives each server an access token of its own, so it decides which server gets which module, and one server can be shut out without the others.
- A module that asks for a license checks it itself. There is no place for licenses in the core, so a missing license can stop that module and nothing else.
- There is no marketplace. What a later one can build on: the signed [list of releases](updates.md#publish-a-version), the manifest with names and texts in both languages, and the approval before an installation.

## Versions

Modules, the application and the interface follow [semantic versioning](https://semver.org). A module names in `core` the versions of Lozema that it fits, and Lozema refuses to install or start it on others. Before 1.0.0 every minor version may change something, so `lozema-module new` writes a range that ends at the next one.
