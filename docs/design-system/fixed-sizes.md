# Sizes that are written as numbers

Made by `node tests/design/fixed-sizes.mjs`. Do not edit it by hand.

The shared style sheets take their sizes from [tokens](tokens.md). 391 sizes in 64 of 81 style sheets are numbers on purpose, for the reasons below. `pnpm check:design` fails for a number without a reason.

## Width of the window or of a part

A media or container query cannot read a token. 768 and 767 pixels part phone and tablet, 992 and 1200 are the steps of the layout grid.

42 places. Sizes: 2.5rem, 6rem, 6.1rem, 15rem, 20rem, 26rem, 30rem, 32rem, 40rem, 600px, 640px, 760px, 767px, 767.98px, 768px, 991px, 992px, 1200px.

| Style sheet | What |
| --- | --- |
| `Bridge/theme/dialogs.css` | `@media (max-width: 767.98px)` |
| `Bridge/theme/form.css` | `@media (max-width: 760px)` |
| `Bridge/theme/page.css` | `@media (min-width: 768px)` |
| `Bridge/theme/utilities.css` | `@media (max-width: 767.98px)` |
| `Core/components/actions/button.css` | `@media (max-width: 767px)` |
| `Core/components/advanced-data/advanced-data.css` | `@media (max-width: 640px)` |
| `Core/components/advanced-forms/advanced-forms.css` | `@media (max-width: 767px)`<br>`@media (min-width: 768px)` |
| `Core/components/business-charts/business-charts.css` | `@container (max-width: 30rem)` |
| `Core/components/comparison/comparison.css` | `@media (max-width: 767px)` |
| `Core/components/content/content.css` | `@container (min-width: 20rem)`<br>`@container (min-width: 32rem)` |
| `Core/components/event-calendar/event-calendar.css` | `@media screen and (max-width: 767px)`<br>`@container (max-height: 2.5rem)`<br>`@media (min-width: 768px)` |
| `Core/components/feedback/message.css` | `@media (max-width: 767px)` |
| `Core/components/fields/text/field.css` | `@media (min-width: 768px)`<br>`@media (max-width: 767px)` |
| `Core/components/file-manager/file-manager.css` | `@container (max-width: 40rem)`<br>`@container (max-width: 26rem)` |
| `Core/components/filters/filter.css` | `@media (max-width: 767px)` |
| `Core/components/forms/form.css` | `@media (min-width: 768px)`<br>`@media (max-width: 767px)` |
| `Core/components/kanban/kanban.css` | `@media (max-width: 767px)` |
| `Core/components/layout/columns.css` | `@media (min-width: 768px)`<br>`@media (min-width: 1200px)` |
| `Core/components/overlays/dialog.css` | `@media (min-width: 768px)`<br>`@media (max-width: 767px)` |
| `Core/components/planning/planning.css` | `@container (max-width: 40rem)` |
| `Core/components/rules/rules.css` | `@media (max-width: 767px)` |
| `Core/components/shell/page-head.css` | `@media (min-width: 768px)` |
| `Core/components/shell/shell.css` | `@container lz-search (max-width: 15rem)`<br>`@media (min-width: 992px)`<br>`@media (min-width: 1200px)`<br>`@media (max-width: 991px)`<br>`@container lz-side (min-width: 6.1rem)`<br>`@container lz-side (max-width: 6rem)`<br>`@media (min-width: 768px)`<br>`@media (max-width: 767px)` |
| `Core/components/simple-table/simple-table.css` | `@media (min-width: 768px)` |
| `Core/components/tour/tour.css` | `@media (width < 600px)` |

## Paper

A printed page has centimetres and points, and no theme.

1 places. Sizes: 1px.

| Style sheet | What |
| --- | --- |
| `Bridge/theme/print.css` | `border-block-end: 1px solid var(--lozema-grid-line)` |

## Hidden, but read out

One pixel is the known way to hide words from the eye and keep them for a screen reader.

16 places. Sizes: 1px.

| Style sheet | What |
| --- | --- |
| `Core/base/type.css` | `inline-size: 1px`<br>`block-size: 1px` |
| `Core/components/actions/button.css` | `inline-size: 1px` |
| `Core/components/actions/menu.css` | `block-size: 1px` |
| `Core/components/filters/filter.css` | `inline-size: 1px`<br>`block-size: 1px` |
| `Core/components/forms/form.css` | `inline-size: 1px`<br>`block-size: 1px` |
| `Core/components/planning/planning.css` | `inline-size: calc(18rem + 1px + var(--lz-width))`<br>`inline-size: 1px`<br>`block-size: 1px` |
| `Core/components/shell/shell.css` | `inline-size: 1px`<br>`block-size: 1px` |

