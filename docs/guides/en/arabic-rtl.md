# Arabic and right to left

Arabic is the first language of Lozema. English is a full second one, not a translation added later.

## Three things belong together

`lang`, `dir` and the `language` of `LozemaProvider`. Set all three when a person changes the language, and set `lang` and `dir` first. In a React application [ThemeProvider](react.md) does all of it.

```tsx
import { directionOf, type Language } from '@lozema/core';

export function writeLanguage(language: Language) {
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);
}
```

## Styles

Write start and end, never left and right. Then one rule serves both directions.

```css
.my-note {
  margin-inline-start: var(--lozema-space-2);
  padding-block: var(--lozema-space-1);
  border-inline-start: 2px solid var(--lozema-accent);
  text-align: start;
}
```

Icons that point somewhere, such as an arrow, are turned by Lozema. Icons of things, such as a printer, stay as they are.

## Mixed text

A name in Latin letters inside an Arabic sentence can move the full stop or the bracket beside it. Put text that comes from people or from data into `<bdi>`.

```tsx
export const Owner = ({ name }: { name: string }) => (
  <p>أنشأ الطلب <bdi>{name}</bdi>.</p>
);
```

Phone numbers, email addresses and codes are written from left to right in both languages. The fields for them do that by themselves.

## Numbers, dates and money

```ts
import { formatDate, formatMoney, formatNumber, parseNumber, type Reader } from '@lozema/core';

const reader: Reader = { language: 'ar', digits: 'latn' };
export const shown = [
  formatNumber(1250.5, reader),
  formatMoney(1250, 'SAR', reader),
  formatDate('2026-12-24', reader),
];
export const typed = parseNumber('١٢٥٠');
```

- Arabic pages show the digits 0-9. `digits: 'arab'` shows ٠-٩.
- Dates are Gregorian. `dates={{ hijri: true }}` on the provider shows the Umm al-Qura date beside them.
- Fields accept both kinds of digits.

## Search and order

`normalize` and `search` of `@lozema/core` treat أ, إ, آ and ا alike, and ignore short vowels, so احمد finds أحمد. `compareTexts` sorts in the order of the language. On a server with PostgreSQL, `ArabicSearch` gives the same results; see [C# and ASP.NET Core](csharp.md).

## Check your page

1. Open it in Arabic first, then in English.
2. Look for text that touches the wrong edge, and for arrows that point the wrong way.
3. Use the arrow keys in tabs, menus and tables: the left arrow goes to what stands at the left.
4. Make the window 320 pixels wide. Nothing may scroll sideways except a table inside its own box.
