# QA-05.1: branding and naming audit

Read on 2026-12-23, version `6f135d9` of `develop`, by Claude. The rule: no Serenity, Serene, StartSharp, Amazon, Shopify, Carbon or other foreign product may look like a brand of ours. Legal notices and technical names of dependencies stay.

## What was read

| Part | How | Result |
| --- | --- | --- |
| 19 pages of the running application in Arabic and English. The page of a saved product only as a picture, in Arabic | Titles, words, names for screen readers, hints, comments and page data, searched by a script; then one picture of each page, looked at | No foreign name. The only logo is that of Lozema |
| All 1,030 texts in both languages, those of the framework included | Searched; now a test | **One found and corrected**, below |
| Response headers and cookies | Listed | No foreign name. All cookies are `lozema-...` or `CSRF-TOKEN` |
| Exported Excel file | Opened | File name and content are clean. The file says "Microsoft Excel" as its program, as this file format does |
| Name in an authenticator app | Code | `Lozema` |
| Names and descriptions of our packages | Read | Clean |
| Component library with its examples, and the theme editor | The built files, searched | Clean, except the copyright lines of the font IBM Plex, which must stay |
| Source code and documents | The check in CI, now wider | 0 of 539 files |

## Found and corrected

1. The message for a file that could not be checked for viruses sent people to the website of the framework, in both languages. It now says what to do.
2. The check in CI looked only for exact English names. It now also finds the Arabic spellings, addresses of the framework, the old name of this project, and Fiori, SAP, Polaris and IBM. It also reads `README.md`.
3. The notices did not list what lies inside `Serenity.Assets`, for example Bootstrap and Line Awesome. They do now.

## Left on purpose

- Addresses of scripts such as `/Serenity.Corelib/index.global.min.js`, script names, and text keys such as `Enums.Serenity.SummaryType.Sum`, which an administrator can see on the page of texts. They are technical names, and the framework breaks without them.
- Theme ids such as `azure-classic` in the code. People see "Haly Blue Classic".
- `/Serenity.Assets/logo/` holds two pictures with the logo of the framework. No page uses them, but someone who knows the address can open them.
- The folder `study/`, which names its sources, and is not part of the product.

## Still open

- **For the owner:** the description of the repository on GitHub still says "HALY UI 1.1", the old name.
- The task asks for a review of the pictures by a person. That belongs to the owner's one visual review.
- Dialogs, menus and messages were not opened one by one. Their words are among the 1,030 texts, or in the source code that the check reads.
- The staging server was not read, only the same application on this machine.