## Line and mark

One to three pixels: a stripe at the edge, the sign inside a box, the distance of the focus ring, or the correction for a border. Usual borders use `--lozema-line`; these mean something, so a theme with wider borders must not change them.

147 places. Sizes: -3px, -2px, -1px, 1px, 2px, 3px.

| Style sheet | What |
| --- | --- |
| `Bridge/theme/buttons.css` | `min-block-size: calc(var(--lozema-control-height) - 2px)`<br>`gap: 2px`<br>`padding: 2px`<br>`inline-size: calc(var(--lozema-control-height) - 2px)`<br>`block-size: calc(var(--lozema-control-height) - 2px)` |
| `Bridge/theme/calendar.css` | `outline-offset: -2px`<br>`line-height: calc(var(--lozema-space-9) - 2px)` |
| `Bridge/theme/checks.css` | `border-width: 0 2px 2px 0`<br>`transform: translateY(-1px) rotate(45deg)`<br>`block-size: 2px`<br>`outline-offset: 2px`<br>`padding: 2px` |
| `Bridge/theme/filters.css` | `border-inline-start-width: 1px` |
| `Bridge/theme/form.css` | `outline-offset: -2px` |
| `Bridge/theme/grid-alone.css` | `border-inline-end-width: 1px` |
| `Bridge/theme/grid.css` | `outline-offset: -2px`<br>`border-inline-end-width: min(1px, var(--sg-start-width, 1px))`<br>`border-inline-start-width: min(1px, var(--sg-end-width, 1px))`<br>`line-height: calc(var(--sg-cell-height, 30px) - 1px)`<br>`line-height: calc(var(--lozema-badge-height) - 2px)`<br>`outline: 1px solid var(--lozema-danger-field)`<br>`border: 2px dashed var(--lozema-border-focus)`<br>`outline-offset: -1px` |
| `Bridge/theme/menus.css` | `padding: 2px var(--lozema-space-3)`<br>`outline-offset: -2px`<br>`padding: var(--lozema-space-1-5) var(--lozema-space-3) 2px`<br>`border-block-end: 2px solid transparent` |
| `Bridge/theme/rich-text.css` | `gap: 2px` |
| `Bridge/theme/select.css` | `margin: 2px` |
| `Bridge/theme/variables.css` | `--s-input-inner-height: calc(var(--lozema-control-height) - 2px)` |
| `Core/base/focus.css` | `outline-offset: 2px` |
| `Core/base/forced-colors.css` | `border-inline-end: 1px solid CanvasText`<br>`border-block-end: 1px solid CanvasText`<br>`outline: 1px solid Highlight`<br>`outline-offset: -1px` |
| `Core/components/actions/button.css` | `border: 2px solid var(--lozema-button-text)`<br>`padding-inline: calc(var(--lozema-button-pad) - 1px)`<br>`border: 2px solid var(--lozema-border-default)`<br>`margin-inline-start: -1px`<br>`gap: 2px`<br>`padding: 2px`<br>`outline: 1px solid var(--lozema-border-default)` |
| `Core/components/actions/menu.css` | `padding: 2px var(--lozema-space-3)`<br>`outline-offset: -3px`<br>`padding: var(--lozema-space-1-5) var(--lozema-space-3) 2px` |
| `Core/components/advanced-data/advanced-data.css` | `inline-size: max(2px, var(--lz-value))`<br>`outline-offset: -2px` |
| `Core/components/advanced-forms/advanced-forms.css` | `border: 2px solid var(--lozema-accent)`<br>`inline-size: 2px`<br>`margin-inline-start: -1px`<br>`box-shadow: inset 0 0 0 1px var(--lozema-text-muted)`<br>`border-block-start: 2px solid`<br>`border-inline-start: 3px solid var(--lozema-accent)` |
| `Core/components/charts/charts.css` | `outline-offset: 2px`<br>`gap: 2px var(--lozema-space-2)`<br>`gap: 2px var(--lozema-space-3)` |
| `Core/components/content/content.css` | `border-block-start: 3px solid var(--lozema-info-text)`<br>`border-block-start: 3px solid var(--lozema-success-text)`<br>`border-block-start: 3px solid var(--lozema-warning-text)`<br>`border-block-start: 3px solid var(--lozema-danger-text)`<br>`box-shadow: inset 0 0 0 1px var(--lozema-accent)`<br>`inset-block: calc(var(--lozema-space-8) + 2px) 2px`<br>`border: 2px solid var(--lozema-border-control)`<br>`inset-block: calc(var(--lozema-space-8) + 2px) calc(2px - var(--lozema-space-4))`<br>`inset-inline-start: calc(var(--lozema-space-8) / 2 - 1px)`<br>`border-inline-start: 2px solid var(--lozema-border-default)`<br>`inset-block: calc(var(--lozema-space-8) / 2 - 1px) auto`<br>`border-block-start: 2px solid var(--lozema-border-default)` |
| `Core/components/diagram/diagram.css` | `border: 2px solid var(--lozema-bg-surface)` |
| `Core/components/event-calendar/event-calendar.css` | `border-inline-start: 3px solid var(--lozema-border-control)`<br>`gap: 2px`<br>`margin-block-start: 2px`<br>`background: repeating-linear-gradient(to bottom, transparent 0 calc(var(--lozema-space-12) - 1px), var(--lozema-border-subtle) calc(var(--lozema-space-12) - 1px) var(--lozema-space-12))`<br>`padding: 1px`<br>`border-block-start: 2px solid var(--lozema-danger-text)` |
| `Core/components/extras/extras.css` | `outline-offset: 2px`<br>`border: 2px solid transparent` |
| `Core/components/feedback/status.css` | `inset-block-start: 1px`<br>`inset-inline-end: 1px`<br>`padding-inline: 2px` |
| `Core/components/fields/choice/check.css` | `border-width: 0 2px 2px 0`<br>`transform: translateY(-1px) rotate(45deg)`<br>`block-size: 2px`<br>`padding: 2px`<br>`box-shadow: 0 0 0 1px var(--lozema-accent)` |
| `Core/components/fields/choice/combo.css` | `padding-block: 2px` |
| `Core/components/fields/date/date.css` | `border-spacing: 1px`<br>`box-shadow: inset 0 0 0 1px var(--lozema-text-muted)`<br>`gap: 2px` |
| `Core/components/fields/text/field.css` | `min-inline-size: calc(var(--lozema-control-height) - 2px)` |
| `Core/components/fields/text/upload.css` | `gap: 2px var(--lozema-space-3)` |
| `Core/components/file-manager/file-manager.css` | `outline-offset: -2px` |
| `Core/components/forms/form.css` | `border-block-start-width: 3px`<br>`border-inline-start-width: 3px` |
| `Core/components/grid-panels/grid-panels.css` | `outline-offset: -2px` |
| `Core/components/heatmap/heatmap.css` | `border-spacing: 2px`<br>`gap: 2px` |
| `Core/components/kanban/kanban.css` | `border: 2px dashed var(--lozema-border-focus)` |
| `Core/components/layout/panels.css` | `border-width: 2px` |
| `Core/components/planning/planning.css` | `background: repeating-linear-gradient(to right, var(--plan-line) 0 1px, transparent 1px calc(100% / var(--lz-columns))), linear-gradient(to right, var(--plan-rest) var(--lz-min), transparent var(--lz-min) var(--lz-value), var(--plan-rest) var(--lz-value))`<br>`padding-inline-end: 1px`<br>`border-inline-start: 2px solid var(--lozema-danger-text)`<br>`border-inline-start-width: 3px`<br>`gap: 2px`<br>`margin-block: -1px`<br>`inset-inline-start: calc(18rem + 1px)` |
| `Core/components/reading/reading.css` | `box-shadow: inset 3px 0 0 var(--lozema-accent)` |
| `Core/components/rich-text/rich-text.css` | `gap: 2px` |
| `Core/components/shell/page-head.css` | `outline-offset: -2px`<br>`border-block-end: 2px solid transparent`<br>`gap: 2px` |
| `Core/components/shell/shell.css` | `box-shadow: inset 0 -1px var(--lozema-header-edge)`<br>`gap: 2px`<br>`outline-offset: -2px` |
| `Core/components/simple-table/simple-table.css` | `outline: 2px solid Highlight`<br>`outline-offset: -2px`<br>`border-block-start: 1px solid CanvasText` |
| `Core/components/special-charts/special-charts.css` | `outline-offset: -2px`<br>`gap: 2px`<br>`border: 2px solid var(--lozema-accent)`<br>`outline-offset: 2px`<br>`border: 2px solid Highlight` |
| `Core/components/tour/tour.css` | `outline: 2px solid var(--lozema-border-focus)`<br>`outline: 3px solid Highlight` |

