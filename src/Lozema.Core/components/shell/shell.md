# The frame of a page

App menu, side menu, header and content from plain HTML. The two menus are as tall as the window, and the header stands beside them. A complete page is in [shell.mjs](../../../../docs/library/examples/shell.mjs). No React is needed; in a React application `AppShell` from `@lozema/react/shell` writes all of it. Call `startShell()` from `lozema-core.js` once, at the end of the page.

| Part | Markup |
| --- | --- |
| Page | `<body class="lz-app" data-lz-side="open">`. The server writes `closed` when the cookie `lozema-side` says so, so nothing jumps, and `none` for a page that is a section by itself |
| First Tab stop | `<a class="lz-skip" href="#main">` and `<main class="lz-main" id="main" tabindex="-1">` |
| Header | `<header class="lz-top">` with the menu button, the back arrow, `.lz-top-page`, `.lz-top-mid` for the search and `.lz-top-end` for the rest. `data-lz-own` holds how many buttons stand in `.lz-side-own`, which a phone shows at the end of the header |
| Color of the header | the tokens `--lozema-bar-*`, for the header and for the bar above the side menu, which are one piece. They are the surface of the side menu unless the theme says otherwise. `data-lz-header="menu"` on the body gives it the color of the app menu |
| Name of the page | `<div class="lz-top-page">` with the icon and an `<h1>`, or a link to the list on a page below it. A title in the header needs `data-lz-title="top"` on the body, and in the content a copy with `lz-in-content` for narrow screens and paper. The buttons of the page go into `<div class="lz-top-actions">` at the end of `.lz-top-end`, with a copy in the same way. React: `PageHeader` does it by itself where `AppShell`, or a page with `data-lz-page-title` and `data-lz-page-actions` in the header, gives it the places |
| Button of the frame | `class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn"`. With `data-lz-name` its name shows beside it |
| Menu buttons | `data-lz-toggle-side`: closes and opens the side menu; below 1200px it opens the drawer. The one in the header shows below 992px only. From there on two arrows at the foot of the app menu open and close it: a button in `.lz-side-end` that holds the icon `back` twice |
| Back arrow | `data-lz-back="/"` holds the home page, `data-lz-back-skip="/account/sign-in"` the pages it never returns to, with a space between them |
| Side menu | `<aside class="lz-side lz-side-areas" aria-label>` inside `<div class="lz-shell">`, with the logo `a.lz-logo.lz-logo-header`, `nav.lz-areas`, `nav.lz-nav`, `.lz-side-end` and `.lz-side-own` for the notices and the account. See below |
| Page in the menu | `<a href aria-current="page">`, icon, `<span>name</span>`, and a `.lz-badge` when there is a number. Leave out pages the person may not open |
| List of the header or of the person | `<button popovertarget="id">` and `<div class="lz-pop lz-list-pop" id="id" popover>` with `.lz-item` links and buttons. Signing out and the language are forms that post |
| Quick search | `<button class="lz-btn lz-search-btn" data-lz-search="/search" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">` with an icon, `<span>words</span>` and `<kbd aria-hidden="true">Ctrl K</kbd>`, which becomes ⌘ K on a Mac. See below |
| Notices | such a list with `lz-notices` and `tabindex="-1"`: a `<header>` with the title and a button `data-lz-read-all`, then `<ul>` with one link for each notice: `<a class="lz-item lz-notice lz-notice-new" data-lz-notice="its id" href>`, icon, `<span><span>title</span><span class="lz-muted">time<span class="lz-notice-state"> · unread</span></span></span>` |
| Number of unread notices | `<span data-lz-unread="3">3</span>` wherever the number stands, inside something with `data-lz-when-unread` that hides at zero |
| Theme choice | a button with `data-lz-choose-theme` and the id of a theme, `device` or `contrast` |

| Foot of a page | `<footer class="lz-footer lz-small lz-muted">` at the end of `<main>`: a `<span>` for the owner, `<nav aria-label>` with links such as the terms, and a `<span>` with the version. In React it is `Footer` from `@lozema/react/extras` |

What is hidden on phones carries `lz-from-tablet`. The same choices must then be in the list of the account.

