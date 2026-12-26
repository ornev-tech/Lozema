# React components in a module

A script of a module can use the React components and the data grid of the application. It brings no copy of its own: the application answers in a folder `kit` that seems to stand beside the script. So a page with a list, a search and a form costs a module a few kilobytes, looks like the rest, and follows the theme, the language and the direction.

The module [Announcements](../../examples/modules/Announcements/README.md) shows all of it: [search.js](../../examples/modules/Announcements/src/web/search.js) has a list with search, sorting and pages, and a form, and `AllAsync` and `FindAllAsync` in [AnnouncementsModule.cs](../../examples/modules/Announcements/src/AnnouncementsModule.cs) are its page and its search on the server.

First ask whether a page needs React at all. A page that shows records and one form needs no script, see [the guide](guide.md). Use this for lists that people search and sort, for forms whose fields depend on each other, and for pages that change without being opened again.

## The page

The page gives React an empty place, names the script, and names the style sheets that the components need besides the usual ones:

```csharp
return new(context.Text("title"), $"""<div id="tasks"></div>""")
{
    Scripts = ["tasks.js"],
    Styles = ["kit/@lozema/bridge/grid.css", "kit/@lozema/core/simple-table.css"],
};
```

## The script

An import begins with `./kit/`, then comes the name of the package as in the [React guide](../guides/en/react.md), then `.js`.

```js
import { Button, LozemaProvider, Toasts, showToast } from './kit/@lozema/react.js';
import { createRoot } from './kit/react-dom/client.js';
import { createElement as h } from './kit/react.js';

export default ({ root, call, language, digits }) => {
  const press = async () => showToast(await call('hello'));
  createRoot(root.querySelector('#tasks')).render(
    h(LozemaProvider, { language, digits }, h(Button, { variant: 'main', onClick: press }, 'سلام'), h(Toasts)));
};
```

This file works as it is, and nothing has to be built. Put `LozemaProvider` around everything, with the language and the digits that the script gets. Put `Toasts` in once when you show short messages.

A script in a folder of `web/` still writes `kit` beside itself: in `web/pages/tasks.js` it is `../kit/@lozema/react.js`.

## What is there

