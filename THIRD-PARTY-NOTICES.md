# Third-party notices

Lozema is released under the MIT License. It ships with, or depends on, the work of others listed here.

## Fonts

| Name | License | File |
| --- | --- | --- |
| Poppins | SIL Open Font License 1.1 | `src/Lozema.Core/fonts/Poppins-OFL.txt` |
| IBM Plex Sans Arabic | SIL Open Font License 1.1 | `src/Lozema.Core/fonts/IBMPlexSansArabic-OFL.txt` |

## Logo and pictures

These are not the work of others. The files in `logo/` belong to the owner of Lozema. The pictures in `docs/` and `study/` show Lozema itself, and the pictures of a chair in the product pilot are original drawings.

The outlines of six countries in the example of the map (`docs/library/site/data/gulf.ts`, not part of any package) are simplified from [Natural Earth](https://www.naturalearthdata.com/), public domain, by way of `world-atlas` 2.0.2, ISC License, copyright Michael Bostock. The drawings of furniture in `docs/library/site/pictures/` are original work of this project.

## npm packages that ship to users

Their code is inside the built files of the packages named below. The build fails when one is added without a line here, and it writes the full text of each license to `THIRD-PARTY-LICENSES.txt` beside those files.

| Name | License | Use |
| --- | --- | --- |
| `react`, `react-dom`, `scheduler` | MIT, Copyright Meta Platforms, Inc. and affiliates | Not copied into `@lozema/react`: the application that uses it installs them |
| `flatpickr` 4.6.13 | MIT, Copyright Gregory Petrosyan | Its style sheet is part of `lozema-bridge-dates.css` of `@lozema/bridge`, which also has its script, `flatpickr.min.js`, unchanged |
| `@serenity-is/sleekgrid` 10.19.0 | MIT, (c) Volkan Ceylan, Furkan Evran and Victor Tomaili, (c) Michael Leibman and Ben McIntyre | Its style sheets are part of `lozema-grid.css` of `@lozema/bridge`. Its script is not copied: the application that uses the grid installs it |
| `@tiptap/core`, `@tiptap/pm`, `@tiptap/extensions`, `@tiptap/extension-bold`, `@tiptap/extension-document`, `@tiptap/extension-hard-break`, `@tiptap/extension-heading`, `@tiptap/extension-italic`, `@tiptap/extension-link`, `@tiptap/extension-list`, `@tiptap/extension-paragraph`, `@tiptap/extension-table`, `@tiptap/extension-text` 3.35.2 | MIT, Copyright Tiptap GmbH | Part of `lozema-react-rich-text.js` of `@lozema/react` |
| `prosemirror-changeset`, `prosemirror-commands`, `prosemirror-dropcursor`, `prosemirror-gapcursor`, `prosemirror-history`, `prosemirror-inputrules`, `prosemirror-keymap`, `prosemirror-model`, `prosemirror-schema-list`, `prosemirror-state`, `prosemirror-tables`, `prosemirror-transform`, `prosemirror-view`, `orderedmap`, `rope-sequence`, `w3c-keyname` | MIT, Copyright Marijn Haverbeke and others | The same file |
| `linkifyjs` | MIT, Copyright Nick Frasser | The same file |
| Tabler Icons 3.62.0 (`@tabler/icons`) | MIT, Copyright (c) 2020-2026 Paweł Kuna | 283 of its drawings, as paths in `src/Lozema.Core/icons/library`: `lozema-icons.js` and `lozema-icon-library.js` of `@lozema/core`, and the icons of `Lozema.AspNetCore`. The 57 basic icons are original drawings of Lozema |

## NuGet packages of the admin application

`examples/Lozema.Admin` uses these packages. None of them is copied into the Lozema packages.

| Package | License |
| --- | --- |
| `Serenity.Net.Core`, `Serenity.Net.Services`, `Serenity.Net.Web`, `Serenity.Extensions`, `Serenity.Corelib`, `Serenity.Assets`, `Serenity.SleekGrid`, `Serenity.DomWise` | MIT |
| `Npgsql` | PostgreSQL License |
| `FluentMigrator` and its runner for PostgreSQL | Apache-2.0 |
| `Dapper`, `FastMember`, `nClam`, `SixLabors.Fonts` | Apache-2.0 |
| `Net.Codecrete.QrCodeGenerator` | MIT |
| `HtmlSanitizer`, `AngleSharp`, `AngleSharp.Css`, `MailKit`, `MimeKit`, `Newtonsoft.Json`, `ClosedXML`, `DocumentFormat.OpenXml`, `ExcelNumberFormat`, `RBush.Signed` | MIT |
| `NUglify`, `Scriban` | BSD-2-Clause |

The application also carries `Host/Identity/common-passwords.bin`: six bytes of the SHA-256 of each of 20,000 common passwords with 12 signs or more. `build/common-passwords.mjs` makes it from the list `xato-net-10-million-passwords-1000000.txt` of [SecLists](https://github.com/danielmiessler/SecLists), MIT, Copyright (c) 2018 Daniel Miessler. The passwords themselves are not in this repository.

A published copy of the application also carries the files inside `Serenity.Assets`. Its pages use the first two rows; the others only lie in the folder.

| Work | License |
| --- | --- |
| Bootstrap | MIT, Copyright The Bootstrap Authors |
| Line Awesome, made from Font Awesome Free | MIT for the code, SIL Open Font License 1.1 for the font, CC BY 4.0 for the Font Awesome icons |
| jQuery, jsPDF and its table plugin, GLightbox, NProgress, SortableJS, Tiptap | MIT |
| Mousetrap | Apache-2.0 with the LLVM exception |
| Fonts Inter, Geist Mono and Poppins | SIL Open Font License 1.1 |
| Font Open Sans | SIL Open Font License 1.1, older versions Apache-2.0; the package does not say which version it holds |

The start-up, accounts and rights in `examples/Lozema.Admin/Host` and `examples/Lozema.Admin/Modules/Administration` follow the project template of Serenity (`Serene.Templates` 10.19.0, Volkan Ceylan and contributors, MIT License).

## Development tools

They build and test Lozema and are not part of any package: `@types/react`, `@types/react-dom`, `typescript`, `esbuild`, `vitest`, `oxlint`, `playwright`, `axe-core` (MPL-2.0), `xunit.v3` (Apache-2.0), `Microsoft.AspNetCore.Mvc.Testing` (MIT).
