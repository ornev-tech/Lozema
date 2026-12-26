# Start here: write a module

From an empty computer to a module of your own that is open in the menu of Lozema. Nothing else has to be read first.

A module adds pages, tables, rights and lines in the menu to Lozema while it runs. It is a folder with C# code, texts in Arabic and English, and database changes. A command makes one signed file of it, and an administrator installs that file on a page of the application.

## When a module is the right way

| You want to | Do it as |
| --- | --- |
| Add pages with their own records, such as contracts, vehicles or visits | A module |
| Show something below the dashboard, a product or an order | A module |
| React when an order, a product or a person changes | A module |
| Exchange data with another service on the internet | A module |
| Give something to several companies, or deliver it without a new version of Lozema | A module |
| Change a page that Lozema has already: another column, another field, another order of the parts | A change inside the application |
| Change how orders, stock or refunds are calculated | A change inside the application |
| Change colors, fonts, the header or the menu itself | A [theme](themes.md), or a change inside the application |

A change inside the application goes through a pull request in this repository, see the [developer guide](developer.md). When you are not sure, begin with a module: it can be removed again without a trace.

## What a module cannot do today

- **Read or change the records of Lozema.** It hears that order 11077 was changed, by whom and when, but not what stands in it. There is no interface yet through which it could ask for the order.
- Change or hide a page, a field or a button of the application. It has four places for parts of its own: below the first page, the dashboard, a product and an order.
- Start something by the clock, such as every night. It works when somebody opens a page, presses a button, or something changes.
- Take a file from a person. An action takes text and numbers, at most 1 MB.
- Send an email or a notice behind the bell. An email can go through a service on the internet that takes requests over HTTPS.
- Show a page to somebody who has not signed in.
- Stand in the quick search with its records. Its pages stand in the menu.

Until version 1.0.0 the interface may change with every minor version. The [changelog](../../../CHANGELOG.md) says what changed.

## 1. Install the tools

