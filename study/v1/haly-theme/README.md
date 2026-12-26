# Haly themes

Haly Teal (`haly`), a color theme for the Lozema preview: brown-gray header (#47423e, chosen by the owner; the measured one is #002f36), teal actions, white cards. Sizes, corners, shadows, fonts and layout are those of Haly White, except the header and side menu changes below, which the owner asked for in every theme.

- `sh build.sh` builds `app/` from the product page pilot next door plus this theme. The pilot's own files are never edited.
- `src/haly.tokens.py` is the only place where the colors are written: primitives, semantic tokens, component tokens.
- The logo is cut from the owner's files in `logo/` by `src/build.py`, without redrawing. Its red, #e52405, is read from the same files. Every theme shows it in white on its own red box, as tall as the header; phones and tablets, up to 1199px, show the L alone. The pilot's own files keep the placeholder. `src/logo.svg` and `src/logo-mark.svg` are the earlier traced copies and are not used any more.
- `src/logo-motion.png` is the owner's logo animation (`src/logo-motion.py` makes it from `logo/Lozema-Code.gif`). It plays once when the preview opens, after signing in and when the pointer comes to the logo; small screens show the part up to the L. It never loops, and it is off for people who asked for less motion.
- The header has a back arrow before the logo. It returns to the previous page of this visit, or to the dashboard when there is none.
- The side menu is 240px wide in Arabic and 264 in English, instead of 322. Two arrows at the foot of the icon rail close it and open it again; the choice is saved. The header stays on screen while the page scrolls.
- Every theme is shown under the Haly name: Haly Teal `haly`, Haly Red `haly-red`, Haly White `lozema-white`, Haly Blue `azure-accessible`, Haly Blue Classic `azure-classic`, Haly Blue Dark `azure-dark`. Only the shown names changed, not the ids or the values.
- `src/haly-red.tokens.py` is Haly Red: a copy of Haly with the Ornev app colors given by the owner. It holds only what differs. `haly-red.tokens.json` lists every value and what is kept from Haly.
- `haly.tokens.json` holds the same tokens as data. It is written by the build.
- `AXE=axe.min.js sh tests/run.sh [rules|sizes|red|a11y|pages|product]` runs the checks. Results are in `results/`.

Haly Teal is the default theme and Tabbed View is the default layout of record pages, by the owner's decision of 2026-12-23. Classic View stays available, and a saved choice always wins.

`LOZEMA_BUILD=<commit> sh build.sh` writes the commit into the page; Settings shows it.

`node tests/baseline.mjs` takes the pictures of all six themes and compares two builds. See `baseline/README.md`.

Status: the design direction, Haly White, Haly Teal and both layouts are approved (2026-12-23). The Design Freeze is not: F-002 blocks it. Not in production.
