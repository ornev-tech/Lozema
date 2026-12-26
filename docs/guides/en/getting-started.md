# Getting started

Lozema gives an application its look and its parts: colors, type, fields, dialogs, tables and charts, in Arabic and English. You can use it without the Lozema server, without its database and without its admin application.

## What you need

- Node 22 or newer.
- React 19, when you use the React components. Styles, icons and text functions work without React.
- A browser from this list or newer: Chrome and Edge 120, Firefox 128, Safari 17.

## The packages are not published yet

There is no Lozema package on npm. Until the owner releases one, make the packages yourself from the source. Do not install a package named `@lozema/...` from npm: it would not come from this project.

```sh
git clone https://github.com/Lozema/Lozema.git
cd Lozema
git switch develop
pnpm install --frozen-lockfile
pnpm packages
```

The last command builds the library and writes three files to `artifacts/packages`.

| File | What is in it |
| --- | --- |
| `lozema-core-0.1.0.tgz` | Styles, six themes, fonts, icons, text and date functions |
| `lozema-react-0.1.0.tgz` | The React components |
| `lozema-bridge-0.1.0.tgz` | The look and the keyboard of the data grid |

## Install them in your application

Copy the files into a folder `packages` of your application, then run:

```sh
npm install ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz react react-dom
```

Install the core and the React package in one command. One needs the other, and npm would look for the missing one on the internet.

## Set language, direction and theme

They stand on the root element. Write them in the HTML, so that nothing jumps when the page opens.

```html
<html lang="ar" dir="rtl" data-lz-theme="azure-accessible">
```

For English write `lang="en" dir="ltr"`.

## Show the first component

```tsx
import '@lozema/core/styles.css';
import { Button, Field, LozemaProvider, TextInput } from '@lozema/react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [name, setName] = useState('');
  return (
    <LozemaProvider language="ar">
      <Field label="الاسم" required>
        <TextInput value={name} onChange={setName} />
      </Field>
      <Button variant="main">حفظ</Button>
    </LozemaProvider>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
```

## A complete example

[examples/react-app](../../../examples/react-app/README.md) is a small application with a form, a table of 400 rows, a chart, both languages and all themes. The checks of this repository install it from the packages in an empty folder and use it in a browser with every change.

Next: [React components](react.md), [Themes](themes.md), [Arabic and right to left](arabic-rtl.md).