| Name after `./kit/` | What is in it | Style sheet in `Styles` |
| --- | --- | --- |
| `react.js`, `react/jsx-runtime.js`, `react-dom.js`, `react-dom/client.js` | React itself, once for all modules of a page | - |
| `@lozema/react.js` | Buttons, fields, choices, dates, dialogs, messages, tabs, forms, the bar with the search | - |
| `@lozema/react/<group>.js` | The larger groups: `simple-table`, `content`, `charts`, `kanban` and the others of the [React guide](../guides/en/react.md#take-only-what-you-need) | As there: `kit/@lozema/core/simple-table.css` and so on |
| `@lozema/bridge/record-grid.js` | `RecordGrid`, records in the data grid | `kit/@lozema/bridge/grid.css` |
| `@lozema/bridge.js`, `@serenity-is/sleekgrid.js` | The grid itself with `adaptGrid`, for what `RecordGrid` does not do | `kit/@lozema/bridge/grid.css` | <!-- dependency-note -->
| `@lozema/core.js` | Dates, numbers, money, text and icons without React | - |

The colors, the fonts and the styles of `@lozema/react.js` are on every page already. A package of a module must not have a folder `web/kit` of its own.

`diagram`, `document-viewer`, `file-manager`, `formula`, `special-charts`, `business-charts` and `tour` are not in the folder, because few modules need them and it has a limit of size. A module that does builds them from the package into its own script.

## A list

Two components show rows:

| | Use it for |
| --- | --- |
| `RecordGrid` from `@lozema/bridge/record-grid.js` | Records with columns that people sort, up to a hundred on a page. It is the grid of the lists of the application. |
| `SimpleTable` from `@lozema/react/simple-table.js` | A short table inside a page, and on a phone cards instead of columns |

Neither searches, sorts or divides the rows into pages itself, because only the server has all of them. The page holds what somebody asked for and calls an action with it:

```js
const [asked, setAsked] = useState({ search: '', sort: { column: 'title', isDown: false }, page: 1, pageSize: 25 });
```

`FilterBar` changes `search`, `onSort` of the grid changes `sort`, and `Pager` changes `page` and `pageSize`. The action answers with the rows of this page and the number of all. On the server, take the name of a column from a fixed list and never from the request, and put `LIMIT` on every query.

## With TypeScript and JSX

Then the script has to be built, and your project gets the types from the packages that `pnpm packages:modules` makes. They are only for the types: the build leaves every import of them to the application.

```sh
npm install --save-dev esbuild typescript @types/react @types/react-dom react@19 react-dom@19 @serenity-is/sleekgrid@10.19.0 @serenity-is/domwise@10.19.0 ~/lozema-packages/lozema-core-0.1.0.tgz ~/lozema-packages/lozema-react-0.1.0.tgz ~/lozema-packages/lozema-bridge-0.1.0.tgz
```

`build.mjs`, beside `src/`:

```js
import { build } from 'esbuild';

await build({
  entryPoints: ['pages/tasks.tsx'],
  outdir: 'src/web',
  bundle: true,
  format: 'esm',
  minify: true,
  jsx: 'automatic',
  target: ['chrome120', 'firefox128', 'safari17'],
  plugins: [{
    name: 'kit',
    setup: ({ onResolve }) => onResolve({ filter: /^(react|react-dom|@lozema|@serenity-is)(\/|$)/ }, ({ path }) => ({ path: `./kit/${path}.js`, external: true })),
  }],
});
```

`pages/tasks.tsx`:

```tsx
import { RecordGrid } from '@lozema/bridge/record-grid';
import { LozemaProvider } from '@lozema/react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

interface Task { id: number; title: string }
interface Given { root: HTMLElement; call: <Answer>(action: string, body?: object) => Promise<Answer>; language: 'ar' | 'en'; digits: 'latn' | 'arab' }

function Tasks({ call, language }: Given) {
  const [rows, setRows] = useState<Task[]>([]);
  useEffect(() => { void call<{ rows: Task[] }>('find').then(answer => setRows(answer.rows)); }, [call]);
  return <RecordGrid label={language === 'ar' ? 'المهام' : 'Tasks'} rows={rows} columns={[{ id: 'title', title: language === 'ar' ? 'العنوان' : 'Title', cell: row => row.title }]} />;
}

export default (given: Given) => {
  createRoot(given.root.querySelector('#tasks')!).render(<LozemaProvider language={given.language} digits={given.digits}><Tasks {...given} /></LozemaProvider>);
};
```

In the class of the module, the page from the top of this document and the action that the script calls. A module that `lozema-module new` made has the table `notes` already:

```csharp
public override void Configure(IModuleBuilder module) => module
    .Page("", "View", ListAsync)
    .Action("find", "View", FindAsync);

private static async Task<object?> FindAsync(ModuleRequest request, IModuleContext context, CancellationToken cancellationToken) =>
    new { rows = await context.Database.QueryAsync<Row>("SELECT note_id AS id, text AS title FROM notes ORDER BY note_id DESC LIMIT 100", cancellationToken: cancellationToken) };

private sealed record Row(int Id, string Title);
```

Run `node build.mjs` before `lozema-module pack`. Keep the source outside `src/web`, because everything in there goes into the package.

## In a closed frame

Everything on this page also works in a module that the server does not trust. Four things differ, because such a page stands in a frame without an origin, which is as high as its content:

- `call` works. `fetch` and every other request do not, also not to this server.
- **Put a form in the page, not in a dialog.** A dialog, a menu or a list of choices cannot leave the frame, so on a short page it is cut off. The example shows the form in the place of the list for that reason.
- Leave `height` of `RecordGrid` empty. The frame then grows with the rows, and the page scrolls and not the frame.
- `localStorage` and cookies are not there. Keep what somebody chose with `context.Settings` on the server.

Write a module so from the start, and it runs in both ways.

## Versions you can count on

| Part | Version in Lozema 0.1.0 | When it changes |
| --- | --- | --- |
| React and React DOM | 19.3.1 | Stays at 19 until a new main version of Lozema |
| `@lozema/core`, `@lozema/react`, `@lozema/bridge` | 0.1.0 | Always the version of Lozema itself |
| SleekGrid | 10.19.0 | Stays at 10 until a new main version of Lozema |

- A module names in `core` of its `module.json` the versions of Lozema that it fits. That covers the components too, so there is nothing more to declare.
- From 1.0.0 on, a name in the table above or a property of a component goes away only with a new main version. Until then every minor version may change something, and the [changelog](../../CHANGELOG.md) says what.
- An address of the kit carries no version, and the browser asks for it again on each visit. The files behind it have their content in their names and are kept.
- Never import from another address of the application, such as `/pages/` or `/host/`. Those change without notice.

`node tests/modules/kit.mjs` compares this page with what the application really has.