## Follows the letters

In em, so it grows with the text beside it.

56 places. Sizes: -0.2em, 0.2em, 0.3em, 0.35em, 0.5em, 0.6em, 0.65em, 0.8em, 0.9em, 1em, 1.1em, 1.15em, 1.2em, 1.25em, 1.4em, 1.5em, 1.6em, 1.7em, 2.75em, 3em, 3.5em, 4em, 5em, 6em, 16em, 20em, 24em, 50em.

| Style sheet | What |
| --- | --- |
| `Bridge/theme/buttons.css` | `font-size: 1.15em` |
| `Bridge/theme/checks.css` | `inline-size: 0.35em`<br>`block-size: 0.65em`<br>`inline-size: 0.65em`<br>`inline-size: 0.5em`<br>`block-size: 0.5em` |
| `Bridge/theme/dialogs.css` | `inline-size: 1em`<br>`block-size: 1em` |
| `Bridge/theme/fields.css` | `font-size: 1.15em` |
| `Bridge/theme/filters.css` | `inline-size: 16em`<br>`inline-size: 20em`<br>`padding-inline-end: 6em`<br>`font-size: 1em`<br>`max-inline-size: 5em` |
| `Bridge/theme/form.css` | `inline-size: 1em`<br>`block-size: 1em`<br>`margin-block-start: 0.2em` |
| `Bridge/theme/grid.css` | `inline-size: 4em` |
| `Bridge/theme/messages.css` | `inline-size: 1.25em`<br>`block-size: 1.25em` |
| `Bridge/theme/page.css` | `font-size: 1em` |
| `Bridge/theme/select.css` | `inset-block-start: calc(50% - 0.5em)` |
| `Bridge/theme/variables.css` | `--s-tool-icon-size: 1.15em` |
| `Core/components/actions/button.css` | `inline-size: 1.15em`<br>`block-size: 1.15em` |
| `Core/components/actions/menu.css` | `inline-size: 1.15em` |
| `Core/components/document-viewer/document-viewer.css` | `min-inline-size: 3em`<br>`max-inline-size: 50em`<br>`margin: 0 0 0.6em`<br>`margin-block-start: 1em`<br>`font-size: 1.1em`<br>`font-size: 1.7em`<br>`font-size: 1.4em`<br>`font-size: 1.2em`<br>`padding-inline-start: 1.6em`<br>`margin-block: 1.5em`<br>`margin-block-end: 0.8em`<br>`padding: 0.35em 0.6em`<br>`max-inline-size: 24em`<br>`padding: 0.3em 0.6em` |
| `Core/components/feedback/message.css` | `margin-block-start: 0.2em` |
| `Core/components/feedback/status.css` | `block-size: 0.9em` |
| `Core/components/fields/choice/check.css` | `inline-size: 0.35em`<br>`block-size: 0.65em`<br>`inline-size: 0.65em`<br>`inline-size: 0.5em`<br>`block-size: 0.5em` |
| `Core/components/fields/text/field.css` | `margin-block-start: 0.2em` |
| `Core/components/file-manager/file-manager.css` | `inline-size: 2.75em`<br>`inline-size: 3.5em` |
| `Core/components/messages/messages.css` | `margin-block-start: 0.2em` |
| `Core/components/shell/shell.css` | `margin-block-start: 0.2em` |
| `Core/icons/icon.css` | `vertical-align: -0.2em` |

