# Groups of pages in folders of their own

Every folder here is one or more groups of the component library. The build and the tests find it by themselves: nothing outside the folder has to be changed.

## Files

| File | Needed | Exports |
| --- | --- | --- |
| `catalog.mjs` | yes | `groups`: a list of groups with their pages |
| `samples.tsx` | yes | one export for each page, named like the page |
| `usage.mjs` | yes | `usage`: the texts, by page |
| `code.mjs` | no | `code`: the code to show, by page |
| `props.mjs` | no | `propWords`: Arabic words for properties of React components, see `../props.mjs` |

## catalog.mjs

```js
export const groups = [{
  id: 'shell', order: 25, icon: 'panel', from: '@lozema/core', ar: 'إطار الصفحة', en: 'Page frame',
  tests: ['shell'], // files in tests/browser, without `.test.ts`
  parts: [{
    name: 'SideMenu', ar: 'القائمة الجانبية', en: 'Side menu', use: { ar: '…', en: '…' },
    ids: 'LZ-NAV-03', words: 'sidebar navigation', // found by the search
    adds: ['LZ-ADD-01'], // instead of `covers`: an entry of the second inventory, study/v2/additions.mjs
    covers: ['LZ-NAV-03'], // only entries of the inventory whose own working example stands on this page
  }],
}];
```

The groups of `../catalog.mjs` stand at `order` 10, 20, 30 and so on. A page may also have:

- `frame: true`: the example is a whole document. It is drawn in a frame everywhere, brings its own `<main>`, and has no copies in seven themes.
- `framework: true`: the frame also loads the style sheets and scripts of the admin framework, as an admin page does, so its global names are there.
- `tall: true`: something opens over the page and needs room.
- `later: true`: the part is large. The page of the theme editor with every component draws it after the others.
- `controls`: `[{ name, kind: 'boolean' | 'choice' | 'string' | 'number', values, start, words: [ar, en] }]`. The example receives them as `values`. `values` is only for `choice`.
- `api`: `[{ name, type, initial, required, event, words: [ar, en] }]`, a table of properties for something without TypeScript types of its own. The properties of a React component of the same name are read from its types.
- `permissions: [ar, en]`, `uses: ['Button', …]` (pages of the parts it is made of), `tests` (when they are others than those of the group), `status` (`preview`, `stable` or `deprecated`).

## samples.tsx

```tsx
/** @jsxImportSource react */
import type { Example, HtmlSample, Sample } from '../../samples';

export const Plain: Sample = ({ t }) => <p>{t('عربي', 'English')}</p>;
export const WithControls: Example = ({ t, values }) => <p>{values.state}</p>;
export const Markup: HtmlSample = {
  html: (t, values) => `<button class="lz-btn">${t('حفظ', 'Save')}</button>`,
  start: (element, { t, values }) => () => { /* stop */ },
};
```

The code of an example with controls is better written by hand, in `code.mjs`. The code of any other React example is cut from this file, with the words of the page in place of `t()`. All other code stands in `code.mjs`.

Every page has a script of its own with only the examples that it shows (`../entries.mjs`). Import what the examples need as you like: what the other pages of the folder use does not reach yours. Two rules keep it so. A sample file does nothing while it is only loaded, so its top level holds constants, functions and components. And what is heavy and seen only after a press comes with `import()`. `pnpm check:size` refuses a page over the limits of `tests/budgets/library.json`.

Where an example shows a state, `data-shows="busy"` stands on the element around it, several with a space between them. The build lists them as `shows` in `pages.json` and leaves them out of the code. For marks that come from a script, name them in `shows` of `catalog.mjs`.

## code.mjs

`export const code = { SideMenu: { html: lang => '…', csharp: '…', serenity: '…', react: '…', css: '…' } }`. Each is a text or a function of the language.

## usage.mjs

Like `../usage.mjs`, types in `../usage.d.mts`. Needed: `when`, `not`, `reader`, `arabic`, `near`, and `keys` where it takes any. Also `anatomy`, `responsive`, `performance`, `right`, `wrong`, `limits`, `changes`, `methods`. `omit: { csharp: [ar, en] }` gives the reason why a part of the page makes no sense here.

## pages.json

The build writes `docs/library/dist/site/pages.json`: for each page its group, `covers`, properties and events with their documentation in both languages, variants, states, `shows`, controls, sections per language, kinds of code, and tests.
