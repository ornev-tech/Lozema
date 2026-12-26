# Versions and migration

What a version number promises, and how to move to a newer one.

## Where we are

Nothing has been released. The packages carry the version 0.1.0, which is a working title: it can change without notice until the owner releases a first version. [CHANGELOG.md](../../../CHANGELOG.md) lists what changes.

## Rules from the first release on

The three npm packages always have the same version. Use the same number for all of them.

| Change | Version before 1.0 | Version from 1.0 on |
| --- | --- | --- |
| A repair | 0.1.0 to 0.1.1 | 1.0.0 to 1.0.1 |
| Something new that breaks nothing | 0.1.0 to 0.1.1 | 1.0.0 to 1.1.0 |
| Something that you have to change in your code | 0.1.0 to 0.2.0 | 1.0.0 to 2.0.0 |

These count as a promise: exported names and their properties, names of tokens, the ids of the themes, the attributes on the root element, and the addresses in `exports`.

These can change at any time: classes that begin with `lz-`, the markup inside a component, the names of files in `dist`, and the exact look within an approved design.

A name that goes away is first marked as `@deprecated` in the types, with its replacement, for at least one version.

## Move to a new version

1. Read the changelog from your version on.
2. Install all Lozema packages together.
3. Run the type check of your application. Most changes that you have to make appear there.
4. Open your pages in Arabic and English, and in the themes you offer.

## Coming from another library

- Move one page at a time. Put `@lozema/core/styles.css` first and look for rules of the old library that name elements such as `button` or `h1`; both would reach the same parts.
- Set the tokens of a theme to your colors before you compare looks.
- Replace fields first and tables last. Tables carry the most work of their own.

## What a release needs

The owner decides about each one. The names are reserved on npm. `"private": true` has to be taken out of the three `package.json` files, and the changelog needs a date. Until then npm refuses to publish the packages, and `pnpm check:packages` fails when that line is missing.