## Arrow of a select

The arrow is drawn from two gradients of 4 pixels, and its place belongs to that drawing.

8 places. Sizes: 0.4rem, 0.75rem, 1.75rem, 4px.

| Style sheet | What |
| --- | --- |
| `Core/components/fields/choice/combo.css` | `padding-inline-start: 0.4rem`<br>`--at: calc(100% - 0.75rem)`<br>`padding-inline: var(--lozema-field-pad) 1.75rem`<br>`background-position: calc(var(--at) - 4px) 50%, var(--at) 50%`<br>`background-size: 4px 4px`<br>`--at: 0.75rem`<br>`background-position: var(--at) 50%, calc(var(--at) + 4px) 50%` |

## Size of an icon

The three sizes that `Icon` offers by number: 16, 20 and 24 pixels.

3 places. Sizes: 1rem, 1.25rem, 1.5rem.

| Style sheet | What |
| --- | --- |
| `Core/icons/icon.css` | `--lz-icon-size: 1rem`<br>`--lz-icon-size: 1.25rem`<br>`--lz-icon-size: 1.5rem` |

## Height of one line in a field

Keeps the first line of a text area on the line of a text field. The height itself is `--lozema-control-height`.

2 places. Sizes: 0.2rem, 0.4rem.

| Style sheet | What |
| --- | --- |
| `Core/components/fields/text/field.css` | `padding: min(0.2rem, (var(--lozema-control-height) - 2 * var(--lozema-border-width) - 1lh) / 2) var(--lozema-field-pad)`<br>`padding-block: 0.4rem` |