## Sections of the side menu

The rail `nav.lz-areas` holds one icon for each section. Pressing it shows the pages of that section, and only those, in `nav.lz-nav`. Nothing is loaded and the open page stays.

| Part | Markup |
| --- | --- |
| Icon of a section | `<button data-lz-area aria-controls="id" aria-expanded="false" data-lz-name>` with `<span class="lz-sr">name</span>` and the icon. `aria-current="true"` when the open page belongs to it |
| Icon of a page that is a section by itself, such as the dashboard | the same as a link: `<a href data-lz-name>`, `aria-current="page"` when it is open. Write `data-lz-side="none"` on its page: it then has the full width, and the pages of a section open above it |
| Pages of a section | `<div class="lz-area" id="id">`, all but one with `hidden`: the one of the open page shows, or else the first |
| Its head | `<header>` with `<div><h2>name</h2><p>number of pages</p></div>`. It stands in the bar of the header, above the pages, and does not scroll with them |
| Field that finds a page | `<div class="lz-box">` with the icon and `<input class="lz-input" data-lz-find-page>`. It looks at the name, `data-lz-other` and `data-lz-words`. `<p aria-live="polite" data-lz-no-page="words">` at the end says when nothing fits |
| Headings between the pages | `<h3>` |
| Foot of the rail | `.lz-side-end` with the two arrows and the icon of the settings, then `.lz-side-own` |

Leave out pages that the person may not open, and a section without pages. From 1200px the pages stand beside the content; on narrower screens they open above it, below 992px in the drawer.

A small application can do without sections: `<aside class="lz-side">` without `nav.lz-areas`, and in `nav.lz-nav` all links with an `h2` above each group. Closed, it then shows the icon of every page.

## What the page can hear

| Event on `document` | When | `detail` |
| --- | --- | --- |
| `lozema:side` | the side menu was opened or closed | `open` or `closed` |
| `lozema:theme` | a theme was chosen | `{ theme, contrast, device }` |
| `lozema:notice` | an unread notice was opened; store it with a request that outlives the page, such as `fetch` with `keepalive` | the id in `data-lz-notice` |
| `lozema:notices` | all notices were marked as read | - |
| `lozema:leave` | the back arrow was pressed; `preventDefault()` stops it, for example while something is unsaved | a function that goes after all |

The choices are kept in the cookies `lozema-side` and `lozema-theme` (`haly`, `haly.contrast` or `haly.device`), so that the server can draw the next page the right way. They hold nothing about the person.

`showUnread(count)` shows a new number, for example after the server sent a notice.

## Quick search

Opens with its button and with Ctrl K, on a Mac with ⌘ K. The script `lozema-search.js` must lie beside `lozema-core.js`; it loads at the first use.

- **Pages** come from the side menu, also from the sections that do not show, so a page that the person may not open is not found. `data-lz-other` on a link holds its name in the other language, `data-lz-words` more words that people use for it.
- **Commands** are the buttons and links with `data-lz-command` (its value, or else the text, is the name). Choosing one presses it.
- **Records** come from the address in `data-lz-search`, asked with `?q=`. Without a value nothing is asked. The server checks the rights and answers with the groups in the order to show:

```json
[{ "name": "الطلبات", "items": [{ "title": "طلب 11077", "other": "Order 11077", "detail": "شركة النور", "where": "الرياض", "url": "/sales/orders/11077", "icon": "cart" }] }]
```

A page that knows everything already gives a function instead: `startShell({ search: { find, suggest, recent } })`. `find(query)` answers with the same groups, and the first ten show until all are asked for. `suggest(query)` gives words to try when nothing was found. `recent` is a name under which this browser keeps the last five searches; leave it out where searches are private.

Only `title` and `url` are required. The texts are shown as text, never as markup, and only `http` and `https` addresses open.

## On paper

`<link rel="stylesheet" media="print" href="lozema-print.css">` after the other styles, and with the lists of the framework `lozema-bridge-print.css` after it. Menus, buttons and filters are left out, every theme prints on white, and a list prints all the rows it has loaded, up to 1,000. `lz-no-print` leaves out anything else, `lz-print` keeps a button.
