# Contributing a component

From the idea to a component that is ready for everybody.

## Before you write code

1. Search the library. A property on an existing component is often enough.
2. Open an issue that says who needs the component, on which page, and what they do today.
3. Keep it general. A component knows no orders and no users. What belongs to one application stays there.

## What a component consists of

| Part | Where |
| --- | --- |
| Styles, tokens only | `src/Lozema.Core/components/<group>/` |
| React component with typed properties | `src/Lozema.React/<group>/` |
| Export | `src/Lozema.React/index.ts`, or the file of its group |
| Page in the library with an example, in both languages | `docs/library/site/`. A new group of pages is a folder in [groups](../../library/site/groups/README.md) |
| Tests in a browser | `tests/browser/<group>.test.ts` |

A new group with its own file also needs a line in `exports` of `src/Lozema.React/package.json` and an entry in `build/build.mjs`.

## Rules

- Tokens in place of colors and sizes. The design check refuses fixed ones.
- Start and end in place of left and right.
- Every word in Arabic and English. Arabic comes first and is written, not translated word by word.
- A value and an `onChange`. The page decides what happens, and the component sends no requests.
- Dates as `2026-12-24`, numbers as numbers, never as formatted text.
- Every property has a comment that says what it is for. The library shows it.
- No new package without a reason in the pull request. Its license must fit MIT.

## It is ready when

- It works with the keyboard alone, and the focus stays visible and is never lost.
- It shows its states: empty, loading, error, disabled, read only, where they apply.
- It holds long Arabic and long English texts from 320 pixels on.
- It has been looked at in all six themes and in high contrast.
- Its tests fail when you break it. Try that once.
- Its download size is within the limits.

Never raise a limit, skip a test or change an expected picture only to make a check pass. Say in the pull request what you changed and why.