## Smallest height of a row to press

A row in a list of results, a legend or an accordion stays large enough in the compact density.

3 places. Sizes: 1.5rem, 2.5rem.

| Style sheet | What |
| --- | --- |
| `Core/components/charts/charts.css` | `min-block-size: 1.5rem` |
| `Core/components/content/content.css` | `min-block-size: max(var(--lozema-control-height), 2.5rem)` |
| `Core/components/search/search.css` | `min-block-size: max(var(--lozema-menu-item), 2.5rem)` |

## Measures of a drawing

The nodes of a diagram stand on lines that are worked out in the same pixels, `WIDTH` and `HEIGHT` in `diagram/layers.ts`. A token would part them from their lines.

2 places. Sizes: 56px, 168px.

| Style sheet | What |
| --- | --- |
| `Core/components/diagram/diagram.css` | `inline-size: 168px`<br>`block-size: 56px` |

## Room for content

From here on a column moves to the next line, a list scrolls, or a menu stops growing. It depends on what stands inside, not on the theme, and is in rem, so it grows with the letters.

111 places. Sizes: 5rem, 5.5rem, 6rem, 7rem, 7.5rem, 8rem, 9rem, 9.5rem, 10rem, 10.5rem, 11rem, 12rem, 13rem, 14rem, 16rem, 17rem, 18rem, 20rem, 22rem, 24rem, 26rem, 28rem, 32rem, 36rem, 38rem, 40rem, 44rem.

