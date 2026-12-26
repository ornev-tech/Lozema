# @lozema/react

The React components of [Lozema](https://github.com/Lozema/Lozema/blob/develop/README.md), in Arabic from right to left and in English from left to right.

**Not released yet.** This package is not on npm. How to make and install it: [Getting started](https://github.com/Lozema/Lozema/blob/develop/docs/guides/en/getting-started.md) ([العربية](https://github.com/Lozema/Lozema/blob/develop/docs/guides/ar/getting-started.md)).

```tsx
import '@lozema/core/styles.css';
import { Button, Field, LozemaProvider, TextInput } from '@lozema/react';

export const Example = () => (
  <LozemaProvider language="ar">
    <Field label="الاسم" required><TextInput defaultValue="" /></Field>
    <Button variant="main">حفظ</Button>
  </LozemaProvider>
);
```

It installs `@lozema/core`. React 19 comes from your application. Larger groups, such as charts and the editor for formatted text, have an address of their own; [React components](https://github.com/Lozema/Lozema/blob/develop/docs/guides/en/react.md) lists them with their styles and sizes.

MIT license. The texts for what is inside are in `dist/THIRD-PARTY-LICENSES.txt`.
