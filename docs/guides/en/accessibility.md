# Accessibility

The goal is WCAG 2.2, level AA.

## What Lozema does

- Everything works with the keyboard, and the focus is always visible.
- Dialogs keep the focus, give it back when they close, and close with Escape.
- Fields tell screen readers their name, hint and error. Results such as "Saved" are read out once.
- Text and field edges have enough contrast in all six themes, and there is a mode with high contrast.
- Movement stops when a person asks the device for less of it.
- Everything that is pressed is at least 24 pixels large, and 44 on a touch screen.

## What you have to do

- Put each control into `Field`, or give it an `aria-label`.
- Give an icon button a `label` that says what it does: "Edit the order", not "Pencil".
- Use one `h1` for each page and do not skip levels.
- Write errors that say what to do: "Enter the price", not "Invalid".
- After an action takes its own button away, move the focus to the nearest heading.
- Give each chart a `summary` in a sentence. It also offers its numbers as a table.

```tsx
import { announce, Field, Select } from '@lozema/react';
import { useState } from 'react';

export function StatusFilter({ count }: { count: (status: string | null) => number }) {
  const [status, setStatus] = useState<string | null>(null);
  return (
    <Field label="Status">
      <Select
        items={[{ value: 'new', text: 'New' }, { value: 'sent', text: 'Sent' }]}
        placeholder="All"
        value={status}
        onChange={next => {
          setStatus(next);
          announce(`${count(next)} orders`);
        }}
      />
    </Field>
  );
}
```

## What is checked, and what is not

Automatic checks run with every change: axe on every example in all themes, both languages and three sizes, the contrast of each color pair, and the keyboard in the tests of the components.

Nobody has yet tested Lozema with a screen reader on a real device, and no person who depends on one has tried it. Automatic checks find only a part of all faults, so test your own pages with a keyboard and a screen reader.