| Style sheet | What |
| --- | --- |
| `Bridge/theme/form.css` | `--lz-caption: 9.5rem`<br>`flex-basis: 8rem` |
| `Bridge/theme/rich-text.css` | `min-block-size: 10rem` |
| `Core/components/advanced-data/advanced-data.css` | `flex: 1 1 14rem`<br>`min-inline-size: 12rem`<br>`max-inline-size: min(22rem, 90vw)`<br>`grid-template-columns: repeat(auto-fill, minmax(min(100%, 10.5rem), 1fr))`<br>`max-block-size: 16rem`<br>`grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr))`<br>`max-block-size: 18rem`<br>`flex: 1 1 9rem`<br>`grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr))`<br>`max-block-size: 9rem` |
| `Core/components/advanced-data/viewer.css` | `block-size: min(60vh, 32rem)` |
| `Core/components/advanced-forms/advanced-forms.css` | `min-inline-size: 11rem`<br>`grid-template-columns: minmax(0, 1fr) minmax(5.5rem, 8rem)`<br>`inline-size: min(17rem, 80vw)`<br>`max-block-size: 14rem`<br>`inline-size: min(22rem, 80vw)`<br>`max-block-size: 18rem`<br>`block-size: 14rem`<br>`flex: 1 1 9rem`<br>`max-inline-size: 18rem` |
| `Core/components/arrange/arrange.css` | `grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr))` |
| `Core/components/charts/charts.css` | `max-block-size: 20rem`<br>`grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr))` |
| `Core/components/combined-fields/combined-fields.css` | `grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr))` |
| `Core/components/comparison/comparison.css` | `min-inline-size: 9rem`<br>`min-inline-size: 7rem` |
| `Core/components/content/content.css` | `min-inline-size: 8rem`<br>`flex: 1 1 9rem`<br>`grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr))` |
| `Core/components/diagram/diagram.css` | `max-inline-size: 14rem` |
| `Core/components/document-viewer/document-viewer.css` | `block-size: var(--lz-height, min(80vh, 44rem))`<br>`flex: 1 1 8rem`<br>`inline-size: 10rem` |
| `Core/components/event-calendar/event-calendar.css` | `flex: 1 1 12rem`<br>`min-inline-size: 12rem`<br>`max-inline-size: 20rem`<br>`block-size: 7.5rem`<br>`max-block-size: 38rem`<br>`grid-template-columns: auto repeat(7, minmax(8rem, 1fr))`<br>`grid-template-columns: 14rem minmax(0, 1fr)` |
| `Core/components/extras/extras.css` | `max-inline-size: 36rem`<br>`max-inline-size: 40rem`<br>`max-block-size: 20rem` |
| `Core/components/fields/choice/check.css` | `grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr))` |
| `Core/components/fields/choice/combo.css` | `flex: 1 1 5rem`<br>`max-block-size: min(20rem, 100dvh - 2 * var(--lozema-space-2))` |
| `Core/components/fields/date/date.css` | `grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr))` |
| `Core/components/file-manager/file-manager.css` | `flex: 1 1 12rem`<br>`max-inline-size: 20rem`<br>`max-inline-size: 16rem`<br>`inline-size: 7.5rem`<br>`inline-size: 11rem`<br>`grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr))`<br>`block-size: 5rem`<br>`min-block-size: 14rem` |
| `Core/components/filter-set/filter-set.css` | `min-inline-size: min(16rem, 100vw - 4 * var(--lozema-space-4))` |
| `Core/components/filters/filter.css` | `flex: 1 1 9rem`<br>`flex: 2 1 14rem`<br>`flex: 3 1 16rem`<br>`flex-basis: 8rem` |
| `Core/components/forms/form.css` | `grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr))`<br>`scroll-padding-block-end: 8rem`<br>`grid-template-columns: minmax(0, 1fr) minmax(0, 16rem)`<br>`grid-template-columns: minmax(10rem, 1fr) 3fr` |
| `Core/components/grid-panels/grid-panels.css` | `max-block-size: min(24rem, 50vh)`<br>`min-inline-size: 8rem`<br>`min-inline-size: 12rem`<br>`max-block-size: 12rem`<br>`grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr))`<br>`contain-intrinsic-size: auto 11rem` |
| `Core/components/kanban/kanban.css` | `flex: 1 0 17rem`<br>`inline-size: 17rem`<br>`max-inline-size: 24rem`<br>`max-block-size: 9rem`<br>`min-block-size: 6rem`<br>`contain-intrinsic-block-size: auto 7rem`<br>`max-block-size: calc(100dvh - 8rem)`<br>`flex: 0 0 min(80vw, 20rem)` |
| `Core/components/messages/messages.css` | `inline-size: min(26rem, 100vw - 5 * var(--lozema-space-4))`<br>`max-block-size: min(22rem, 60dvh)` |
| `Core/components/overlays/dialog.css` | `grid-template-columns: minmax(0, 1fr) minmax(0, 18rem)` |
| `Core/components/planning/planning.css` | `flex: 1 1 12rem`<br>`min-inline-size: calc(10rem + var(--lz-columns) * 2 * var(--lozema-space-9))`<br>`min-inline-size: calc(10rem + var(--lz-columns) * 8rem)`<br>`inline-size: 10rem`<br>`min-inline-size: 14rem`<br>`max-block-size: 40rem`<br>`inline-size: calc(18rem + 1px + var(--lz-width))`<br>`inline-size: 18rem`<br>`inset-inline-start: calc(18rem + 1px)` |
| `Core/components/rich-text/rich-text.css` | `flex: 0 1 10rem`<br>`inline-size: min(20rem, 80vw)`<br>`min-block-size: 10rem` |
| `Core/components/rules/rules.css` | `grid-template-columns: 5rem minmax(0, 1fr)`<br>`max-inline-size: 28rem` |
| `Core/components/shell/page-head.css` | `max-inline-size: 16rem`<br>`flex: 1 1 16rem`<br>`grid-template-columns: 14rem minmax(0, 1fr)` |
| `Core/components/shell/shell.css` | `min-inline-size: 12rem`<br>`inline-size: min(24rem, 100vw - 2 * var(--lozema-space-2))` |
| `Core/components/simple-table/simple-table.css` | `grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr))` |
| `Core/components/special-charts/special-charts.css` | `max-inline-size: 11rem` |
| `Core/components/tour/tour.css` | `inline-size: min(22rem, 100vw - 2 * var(--lozema-space-4))` |
