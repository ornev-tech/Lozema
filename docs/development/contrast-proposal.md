# Contrast corrections

**Approved by the owner on 2026-12-23, 07:31 UTC, and built:** "Correct both themes" for the values below, and "Logo and notification count" for the official red in Haly Red. The columns "Now" show the values before the change.

The goal is WCAG 2.2 AA: 4.5:1 for text, 3:1 for icons, field edges, focus and chart marks. "Worst ratio" is the lowest ratio over every surface in the checks where the color is used.

## Haly White

Quiet text (`text-muted`, `#6e6e6e`) is too weak on a chosen row.

| Surface | Now | With `text-secondary`, `#4f4f4f` |
|---|---|---|
| Chosen row, `#e0edff` | 4.30 | 6.91 |
| Chosen row under the pointer, `#c2daff` | 3.59 | 5.76 |

**Correction:** on chosen rows, cards and days, quiet text uses the existing color `text-secondary`, through the token `text-muted-chosen`. No token value changes, and quiet text elsewhere stays as approved.

The other way is to darken `text-muted` everywhere, to `#5e5e5e` or darker. That changes hints and captions on every page, so it is not recommended.

## Haly Blue Classic

| Token | Used for | Now | Worst ratio | Proposed | Worst ratio |
|---|---|---|---|---|---|
| `text-link` | links | `#0d6efd` | 3.84 | `#0b5ed7` | 4.98 |
| `text-placeholder` | hint in an empty field | `#777777` | 4.48 | `#6c757d` | 4.69 |
| `text-section` * | card titles, section titles, side menu sections | `#39a7b9` | 2.70 | `#087990` | 4.82 |
| `nav-active-text`, `nav-hover-text` | side menu, current and under the pointer | `#007eff` | 3.87 | `#2671cb` | 4.88 |
| `tab-text` | tabs | `#7f8bb5` | 3.35 | `#616a9f` | 5.16 |
| `tab-active` | current tab and its line | `#3c78ff` | 3.76 | `#2671cb` | 4.64 |
| `bg-option` | chosen list option, white text | `#3875d7` | 4.47 | `#2671cb` | 4.88 |
| `border-control` | edges of fields and boxes | `#d5dce0` | 1.32 | `#7f8bb5` | 3.19 |
| `ring-field` * | ring of the field in use | `#2671cb` at 25% | 1.41 | `#0d6efd` | 4.50 |
| `ring-field-invalid` * | ring of a wrong field in use | `#2671cb` at 25% | 1.41 | `#dc3545` | 4.53 |
| `field-focus-edge` | edge of the field in use | `#d5dce0` | 1.39 | `#0d6efd` | 4.50 |
| `danger-text` | error text | `#dc3545` | 4.31 | `#bb2d3b` | 5.63 |
| `warning-solid` | warning icon | `#ffc107` | 1.63 | `#997404` | 4.33 |
| `toast-success-bg` | success message, white text | `#51a351` | 3.13 | `#198754` | 4.53 |
| `chart-2` | chart | `#fd7e14` | 2.57 | `#d9680a` | 3.54 |
| `chart-4` | chart | `#20c997` | 2.13 | `#189a74` | 3.55 |

All proposed colors are already in the palette, except the two chart colors, which are darker forms of the same color. The largest visible change is the field edge.

With these values, every pair in `tests/tokens/color-pairs.ts` that WCAG covers reaches its limit in this theme.

\* These four pairs were missing from the automatic check at first. They are in it now.

Testing the approved values found one more weak color: `code-text`, `#d63384` on `bg-subtle`, had 4.27. The owner chose "Use Haly Blue's pink" on 2026-12-23, 08:16 UTC, so it is `#c62077` now, as in Haly Blue. No weak pair is left in any theme.

## Haly Red

No pair is weak. The official red `#e52405` is the logo color in every theme. White on it has 4.58, enough for text. As text it has 4.58 on white but only 4.36 on the page background, so it is not suitable for error text there. Errors use `#b3311f`, with 5.93 on the page.

The notification count has this red too (`count-bg`), instead of `#e20202`. Delete buttons and errors keep `#b3311f`.

## What changed in the locked lists

- `locked-blue-tokens.json`: 30 of 2,136 values, which are 15 tokens in two languages, all in Haly Blue Classic. Haly Blue, Haly Blue Dark and high contrast have no changed value.
- `approved-tokens.json`: 54 of 6,076 values. 40 are Haly Blue Classic, with three tokens that follow others (`nav-hover-text`, `nav-section`, `tab-line`) and the two focus tokens that had only a default before. The other 14 are the Haly Red color `hr-red-500`, which the file lists under every theme although only Haly Red uses it.
