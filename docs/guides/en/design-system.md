# Design system

Tokens, sizes and rules that make every page look like one application.

## Tokens

A token is a named value, such as `--lozema-bg-surface`. Components use tokens only, never a fixed color or size, so one change of a token reaches everything. Your own styles should do the same.

```css
.my-panel {
  padding: var(--lozema-space-4);
  border: 1px solid var(--lozema-border-subtle);
  border-radius: var(--lozema-radius-lg);
  background: var(--lozema-bg-surface);
  color: var(--lozema-text-primary);
}
```

| Group | Examples | Where |
| --- | --- | --- |
| Colors by role | `bg-*`, `text-*`, `border-*`, `action-*`, `success-*`, `danger-*`, `chart-*` | `src/Lozema.Core/themes/` |
| Distances | `space-1` (4 px) to `space-12` (48 px) | `tokens/scale.css`, `tokens/layout.css` |
| Type | `body-size`, `section-size`, `page-title-size`, each with weight and line height | `tokens/scale.css` |
| Corners and shadows | `radius-sm`, `radius-md`, `radius-lg`, `shadow-card`, `shadow-dialog` | `tokens/scale.css`, themes |
| Motion | `motion-fast`, `motion-base`, `motion-slow`; all are zero when a person asks for less motion | `tokens/scale.css` |
| Layers | `layer-header`, `layer-dialog`, `layer-toast` | `tokens/scale.css` |

Name a color by its role. `--lozema-danger-text` is right for an error in every theme; a red that you picked is not.

## Density

`data-density` on the root element, or on a part of the page, sets the height of buttons, fields and menus.

| Value | Height of a control |
| --- | --- |
| `compact` | 28 px |
| `regular`, also without the attribute | 32 px |
| `touch` | 44 px |

On a touch screen everything that is not `compact` has 44 px by itself. The data grid has its own `data-grid-density`: `compact` (30 px rows, the default) or `comfortable` (36 px).

## Type

Latin letters are set in Poppins, Arabic letters in IBM Plex Sans Arabic. Both fonts are inside the package, so no page asks another server for them. Arabic lines are higher than English ones; the tokens change with the language of the text.

## How to choose

- One main button in each view. Other actions use the default or the quiet one.
- A dialog for a short decision, a panel at the side for a record that belongs to a list, a page for long work.
- Never tell a state by color alone. Badges and messages of Lozema carry words or a mark as well.
- Text is never underlined. Links are told by color and weight.
