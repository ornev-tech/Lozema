# Changelog

What people who use Lozema notice. The newest version stands first. [Versions and migration](docs/guides/en/versioning-migration.md) says what a number means. [العربية](CHANGELOG.ar.md)

## Not released

No version has been released. The packages carry the number 0.1.0 while they are made.

### New

- The packages `@lozema/core`, `@lozema/react` and `@lozema/bridge` can be made as files and installed in any application. They bring type files for bundlers and for Node, and the full licenses of what they contain.
- `@lozema/bridge/grid.css`: the look of the data grid for an application without the admin framework.
- `@lozema/react/shell`: the frame of an application as one React component, with menu, drawer, quick search and notices; theme, density and direction in one provider; and links that say when they open a window or cannot be used.
- `examples/react-app`: an application that knows only the packages.
- Guides in Arabic and English.
- `RecordGrid` from `@lozema/bridge/record-grid`: records in the data grid as a React component, with sorting, opening a record, waiting, an error and an empty list.
- Modules can use the React components and the data grid of the application from the folder `kit`, without a copy of their own, also in the closed frame of a module that the server does not trust. See [React components in a module](docs/modules/react.md).
- [Start here](docs/guides/en/modules.md): from an empty computer to a module of your own in the menu. `pnpm packages:modules` makes everything that is needed in one folder.
- One command installs the application with its database on any computer that has Docker, also with HTTPS on a server, and brings the newest state later. See [Install with Docker](docs/guides/en/docker.md).
- New components: a flow chart between groups (Sankey), a tree map, a polar chart, a period chosen on a chart, a diagram of steps, a product tour, a formula editor, a file manager and a document viewer. Each is a file of its own, see the [React guide](docs/guides/en/react.md#take-only-what-you-need).
- `Formula` in `Lozema.AspNetCore`: the server checks and works out what people write in the formula editor.
- `MapLozemaFiles` in `Lozema.AspNetCore`: folders and files with the rights of your application, for the file manager.
- `DynamicDateRange` from `@lozema/react/dynamic-dates`: a period that moves with the calendar, such as the last 30 days or this quarter, saved as a rule. `DateRule` in `Lozema.AspNetCore` gives the same dates on the server.
- `FilterSet` from `@lozema/react/filter-set`: people choose and order the filters above a list, include or leave out by condition, and see every active filter in words with a button that removes it.
- `RecordPicker` can also find a pasted column of codes, choose by condition, filter its list, and show all that is chosen. A plain picker stays as it was.
- 283 more icons for money, people, stock, transport, places, production, health and other subjects, with Arabic and English search words: `@lozema/core/icons`. Every part with an icon also takes a drawing of your own, a module can draw the icon of its line in the menu, and `IconPicker` can offer the whole library. `LozemaIcons` has them on the server.
- Saved views have favorites, the name of whoever shared them, and a window with a search when there are many. A view can hold a moving period, the filters above the list and the columns with their widths: `readViewContent` and `writeViewContent` from `@lozema/react/view-content`. Views saved before still open. In the lists of the application a view now keeps its columns, and people choose the filters above the orders.
- `MessageCenter` from `@lozema/react/messages`: one button for all errors, warnings and other messages of a page, with their number, a filter by kind, details, and the way to each field or record. `useMessages` keeps what the form and the server said apart. On the server `PageMessages` collects them in the same form.
- `WorkDialog` from `@lozema/react/work-dialog`: a dialog for longer work. People move it by its title, resize it at its corner and fill the screen with it, with the pointer or the arrow keys, and it always stays in the window. `Dialog` is unchanged. `useCloseGuard`, which asks before unsaved work is lost, can now be used by a page as well.
- `ComboChart` from `@lozema/react/business-charts`: columns and lines in one chart, a second axis for another unit, and a goal for each category. Each series says in words which axis it uses.
- `WaterfallChart` and `BulletChart` from the same address: how a value becomes another one step by step, with totals that the chart adds up exactly, and many values against their targets with the difference in words.
- `ScatterChart`, also there: up to 1,000 records by two values, a third one as the area of a bubble, and a shape for each group. Points in one place are named together.
- `RecordMark`, `MarkToggle` and `StatusMark` from `@lozema/react/record-marks`: one look for a draft, a locked record and who holds it, unsaved changes, a flag and a favorite, and `defineStatuses` for the states of a module with their names, tones, icons and order. In the application each person flags products and keeps favorites, and the list can show only those. A module of your own registers an `IMarkSubject` for its records.
- The files of the guided tour are no longer in the folder that modules get, because it has a size limit. A module that uses it brings `@lozema/react/tour` itself.
- The conditions of the filter builder can be used without it, from `@lozema/react/conditions`: a new operator "ends with", and `describeCondition`, which says a condition in words.

- A role can open the own orders of a person, those of their teams, those of their warehouses, or all. Every role that could see orders before sees all of them until you change it. The warehouses of a person are chosen on the page of people.
- The cost of a product has its own right, "See what products cost". **After an update only roles that may change prices see it;** give it to others on the page of roles.

### Changed

- `TextArea` in a dialog now has the rows it was given from the start. It showed one until something was typed.
- On a real installation an administrator sets up the second step, a code from a phone app, before anything else opens. `SecondStep:RequiredForAdministrators` turns that off. The trial on your own computer does not ask for it.
- The application asks the database about half as much for each page, and much less while nobody uses it. A list answers with 1,000 rows and within 15 seconds at most.

- The frame of an application has a new layout. The app menu, 56 pixels wide, is as tall as the window: the logo on top, the sections, and at its foot two arrows that open and close the side menu, the settings, the notices and the person. The side menu is wider. The header stands beside the app menu and goes on above the side menu as one bar in one color, with the name of the section, the name of the page, the search and the main buttons. The content of a page uses the whole width; `.lz-container` still gives a largest width where you want one. The markup of the frame is a new one, see the page of the app shell in the library. `AppShell` and `PageHeader` need no change.
- Haly Blue, `azure-accessible`, has new colors and is the default theme now: a blue header, white menus, a calm gray page and yellow for the main button of the header. Whoever chose a theme keeps it. `Appearance:DefaultTheme` brings Haly Teal back.
- New tokens for the header beside the menus, `--lozema-bar-*`, and for the number on a button, `--lozema-count-text`.
- `@lozema/react` no longer installs the packages of the text editor. They are inside its file already.
- The update of a module no longer hangs or fails at its end when somebody, such as a backup, reads its tables for long.
- A module that runs in a closed process and asks for nothing can be installed on the page `/modules`. The server refused it before.
- `adaptGrid` takes a grid of `@serenity-is/sleekgrid` as it is, without a type cast.
