# Contributing to Lozema

**العربية:** شكرًا لمساهمتك. هذه الصفحة بالإنجليزية، والأدلة نفسها بالعربية: [العمل على لوزيما](docs/guides/ar/developer.md)، [المساهمة بمكوّن](docs/guides/ar/contributing-components.md)، [الاختبار](docs/guides/ar/testing.md). يمكنك كتابة المواضيع وطلبات الدمج بالعربية أو بالإنجليزية.

Issues and pull requests are welcome in Arabic or English.

## Report a fault or ask for something

[Open an issue](https://github.com/Lozema/Lozema/issues). For a fault say what you did, what you saw and what you expected, with the language, the theme, the browser and the width of the window. For a wish say which page needs it and what people do today.

**Never report a fault in security there.** Read [SECURITY.md](SECURITY.md).

## Send a change

1. For anything larger than a repair, open an issue first, so that nobody writes something twice.
2. Start a branch from `develop`: `feature/...`, `fix/...` or `docs/...`. `main` holds reviewed states only.
3. Set up and check your work as in [Working on Lozema](docs/guides/en/developer.md). New components follow [Contributing a component](docs/guides/en/contributing-components.md).
4. Add what people will notice to [CHANGELOG.md](CHANGELOG.md) and [CHANGELOG.ar.md](CHANGELOG.ar.md).
5. Open a pull request into `develop`. Say what changes, why, how you tested it and what is still open. Add pictures in Arabic and English when something looks different.

## What we look at

- Arabic and English work equally well, and nothing uses left or right where it means start or end.
- Colors and sizes are tokens. The approved themes do not change without the owner of the project.
- No check is made weaker to let a change pass.
- No names of other products as our own, no private data, no keys.
- No code, pictures or texts whose license does not allow it.

Your contribution comes under the [MIT license](LICENSE).
