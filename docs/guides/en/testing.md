# Testing

The checks of Lozema, and how to test an application that uses it.

## The checks of Lozema

| Command | Needs | Finds |
| --- | --- | --- |
| `pnpm test:unit` | nothing | Wrong results of functions |
| `pnpm test:browser` | Chromium | Wrong behavior, accessibility faults, sideways scrolling |
| `pnpm check:visual` | Chromium | Changes that can be seen |
| `pnpm check:speed` | Chromium | Slow answers to a press |
| `pnpm check:packages` | Chromium, internet | Packages that work here and nowhere else |
| `pnpm test:app` | .NET 10, PostgreSQL 18 | Faults of the admin application |

Run one file while you work:

```sh
pnpm exec vitest run --project browser tests/browser/actions.test.ts
```

Firefox and the engine of Safari:

```sh
pnpm exec playwright install firefox webkit
LZ_BROWSER=firefox pnpm test:browser
```

## Test an application that uses Lozema

Find parts by what a person sees or hears: the role and the name. Classes that begin with `lz-` can change.

```js
await page.getByRole('textbox', { name: 'Price' }).fill('1250');
await page.getByRole('button', { name: 'Save' }).click();
await page.getByText('Product saved').waitFor();
```

[application.mjs](../../../tests/packages/application.mjs) tests a whole application this way, in both languages and all themes.

## What a good test does

- It uses the component in a real browser, not a copy of the browser in memory.
- It checks Arabic and English.
- It waits for something to happen, never for a number of seconds.
- It has been seen to fail.

## What no test here covers

Real phones, screen readers used by people, and paper from a real printer. [ACCESSIBILITY-AND-SPEED.md](../../ACCESSIBILITY-AND-SPEED.md) says what was measured and how.
