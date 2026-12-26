# An application with Lozema as its library

A form, a table with 400 rows, a chart, two languages, six themes and own colors. It lies outside of the workspace and knows Lozema only from its packages, as your application would.

مثال لتطبيق مستقل يستخدم لوزيما من حزمها فقط. الشرح في [دليل البدء](../../docs/guides/ar/getting-started.md).

## Start it

In the main folder of the repository, once:

```sh
pnpm install --frozen-lockfile
pnpm packages examples/react-app/packages
```

Then here:

```sh
cd examples/react-app
npm install
npm run dev
```

`npm run typecheck` and `npm run build` do what their names say. After you make the packages again, delete `node_modules` and `package-lock.json` first: npm keeps the old files when the version is the same.

## Where to look

| File | What it shows |
| --- | --- |
| `index.html` | Language, direction and theme before anything loads |
| `src/main.tsx` | The style sheets |
| `src/App.tsx` | Changing the language and the theme |
| `src/ProductForm.tsx` | Fields, errors, numbers and dates |
| `src/Delivery.tsx` | An address, a range of time, an amount with its unit and a barcode, with code, several people and a shortened text |
| `src/Planning.tsx` | A rule that runs by itself, a date that comes again, a heatmap, a comparison in a dialog and parts that people put in order |
| `src/Visits.tsx` | Who visits which customer at which hour, and the plan of the work as a Gantt chart. A change is taken, or refused with a reason |
| `src/ProductDetails.tsx` | Panels that people size, attachments with a storage of your own, a QR code and a divider |
| `src/ProductGrid.tsx` | The data grid with sorting and formats |
| `src/own-theme.css` | Own colors over any theme |

`pnpm check:packages` copies this folder to an empty place, installs it, checks the types, builds it and uses it in a browser.