| Tool | Version | Test it with |
| --- | --- | --- |
| [Git](https://git-scm.com/downloads) | any | `git --version` |
| [Node](https://nodejs.org/en/download) | 22 or newer | `node --version` |
| `pnpm` | 10 | `pnpm --version` |
| [.NET SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) | 10 | `dotnet --version` |
| [PostgreSQL](https://www.postgresql.org/download/) | 16 or newer, 18 is what the checks use | `psql --version` |

`npm install --global pnpm@10` brings pnpm. The commands on this page are for the terminal of Linux and macOS. On Windows use WSL, and install the tools inside it.

## 2. Get Lozema and build it

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm build
```

The build takes a few minutes the first time.

## 3. Make a database

One user of PostgreSQL for your computer, and an empty database that belongs to it. Take a password that you use nowhere else.

```sh
sudo -u postgres psql -c "CREATE ROLE lozema_dev LOGIN CREATEDB CREATEROLE PASSWORD 'choose-one'"
sudo -u postgres createdb --owner=lozema_dev lozema_dev
```

On macOS leave out `sudo -u postgres`, and write `psql postgres` for `psql`. `CREATEDB` is for the tests of your module: each run makes a database and removes it. `CREATEROLE` is for modules in a [closed process](../../modules/isolation.md).

## 4. Start Lozema with invented data

Set the connection in this terminal. It never goes into a file of the repository.

```sh
export Lozema_Data__Default__ConnectionString="Host=localhost;Database=lozema_dev;Username=lozema_dev;Password=choose-one"
export ASPNETCORE_ENVIRONMENT=Development
cd examples/Lozema.Admin
dotnet run -c Release --no-build -- migrate
dotnet run -c Release --no-build -- create-admin admin
dotnet run -c Release --no-build -- demo-data
dotnet run -c Release --no-build
```

`create-admin` prints the password of `admin`, once. Keep it. `demo-data` adds 500 invented people, 68 products and 520 orders, and prints one password for the three test people `demo-manager`, `demo-editor` and `demo-viewer`.

Open `http://localhost:5000` and sign in as `admin`. The first page is in Arabic, and **English** below the form changes the language. The dashboard shows invented sales. Press Ctrl+C in the terminal to stop the application.

## 5. Make the packages and the command

Open a second terminal in the folder `Lozema`:

```sh
pnpm packages:modules ~/lozema-packages
dotnet tool install --global Lozema.Modules.Cli --add-source ~/lozema-packages --version 0.1.0
lozema-module help
```

The first command writes everything that a module needs to one folder: five packages for .NET and three for npm. When the terminal does not find `lozema-module`, add the folder of .NET tools to the path: `export PATH="$PATH:$HOME/.dotnet/tools"`.

## 6. Start your module

Outside the folder `Lozema`, where you keep your own projects:

```sh
mkdir -p ~/modules && cd ~/modules
lozema-module new acme.tasks --name-ar "المهام" --name-en "Tasks" --packages ~/lozema-packages
```

`acme` stands for you or your company, and `tasks` for what the module does. The id never changes later. The new folder holds a module that works already: a page with a list and a form.

| File | What is in it |
| --- | --- |
| `src/module.json` | Name, version, rights and the line in the menu |
| `src/TasksModule.cs` | The pages and actions |
| `src/texts/ar.json`, `src/texts/en.json` | Every text, with the same keys in both |
| `src/migrations/` | The tables, one numbered pair of files for each change |
| `tests/` | Tests that install the module in a new database |

## 7. Test it

```sh
export LOZEMA_TEST_DATABASE="Host=localhost;Database=postgres;Username=lozema_dev;Password=choose-one"
dotnet run --project acme.tasks/tests
```

The last line says `Failed: 0`. The tests make a database of their own, so your invented data stays as it is. Never name a server with real data here.

## 8. Make a signed package

```sh
lozema-module keys acme
lozema-module pack acme.tasks --key acme.private.pem
```

The first command is needed once. `acme.private.pem` is your signature: **keep it out of every repository, and keep a copy in a safe place.** `acme.public.pem` is no secret. The second command writes `acme.tasks-0.1.0.lzmod`.

## 9. Install it in your Lozema

Lozema takes only modules of publishers that its settings name. Stop the application in the first terminal with Ctrl+C, tell it your public key, and start it again:

```sh
export Lozema_Modules__TrustedPublishers__Acme="$(cat ~/modules/acme.public.pem)"
dotnet run -c Release --no-build
```

Then in the browser:

1. At the side press the icon **Administration**, then open **Add-on modules**. The address is `/modules`.
2. Under **Add a package** press **Choose a file**, and take `acme.tasks-0.1.0.lzmod`. Lozema shows what the module is and what it can reach. Nothing of it runs yet.
3. Press **Install**, agree to what it reaches, and press **Install** again. Its tables are made now.
4. Press **Turn on**. At the side stands a new icon **Modules** with **Tasks** in it, and the page is at `/m/acme.tasks`.

An administrator may do everything in it. Everybody else needs a right: open **Roles and rights**, choose a role, and give it the rights under **Rights of modules**.

## 10. Change it and bring the next version

Change the code, and then:

1. Raise `version` in `src/module.json`, for example to `0.2.0`. A second package with the same version and other content is refused.
2. Write one line for people into `CHANGELOG.md` and `CHANGELOG.ar.md`. They read it before they update.
3. Run the tests, and `lozema-module pack` again.
4. Add the new package on the page `/modules`, and press **Update to 0.2.0**.

A changed table needs a new pair of files in `src/migrations/`. Never change a pair that ran somewhere. An update that fails brings everything back as it was, and **Go back to 0.1.0** does so on request as long as nothing that people wrote would be lost.

## What to read next

| When you want | Read |
| --- | --- |
| Pages, actions, tables, rights and events, part by part | [Write a module](../../modules/guide.md) |
| A list with search, sorting and pages, or a larger form | [React components in a module](../../modules/react.md) |
| Every field, method and limit | [Everything a module can use](../../modules/reference.md) |
| An example that uses most of it | [Announcements](../../../examples/modules/Announcements/README.md) |
| More about tests | [Test a module](../../modules/testing.md) |
| To give the module to other servers | [Publish a version](../../modules/updates.md#publish-a-version) |
| To know what a server does with a module that it does not trust | [Modules that you do not trust](../../modules/isolation.md) |

## When Lozema has changed

Bring the newest state, build it, and make the packages again. They keep the number 0.1.0 until the first release, and .NET keeps old packages of the same number, so delete those first:

```sh
git pull
pnpm install --frozen-lockfile
pnpm build
rm -rf ~/.nuget/packages/lozema.modules*
pnpm packages:modules ~/lozema-packages
dotnet tool uninstall --global Lozema.Modules.Cli
dotnet tool install --global Lozema.Modules.Cli --add-source ~/lozema-packages --version 0.1.0
```

The database follows by itself at the next start, because `Development` allows it. Run the tests of your module again before you go on.

## When something does not work

| What you see | What it is |
| --- | --- |
| `28P01: password authentication failed` | The password in the connection is not the one of step 3 |
| The page `/modules` says that the signature is not registered in the settings of this server | The application was started without the public key of step 9, or with the key of somebody else |
| `NU1101: Unable to find package Lozema.Modules` | `--packages` in step 6 named another folder. It stands in `acme.tasks/nuget.config` and can be changed there |
| The page of the module says that something went wrong | The reason is in the terminal of the application |
| `LOZEMA_TEST_DATABASE` is missing | The line with `export` was run in another terminal. It holds only for the one where it stands |
