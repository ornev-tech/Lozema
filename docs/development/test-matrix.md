# What is tested, where and when

The design system has more combinations than anybody can draw: 121 pages, two languages, seven widths, seven looks and three browsers would be 35,574 for the library alone. This table says which ones are looked at, when, and what is left out on purpose. The list for the pages stands in code, `tests/lib/library-matrix.mjs`; the tests run it and the page "How complete it is" counts from it.

| What | Combinations | When | A fault is |
| --- | --- | --- | --- |
| Every page of the library, `tests/browser/library.test.ts` | Arabic and English × 320, 390, 768, 1024, 1280, 1440, 1920 pixels; the page in six themes and high contrast at 320 pixels; the example in all of them on the same page | Every pull request, Chromium. After each merge that touches the components, Firefox and WebKit | A page wider than the screen; an axe finding (WCAG 2.2 A and AA); a script error or an error in the console; a file that is missing; a dead link; a broken picture; an empty example; an id that stands twice; a text without translation; anything underlined; a page that differs from what `pages.json` says |
| Every example in the playground, the same file | Arabic and English × hover, focus, pressed, disabled, busy, read-only, error, long, mixed and no content, touch with high contrast; 390 pixels | The same | The example disappears, a script error, a page wider than the screen |
| Every component alone, `tests/browser/library-keys.test.ts` | Arabic and English × the Tab key, the text spacing of WCAG 1.4.12 at 390 pixels, mixed text and numbers in Latin and in Arabic digits, the high contrast of Windows | The same; high contrast only in Chromium | The focus is not seen, is covered or cannot get out; text is cut off or the page grows wider than the screen; something that only a background says, such as a progress bar or the chosen day, is not seen any more; a date, an amount or a phone number turns around, two texts lie inside each other, a number stays in Latin digits |
| Components, `tests/browser/*.test.ts` | Arabic and English; what a person does with keys, pointer and finger | The same | What the name of the test says is not so |
| Pictures, `tests/visual` | 2,310: 55 scenes × six themes and high contrast × Arabic and English × desktop, tablet and phone | Every pull request, Chromium | Any pixel that differs from the target branch, unless the pull request has the label `design-change` and a reviewer has seen the marked pictures |
| Speed, `tests/budgets/speed.mjs` | Arabic and English on a browser slowed to a weak phone: eight components, the grid with 10,000 rows, the search and the playground of the library | Every pull request, Chromium | More than 200 ms from a press to the picture that answers it; more than 1 s for a sort |
| Size, `tests/budgets/budgets.json` | Every file that a browser downloads, and the script and styles of the library | Every pull request | A file above its limit |
| Completeness, `pnpm check:coverage` | 18 measures over 172 entries | Every pull request | More is missing than before |
| A new component, `library.test.ts` | Every component of every file in the `exports` of the package | Every pull request | No page, no example, or a property without words in one of the two languages. The build stops already when an example or the guidance is missing. A planted component proves that the test finds it |
| The application, `tests/app`, `pages.yml` | See [README.md](README.md) | Pull requests that touch it; Firefox and WebKit after the merge | See there |

## Why not everything everywhere

- **Widths and themes are not multiplied.** Themes differ in colors and in a few sizes, such as that of small text. So each page is measured in all widths in the default theme, in every theme at 320 pixels, where a larger size shows first, and its example is checked for contrast in all themes in one width.
- **Pictures only in Chromium.** Letters are drawn differently in each browser and on each machine. What a component does is tested in all three.
- **Firefox and WebKit after the merge.** GitHub runs only a few jobs at once, and these would hold up every pull request. The label `other-browsers` runs them on a pull request, and a pull request that changes how a component behaves should carry it.

## What no test here proves

- Nobody has used the library with a screen reader yet. axe finds only the faults that a program can see.
- WebKit on Linux is not Safari on an iPhone.
- A touch is simulated, and so is the high contrast of Windows.
- An address outside the library, such as a test file on GitHub, is not opened. The file itself must exist, or the build stops.

## Adding something

A component with its page and example is in every row above by itself, except the pictures: a scene needs a line in `tests/visual/scenes.mjs`. A new check needs a planted fault that it finds.
