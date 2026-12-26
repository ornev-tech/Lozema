# Haly Blue, the default theme

On 2026-12-25 the owner gave a color scheme by roles ("Retail Blue & Yellow"), asked for it in place of the old Haly Blue, and made it the default of the whole project. Its id stays `azure-accessible`. Only colors differ from Haly Teal: sizes, corners, fonts and shadows are the same.

The colors stand in one block at the top of `src/Lozema.Core/themes/blue/theme.css`, named by role: `--lozema-b-primary`, `--lozema-b-accent` and so on. Another scheme changes only that block.

The scheme gave the page a light blue, #F2F8FD. On the same day the owner chose a calmer gray for it from five proposals: #F5F6F8.

## Rules of the scheme

- The header is the primary blue and goes on above the side menu without a line. The app menu and the side menu are white.
- Yellow is an accent: the main button in the header and the number of notices. Its text is navy.
- Status colors are for a status only.
- Charts: primary, dark navy, yellow, gray. A fifth series takes the gray again.
- The red logo stays as it is in every theme.

## Darkened for contrast

Text needs 4.5:1. Where a pair missed it, the text became darker and the surface stayed.

| Role | Given | Now | Why |
| --- | --- | --- | --- |
| text-secondary | #74767C | #68696F | 4.20 on the page, 3.74 on the open page in the menu |
| link, info | #0071DC | #0068CB | 4.42 on the page, 4.18 on the light blue. Buttons and header keep #0071DC |
| success | #2A8703 | #277F02 | 4.09 on its own background |
| danger | #DE1C24 | #D71B22 | 4.28 on its own background |

The yellow of the third series has 1.6:1 on white, below the 3:1 that WCAG asks of a chart. It is what the owner asked for, so it stands in `tests/tokens/known-weak-pairs.json`. Every chart also names its series in words and offers its data as a table.

## What each color of Haly Teal became

| Haly Teal | Role | Now | Used by |
| --- | --- | --- | --- |
| #006171 | link-hover | #004F9A | text-link-hover, button-hover-text |
| #006171 | primary-hover | #004F9A | action-bg-hover |
| #006171 | primary | #0071DC | nav-active-icon |
| #007587 | link | #0068CB | text-link, stat-link, button-text, button-icon |
| #0B6FC2 | primary | #0071DC | info-solid |
| #138296 | primary | #0071DC | border-focus, field-focus-edge, ring-field, action-bg, accent, bg-picked, tab-line, stat-mark, chart-1, button-border |
| #2162A1 | info | #0068CB | info-text, info-on-bg |
| #2162A1 | accent | #FFC220 | chart-3 |
| #232F3E | text | #2E2F32 | text-on-option, text-primary, text-field, text-section, text-menu-checked, nav-hover-text, tab-active, stat-text |
| #232F3E | primary-strong | #041E42 | nav-active-text |
| #232F3E | icon | #2E2F32 | nav-hover-icon |
| #2A540C | success | #277F02 | success-on-bg |
| #34302D | hover-bg | #F2F4F7 | header-hover |
| #34302D | nav-active-bg | #DCEBFA | rail-active-bg |
| #34302D | surface | #FFFFFF | header-search-bg |
| #34302D | text-secondary | #68696F | header-search-border |
| #387010 | success | #277F02 | stat-up, success-text, success-solid, toast-success-bg |
| #404959 | text-secondary | #68696F | text-secondary, tab-text, stat-soft, chart-5 |
| #404959 | text | #2E2F32 | nav-text, nav-section, grid-head-text, code-text, neutral-on-bg |
| #47423E | surface | #FFFFFF | header-bg, header-edge |
| #525D6B | text-secondary | #68696F | text-disabled |
| #5E6A78 | text-secondary | #68696F | text-muted, text-placeholder, border-control-hover |
| #5E6A78 | icon | #2E2F32 | icon-button, nav-icon |
| #7D7772 | border | #E3E4E5 | rail-line |
| #860725 | danger | #D71B22 | danger-on-bg |
| #868D95 | text-secondary | #68696F | border-control |
| #8A4B00 | warning | #995213 | warning-text, warning-on-bg |
| #A5082E | danger | #D71B22 | danger-action-hover |
| #B34126 | text-secondary | #68696F | chart-4 |
| #B5D6F0 | primary-soft-2 | #A9CDF2 | info-edge |
| #C0D2AC | border | #E3E4E5 | success-edge |
| #C4721A | warning | #995213 | warning-solid |
| #C4721A | primary-strong | #041E42 | chart-2 |
| #CC0B3A | danger | #D71B22 | stat-down, toast-danger-bg, danger-text, danger-field, danger-action-bg, ring-field-invalid |
| #D3D5D8 | border | #E3E4E5 | bg-disabled, border-default, border-menu, disabled-bg, disabled-border |
| #D3E4E7 | text | #2E2F32 | header-search-edge-hover |
| #D3E4E7 | text-secondary | #68696F | header-search-key |
| #D6EEF4 | nav-active-bg | #DCEBFA | bg-active |
| #E2ECEE | primary-soft | #E6F1FC | button-hover-bg |
| #E2F4F8 | primary-soft | #E6F1FC | bg-option, bg-search-option, bg-selected, bg-menu-checked |
| #E4F2F3 | primary-soft | #E6F1FC | bg-mark |
| #E4F2F3 | nav-active-bg | #DCEBFA | nav-active-bg |
| #E7E7E7 | border | #E3E4E5 | border-subtle, grid-line, track |
| #EBEDEE | hover-bg | #F2F4F7 | bg-hover, bg-menu-hover, grid-row-hover, neutral-bg |
| #EBEDEE | panel-soft | #EAF2FA | grid-group |
| #EBF7FF | info-bg | #E6F1FC | info-bg |
| #ECF1E5 | success-bg | #EAF5E4 | success-bg |
| #EFB3C1 | border | #E3E4E5 | danger-edge |
| #F0C98A | border | #E3E4E5 | warning-edge |
| #F5F9FA | hover-bg | #F2F4F7 | nav-hover-bg |
| #F7F7F7 | panel-soft | #EAF2FA | bg-subtle, grid-head-bg, grid-foot-bg |
| #FAFAFA | page-bg | #F5F6F8 | bg-page |
| #FCEEF1 | danger-bg | #FDECEC | danger-bg |
| #FFF4E0 | warning-bg | #FFF5D6 | warning-bg |
| #FFFFFF | surface | #FFFFFF | bg-surface, bg-raised, bg-field, bg-menu, nav-bg, grid-alt, stat-a-bg, stat-b-bg |
| #FFFFFF | on-primary | #FFFFFF | text-on-action, danger-on-action |
| #FFFFFF | text | #2E2F32 | header-text |
| #FFFFFF | icon | #2E2F32 | header-icon |
| #FFFFFF | primary | #0071DC | header-focus, rail-active-icon |
| #FFFFFF | text-secondary | #68696F | header-search-text |

`header-*` colors the app menu and `bar-*` the header beside it with the bar above the side menu, see `src/Lozema.Core/components/shell/shell.md`.
