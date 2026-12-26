# Themes

Choose a theme, follow the device, or use the colors of your own brand.

## The six themes

| `data-lz-theme` | Name |
| --- | --- |
| `azure-accessible` | Haly Blue, the default |
| `haly` | Haly Teal |
| `haly-red` | Haly Red |
| `lozema-white` | Haly White |
| `azure-classic` | Haly Blue Classic |
| `azure-dark` | Haly Blue Dark |

`contrast` is a mode of high contrast that a person turns on over any theme. The names in the first column are stored for people, so they never change.

## Change the theme

```ts
import { isThemeId, shownTheme, type ThemeChoice } from '@lozema/core';

export function show(choice: ThemeChoice) {
  const deviceIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.lzTheme = shownTheme(choice, deviceIsDark);
}

const saved = localStorage.getItem('my-theme');
show({ theme: isThemeId(saved) ? saved : 'azure-accessible' });
```

Lozema does not store the choice for you, except in the ready page frame. All themes are in one style sheet, so a change needs no download.

## Your own colors

The quick way changes a few tokens over a theme. The selector must count more than that of a theme, so name the root element and a class or attribute of your own.

```css
:root.own-theme {
  --lozema-action-bg: #5b3aa8;
  --lozema-action-bg-hover: #4a2e8c;
}
```

The careful way is the theme editor of the component library:

1. Open "Theme editor" and choose the theme to start from. You always work on a copy.
2. Give it a name and change colors. The page measures each pair of text and background and names the ones that are hard to read.
3. Export the CSS file, load it after `@lozema/core/styles.css`, and write its name in `data-lz-theme`.

```css
@import "@lozema/core/styles.css";
@import "./my-theme.css";
```

## Rules

- Change tokens, not the classes of components. Classes that begin with `lz-` may change with a new version.
- Text needs a contrast of 4.5 to 1, large text and the edges of fields 3 to 1.
- Look at your colors in Arabic and English, and in the states hover, focus, chosen and disabled.
