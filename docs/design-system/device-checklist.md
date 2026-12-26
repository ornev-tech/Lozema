# Checklist for people and real devices

The browsers of the tests are not the devices of people. Chromium, Firefox and Safari's engine run on Linux at GitHub, with an emulated phone. None of that replaces what stands here, so every line is open until a person has done it.

All of it takes about an hour. It needs the private staging server: https://staging.lozema.com/library/ar/index.html, and with `en` in place of `ar` for English. Write down the device, the version of its system, the line and what happened. A picture helps.

## iPhone and Android phone

Open the pages in Safari on the iPhone and in Chrome on Android, first in Arabic.

| # | Page | Do | Right when |
| --- | --- | --- | --- |
| 1 | Any component | Open the menu of the site, find "calendar" by its search | The keyboard does not cover the results |
| 2 | TextInput, NumberInput, PhoneInput | Tap a field and write | The page does not zoom in, and the right keyboard opens |
| 3 | DatePicker, DateRangePicker | Choose a day and a range | Every day is easy to hit, nothing moves sideways |
| 4 | Dialog, SidePanel, MobileDrawer | Open, scroll inside, close | The page behind stands still, the buttons stay in sight above the bar of the browser |
| 5 | ItemList, Kanban | Move an item with the finger, then with its menu | Both work, and the page does not scroll meanwhile |
| 6 | DataGrid | Scroll sideways, open the filter of a column | The head follows, the filter fits on the screen |
| 7 | FileUpload, ImageManager | Add a photo from the camera | It shows the right way up |
| 8 | Theme editor | Change a color and see the preview | The preview answers at once |
| 9 | Any of them | Turn the phone, then set larger letters in its settings | Nothing is cut off |

## Safari on a Mac, and Windows

| # | Page | Do | Right when |
| --- | --- | --- | --- |
| 10 | Start page of the library, in each theme | Read Arabic and English beside each other | Both fonts load, and the lines stand well |
| 11 | DataGrid | Scroll fast with wheel and trackpad, widen a column | Smooth, without white places |
| 12 | MenuButton, Tooltip, HoverCard, Combobox near the edge | Open them | They stay in the window and beside their button |
| 13 | RichTextEditor | Paste a text from Word | Lists and headings stay, foreign colors do not |
| 14 | Windows with a contrast theme: Button, Checkbox, Tabs, DataGrid | Look for focus, choice and borders | All three can be told apart |
| 15 | Print of an order | Print to a file | Right to left, no menu, no cut line |

## Keyboard alone

Safari on a Mac goes over buttons and links with Tab only after "Press Tab to highlight each item" is switched on in its settings.

| # | Do | Right when |
| --- | --- | --- |
| 16 | Go through the page of Tabs, Select, MenuButton, Combobox, DatePicker and Dialog with Tab, arrows, Enter and Escape | The ring is always seen, and Escape leads back to the button |
| 17 | In Arabic, press the left arrow in Tabs and Pager | It goes on, not back |
| 18 | Move a card in Kanban, and a column in the grid | It works without a mouse and says so in words |

## VoiceOver and NVDA

VoiceOver on the Mac and the iPhone, NVDA with Firefox or Chrome on Windows, each with an Arabic and an English voice.

| # | Page | Right when |
| --- | --- | --- |
| 19 | TextInput with an error | Name, value, hint and error are read, in this order |
| 20 | Combobox and MultiSelect | The number of results and the chosen one are read |
| 21 | DataGrid | Column name, value and sorting are read, and a change of the sorting is told |
| 22 | Dialog | Its title is read when it opens, and nothing behind it |
| 23 | Toasts | It is read without moving the focus |
| 24 | BarChart | The summary is read, and the table below holds every number |
| 25 | A page with Arabic and English names | The voice changes with the language |

What was already checked automatically stands in [ACCESSIBILITY-AND-SPEED.md](../ACCESSIBILITY-AND-SPEED.md).
