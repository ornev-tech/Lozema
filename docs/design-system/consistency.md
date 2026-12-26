# Are all components one family?

Measured on 2026-12-25 in Chromium, on every page of the library at that time (182), in Arabic, in the default theme and at 1300 pixels. The new components of the second part came later; the test below looks at them by itself.

## Does a change of the tokens reach every component?

All shared tokens were changed at once, and every value that a browser computes was compared before and after: colors, borders, fills, shadows, fonts, sizes, weights, line heights, corners, room, and times. `tests/browser/consistency.test.ts` does it on every change and fails for a value that stays without a reason. The reasons stand in `tests/design/consistency.mjs`.

| Found | Repair |
| --- | --- |
| 1 pixel written by hand for the borders of 14 parts, such as Kanban, the upload area, the map and the simple table, for the application's own pages and for the library site | `--lozema-line` or `--lozema-border-width`. The rule `css-raw-line` keeps it so |
| Weights of letters written as 400, 500, 600 and 700 | Tokens. The rule `css-raw-weight` keeps it so |
| Heads of the tables below charts, of the map and of the pivot table were 700, all others 600. At 700 the Latin figures come from another font, because the font of the figures has no such file | 600 everywhere |
| The found letters in a list of choices were 700, for the same reason wrong with figures | 600 |
| Fields that the framework draws changed their edge in 250 ms, ours in 120 | The token for fast motion |
| Quiet text on an entry of a list under the pointer had a contrast of 4.05 in Haly White, below 4.5 | The darker quiet color that the theme already has for chosen parts. The pair is in `tests/tokens/color-pairs.ts` now |
| Keys in the search button used the plain font of the browser | The token for code |

## Is everything the same size?

| What | Values | Exceptions and why |
| --- | --- | --- |
| Letters | 14, 13, 16 and 24 pixels, and 10 in the count on the bell | 28 for the figures of the dashboard, 18 in the gauge: tokens too |
| Weights | 400, 500, 600 | 700 only in the large figures of the dashboard and the tabs that the framework draws |
| Corners | 4 and 6, round ends | 10 for cards that float |
| Borders | 1 pixel | 2 for ToggleButton, a chosen thumbnail, Spinner and StatusTracker, 3 for the line of a step |
| Shadows | Three, by height | Rings of today, of a chosen card and of a chosen row are drawn as shadows |
| Buttons | 32 pixels, small 28 | 34 in the frame of the application, as approved. A button inside a field is as high as the field without its border |
| Fields | 32 | In Arabic they were 32.4, because of the taller lines, beside a choice and a button of 32. Repaired |
| Icons | 1.15 of the letters beside them (16.1), 14.9 beside small letters | 20 in the rail and the header, 32 in empty states |
| Label to field | 4 pixels, 5 with the mark of a required field | 3 in pairs such as from and to, whose labels are small |
| Focus | 2 pixels, 2 away | White on the dark header. Inside where a part would cut the ring off |
| Disabled | One color, the same pointer | - |
| Error | One color for edge and words, 13 pixels | - |
| Motion | 120, 200 and 320 ms | 150 in the tabs that the framework draws |

## Not changed on purpose

- No value of a theme and nothing in the frame of the application.
- 2 pixels between small parts, such as the entries of the menu, have no token. They are listed with their reason in [fixed-sizes.md](fixed-sizes.md).
- The tabs and the row heights that the free framework measures itself.
