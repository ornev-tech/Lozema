# Write a module

What a module is made of, part by part. For the first time read [Start here](../guides/en/modules.md) instead: from an empty computer to a module that is open in the menu, in Arabic too.

You need the .NET 10 SDK and a PostgreSQL server for tests. The packages are not on NuGet yet. Until then one command in this repository makes all of them, those for .NET and those for npm:

```sh
pnpm packages:modules ~/lozema-packages
dotnet tool install --global Lozema.Modules.Cli --add-source ~/lozema-packages --version 0.1.0
```

After a change of Lozema the packages have the same number, and .NET keeps the old ones. [Start here](../guides/en/modules.md#when-lozema-has-changed) has the commands that bring the new ones.

## 1. Start

```sh
lozema-module new acme.tasks --name-ar "المهام" --name-en "Tasks" --packages ~/lozema-packages
```

The id is a publisher and a name in small letters and digits. It never changes, because tables, rights and addresses carry it.

```
acme.tasks/
  README.md, CHANGELOG*.md   part of the package
  src/
    module.json              what the module is, see the reference
    TasksModule.cs           its pages, actions and events
    texts/ar.json, en.json   every text, with the same keys in both
    migrations/              0001_create.up.sql and 0001_create.down.sql, then 0002_…
    web/                     scripts, styles and pictures for the browser
  tests/                     tests on a real database
```

## 2. A page

```csharp
public override void Configure(IModuleBuilder module) => module
    .Page("", "View", ListAsync);

private static async Task<ModuleView> ListAsync(ModuleRequest request, IModuleContext context, CancellationToken cancellationToken)
{
    var tasks = await context.Database.QueryAsync<Row>("SELECT * FROM tasks ORDER BY task_id LIMIT 100", cancellationToken: cancellationToken);
    return new(context.Text("title"), $"<ul>{tasks.Select(task => Html.Of($"<li>{task.Title}</li>"))}</ul>");
}
```

The page is at `/m/acme.tasks`, inside the frame of the application, with its direction, theme and language. `"View"` is a right from the manifest. Without it the person sees "not allowed", and the page is never drawn. `null` instead lets everyone in who is signed in.

Every value in braces is encoded. There is no way to put a text into a page as markup, and none is needed.

Use the classes of the design (`lz-btn`, `lz-field`, `lz-input`, `lz-card`, …). In own styles use its variables only, and `inline-start` instead of `left`, so that every theme and both directions fit.

## 3. An action

```html
<form data-action="add" data-after="reload">
  <div class="lz-field"><label for="title">…</label><input class="lz-input" id="title" name="title"></div>
  <button class="lz-btn lz-btn-main">…</button>
</form>
```

The form needs no script. The application sends its fields as JSON to the action `add`, with the token that keeps other websites out.

```csharp
var title = request.Read<Form>().Title?.Trim();
if (title is not { Length: > 0 and <= 120 })
    throw new ModuleProblem(context.Text("problem.title"), "title");
await context.Database.ExecuteAsync("INSERT INTO tasks (title) VALUES (@title)", new { title }, cancellationToken);
```

A `ModuleProblem` is shown to the person, below the field that it names. Any other exception goes to the log, and the person reads only that something went wrong.

| Attribute | What it does |
| --- | --- |
| `data-action="name"` | On a form or a button: runs this action |
| `data-values='{"id":5}'` | On a button: what it sends |
| `data-confirm="Press again"` | On a button: a second press is needed |
| `data-after="reload"` | Then opens the page again. `~/`, `~/edit?id=5` and so on open a page of the module |

For more, name a script in `ModuleView.Scripts`. It exports a function:

```js
export default ({ root, call, language, direction, digits }) => {
  root.querySelector('#more').addEventListener('click', async () => show(await call('more', { page: 2 })));
};
```

For a list that people search and sort, or a larger form, the script can take the React components and the data grid of the application: [React components in a module](react.md).

Scripts and styles must be files in `web/`, or stand in the kit of the application. The security rules of the application block those inside the markup, `onclick` included.

## 4. Tables

Write each change as a numbered pair of files. `up` makes the change, `down` takes it back.

```sql
-- migrations/0001_create.up.sql
CREATE TABLE tasks (
    task_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id integer NOT NULL DEFAULT lozema_company(),
    title varchar(120) NOT NULL
);
```

- The tables stand in a schema of the module's own. A name without a schema never means a table of the application.
- **Give every table with data of a company the column `company_id` as above.** PostgreSQL then shows and changes only the rows of the company that a call is for. You need no `WHERE`, and cannot forget it.
- A view shows only the rows of the company too. A materialized view holds the rows of all companies, so do not use one.
- All waiting migrations run in one transaction. After an error nothing has changed.
- **Never change a migration that ran somewhere.** Add the next one. The server notices a changed one and refuses the module.
- Add columns with a default, and drop a column one version after the module stopped using it. Then the way back to the version before loses nothing.

## 5. Rights, menu, parts and events

Rights and menu lines stand in `module.json`. An administrator gives the rights to roles and people like those of the application.

```csharp
.Part(ModulePlaces.Dashboard, "open-tasks", "View", DrawOpenAsync)
.On(CoreEvents.Orders, OrderChangedAsync)
.On("example.announcements/announced", AnnouncedAsync)
```

Events of the core and of other modules also stand in `module.json`, because whoever installs the module agrees to them. So do the servers that it asks:

```json
"access": {
  "network": [{ "host": "api.example.com", "reason": { "ar": "أسعار الصرف", "en": "Exchange rates" } }],
  "events": ["core/sales.order/*", "example.announcements/announced"]
}
```

Every new line there makes administrators agree again before an update. Ask for what you need and no more: [What a module asks for](isolation.md#what-a-module-asks-for).

An event comes after the change was saved, usually within seconds, and also after a restart. It can come twice, so handling it twice must do no harm. When your listener fails, it is tried again up to five times.

When you want to switch something later without a new version, declare it as a [feature](features.md).

## 6. Pack, sign, deliver

```sh
dotnet run --project acme.tasks/tests
lozema-module keys acme                                   # once
lozema-module pack acme.tasks --key acme.private.pem
lozema-module check acme.tasks-0.1.0.lzmod --key acme.public.pem
```

**Keep the private key out of every repository, and keep a copy in a safe place.** Whoever has it can publish in your name. Whoever loses it must give a new public key to every server.

Raise the version in `module.json` for everything that you deliver. A server refuses a second package with the same version and other content.

Servers find new versions in a signed list, and people read what changed before they install one: [Publish a version](updates.md#publish-a-version).
