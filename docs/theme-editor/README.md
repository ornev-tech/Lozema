# Theme editor

A page of the component library site (`/library/ar/theme-editor.html`, `/library/en/theme-editor.html`). It makes a theme of your own from a copy of a Lozema theme. The themes of Lozema never change, and nothing is published to the application: what comes out is a file.

## Files

| File | What it holds |
| --- | --- |
| `sizes.ts` | Every value beside colors, with its words, its limits and a strict reader for each kind |
| `theme.ts` | A draft, the rules of a base theme, the style sheet and the JSON file, the import |
| `drafts.ts` | Several drafts, steps back and forward, what the browser keeps |
| `color.ts`, `palette.ts`, `contrast.ts` | Colors as people see them, a palette from one color, easier colors, contrast of all pairs |
| `checks.ts` | What a theme should keep: contrast, sizes in order, touch, focus, motion |
| `Preview.tsx`, `pages.ts` | Pages of the library in frames, which wear the exported style sheet itself |
| `Everything.tsx`, `make-preview.mjs` | The page with all components |

A new page of the library can be tried in the editor without a change here: the list comes from `pages.json`. Whole pages (`frame: true`) and pages with the data grid of the admin framework (`framework: true`) stand first.

## The style sheet

Load it after `lozema-core.css` and write `data-lz-theme="your-name"` on the `html` element. It holds everything of the base theme and the changes. Values that differ by language, density, width of the window or wish for less motion stand under the same conditions as in Lozema, so an Arabic part inside an English page or a compact part inside a regular page still gets its own values.

The file brings no fonts. Poppins and IBM Plex Sans Arabic come with Lozema; add any other font to your pages yourself.

## The JSON file

`theme.schema.json` describes it. `schema` is the version, now 1. A change that older files cannot follow gets a new number, and the editor then still reads the old one.

```json
{ "schema": 1, "name": "my-shop", "title": "My shop", "basedOn": "haly", "changes": { "accent": "#7a3db8", "body-line@ar": "1.9", "control-height@compact": "1.75rem" } }
```

An import takes the whole file or nothing. It refuses other versions, unknown parts, unknown tokens and every value that is not a plain value of its kind inside its limits: no addresses, no other tokens, no end of a rule. `colors` lists all colors of the theme for reading and is left out by an import.

## Adding a token

Add it to `src/Lozema.Core/tokens`, use it in a component, and add a line to `sizes.ts`. A color needs no line: the editor finds every color that a theme sets. Then add its place to `tests/browser/theme-scenes.ts`: the page, the element and the property in which the value shows. `theme-editor-values.test.ts` types every value into its field and looks for it there, so a value without effect cannot be offered.

`unused` in `theme.ts` names the colors that themes set and no component shows (`bg-search-option`, `info-solid`). The editor does not offer them, and a file that has them can still be imported.

## Limits

- Row heights for fingers (`row-touch`, `row-head-touch`) follow the screen, not the choice "Touch" in the editor. On a computer with a mouse the preview cannot show them; a phone or tablet does.
- The test reads what the components show in Chromium. In Firefox and WebKit it types every sixth value and checks that the theme changes and goes back.
