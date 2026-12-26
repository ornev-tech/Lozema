# @lozema/core

The design of [Lozema](https://github.com/Lozema/Lozema/blob/develop/README.md) without any framework: tokens, six themes, a mode with high contrast, fonts, icons, styles, and functions for Arabic and English text, dates, numbers and money.

**Not released yet.** This package is not on npm. How to make and install it: [Getting started](https://github.com/Lozema/Lozema/blob/develop/docs/guides/en/getting-started.md) ([العربية](https://github.com/Lozema/Lozema/blob/develop/docs/guides/ar/getting-started.md)).

```html
<html lang="ar" dir="rtl" data-lz-theme="haly">
```

```ts
import '@lozema/core/styles.css';
import { formatMoney, search } from '@lozema/core';

formatMoney(1250, 'SAR', { language: 'ar' });
```

| Address | What it is |
| --- | --- |
| `@lozema/core` | Functions, icons, the list of themes, the frame of a page |
| `@lozema/core/styles.css` | Tokens, themes, fonts and the styles of the common components |
| `@lozema/core/charts.css`, `advanced-forms.css`, `advanced-data.css`, `rich-text.css`, `event-calendar.css` | Styles that only some pages need |
| `@lozema/core/print.css` | For paper. Load it with `media="print"` |
| `@lozema/core/search` | Quick search of the page frame. It loads by itself |

It needs no other package. MIT license; the fonts Poppins and IBM Plex Sans Arabic have the SIL Open Font License 1.1, whose text lies beside them.
