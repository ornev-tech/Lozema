# Design tokens

Every shared look comes from a CSS variable that starts with `--lozema-`. A component never writes a color, and it writes a number only for the reasons in [fixed-sizes.md](fixed-sizes.md).

## Where they stand

| File in `src/Lozema.Core/` | What it holds | Does a theme change it? |
| --- | --- | --- |
| `tokens/palette.css` | The palettes. Only themes read them, never a component | No |
| `themes/*.css` | Colors and shadows by role: background, text, border, status, chart | Yes, that is a theme |
| `tokens/scale.css` | Space, type, line heights by language, heights by density, layers, motion | Only a theme of your own |
| `tokens/layout.css` | Frame of the application, widths of dialogs and panels, smallest targets | Only a theme of your own |
| `tokens/component-defaults.css` | Values of single components. Most point at a shared token | Where a theme needs it |

The library shows them at work: colors, type, icons, and since DS-10 spacing, elevation, motion, layout grid, theme provider and focus ring.

## By purpose

| Purpose | Tokens |
| --- | --- |
| Space | `space-0` to `space-14` |
| Heights, by density | `control-height`, `menu-item`, `grid-row`, `grid-header`, `field-gap`, `control-font` |
| Rows of data grids | `row-compact`, `row-comfortable`, `row-touch`, and the same with `row-head-` |
| Room inside a component | `button-pad`, `field-pad`, `card-pad`, `dialog-pad`, `cell-pad` |
| Borders | `border-width`, `border-style`, and `line`, which is both |
| Corners | `radius-xs`, `-sm`, `-md`, `-lg`, `-full`, `-dialog` |
| Elevation | `shadow-card`, `shadow`, `shadow-panel`, `shadow-dialog` |
| Focus | `focus-width`, `border-focus`, `header-focus`, `ring-field`, `ring-width` |
| Type | `font`, `font-number`, `font-code`, and size, weight and line of `caption`, `body`, `body-strong`, `section`, `dialog-title`, `page-title`, `figure`, `code`; `weight-medium`, `button-weight`, `letter-spacing` |
| Icons | `icon-size`, `icon-header`, `icon-nav`, `icon-nav-stroke` |
| Motion | `motion-fast`, `motion-base`, `motion-slow`, `motion-ease-out`, `motion-spin`, `motion-pulse` |
| Layers | `layer-sticky`, `-header`, `-drawer`, `-dialog`, `-popover`, `-toast` |

## Added by DS-10

`border-width`, `border-style`, `line`, `focus-width`, `weight-medium`, `letter-spacing`, `icon-size`, `button-weight`, the five `-pad` tokens and the six row heights. Their defaults are the numbers that stood in the style sheets before, so nothing looks different: the computed styles of all 134,216 elements on 244 pages of the library were compared before and after, and none differed. The locked colors were not touched.

## Rules

1. A border is `border: var(--lozema-line) var(--lozema-border-…)`: width and style from one token, color from its role.
2. A new token needs a component that uses it. If people should be able to change it in the [theme editor](../theme-editor/README.md), it also needs a line in `docs/theme-editor/sizes.ts`; colors are found by themselves.
3. The values of the approved themes are locked. `tests/tokens` compares each of them with the approved list.
4. A number is allowed for a reason that `tests/design/fixed-sizes.mjs` names. `pnpm check:design` fails for any other.
