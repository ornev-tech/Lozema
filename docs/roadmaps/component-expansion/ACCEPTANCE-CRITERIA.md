# Acceptance criteria

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

A component is finished when the general list and its own list hold.

## For every component

- Built from the tokens of Lozema, without a color or size of its own, in all six themes and in high contrast
- Arabic from right to left and English from left to right, with Latin digits where the settings say so
- Works from 320 pixels to a wide screen, by touch too
- Works with the keyboard alone, with visible focus, names and announcements; the automatic accessibility check finds nothing
- No underlined text
- Loading, empty, faulty, disabled, read-only and "not allowed" where they can occur
- Types for TypeScript with a sentence for each property; an example for ASP.NET Core where the server takes part
- Old uses compile and behave as before
- No name, drawing or code of the reference system
- Size limits and licenses are checked

## Its page in the library

Name and id, purpose, live example with controls, variants and states, properties and events, when to use it and when not, both languages, themes, narrow screens, accessibility, code for TypeScript and ASP.NET Core, what it depends on, and its limits.

## Tests

Each task runs the tests of its component, the checks of the library for it, types, lint, sizes and the security tests of a service that it adds. The whole suite runs in the pull request and at the end of a release. A test is never loosened to pass.

## 1.1 Enterprise component expansion

**CX-01 Icon**

- Every icon has a group, words in both languages and a name that says what it shows
- A page that uses three new icons loads no others; the size limits of the core stay
- Arrows and other directions turn in Arabic, clocks and checks do not
- A module adds an icon and uses it in Button, menu and C#
- The license stands in THIRD-PARTY-NOTICES.md and `pnpm check:licenses` passes
- The new icons stand beside the 57 in one picture for the owner

**CX-02 FilterBuilder**

- FilterBuilder works as before with its old properties
- Each operator has a sentence in Arabic and English
- The same condition gives the same criteria from all three components
- The server refuses an unknown field or operator

**CX-03 DateRangePicker**

- A saved rule gives new dates on the next day, tested with a held clock
- The first day of the week and the time zone come from the settings
- The end of a month, leap years and the change of the year are among the shared cases
- TypeScript and C# give the same dates for every case
- The sentence of a rule has every Arabic plural
- DateRangePicker is unchanged for those who use it

**CX-04 FilterBar**

- A person shows, hides and orders filters; a required one cannot be hidden
- A hidden filter with a value is still named in the line
- Each filter can be removed alone, and all at once; the focus stays in the bar
- The line is read out when it changes
- It works at 320 pixels and in both directions
- The orders page uses it without a change of its addresses

**CX-05 SavedViews**

- Favorites come first and are kept for each person
- A view with "last 30 days" opens with new dates
- Views saved before still open
- A person without the right cannot share, not by calling the service either
- A field that a person may not read is left out when a shared view opens
- Filters, order, groups, columns and widths come back

**CX-06 RecordPicker**

- A column copied from Excel with 5,000 codes is answered without a frozen page
- Codes with Arabic digits, spaces and leading zeros are found
- Double and unknown codes are named and can be copied
- A code that the person may not see is reported as unknown
- All chosen records can be looked through and removed
- The whole way works with the keyboard
- A list of 200,000 records opens as fast as before

**CX-07 TreeView**

- A node cannot be moved into itself or below itself
- A refused move goes back and says why
- Each move works without a mouse
- A parent shows when only some below it are chosen, also when they are not loaded yet
- 10,000 open nodes scroll without a stop
- Rights decide for each node, and the server decides again

**CX-08 TreeGrid**

- A tree of 100,000 records opens with one request
- Two people who move the same row: the second is told
- The server refuses a circle and a move without the right
- The page of categories works as before

**CX-09 MessageCenter**

- The button shows the number and the worst kind, in words too
- A filter by kind; it is hidden when there is only one kind
- Going to a field in a closed tab opens the tab and sets the focus
- Solved messages leave the list, and the new number is read out
- Messages of the server and of the fields stand together
- It works inside a dialog

**CX-10 RecordMarks**

- A mark is never only a color: it has an icon and words
- A flag is kept for the person, and a failed one goes back
- The same mark stands in a list, a card, a page header and the record picker
- A list can be filtered by favorites
- A person cannot mark a record that they may not open
- Who holds a lock is shown only to those who may see the person

**CX-11 NotificationCenter**

- An approval from the bell runs the same check of rights, state and second person as its page
- Pressing twice, or after somebody else decided, changes nothing and says so
- A rejection can ask for its reason
- Groups open and close, and their unread number is right
- Important ones come first without hiding the time
- Old notices without the new fields look as before

**CX-12 Dialog**

- The title can never be moved out of the window, also after the window shrinks
- Moving and resizing work with the keyboard and are read out
- The start edge is the right one in Arabic
- Full screen and back keeps what was typed and the focus
- The question about unsaved work comes from every way of closing
- Dialog is unchanged

**CX-13 RichTextEditor**

- An image cannot be saved without a description or the mark "decoration"
- Pasted and dropped images go the same way, and none is stored inside the text
- A failed upload can be tried again or removed
- Arabic and English paragraphs keep their direction after saving
- A text without images loads no more code than before
- What the editor writes passes the cleaner of the server unchanged

**CX-14 RichText on the server**

- Attack texts from the public lists come out harmless
- An image from another server, `data:` or SVG is left out
- An image is shown only to those who may see its record
- The list of the editor and that of the server are compared by a test

**CX-15 ComboChart**

- Each axis has its title and unit, and each series says which one it uses, also without color
- The table has every value with its unit
- It works in both directions, and with `chartsLtr`
- A target for each month stands beside the actual value
- Six themes, high contrast and print

**CX-16 WaterfallChart and BulletChart**

- The end of a waterfall equals the sum of its steps, tested with decimals
- Gain, loss and total differ by more than color
- Values below zero work in both
- A bullet row says the value, the target and the difference in words

**CX-17 ScatterChart and BubbleChart**

- Groups have a shape as well as a color
- Each point can be reached with the keyboard, in the order of the horizontal axis
- Points that lie on each other can all be read
- 1,000 points are drawn in less than 200 ms on the test machine

**CX-18 ChartFrame**

- Every chart of the library works in it
- Escape leaves the full screen, and the focus returns to the button
- Each step in and out is read out, and Back of the browser works when the page keeps the path in the address
- Going in works with a finger and with the keyboard

**CX-19 Microcharts**

- Each has its words, so that a cell can be read without seeing it
- 100 rows with a microchart scroll as well as without
- They keep the height of a compact row
- They work in the grid of the admin framework and in SimpleTable

**CX-20 ActivityFeed and Timeline**

- Search and filters are answered by the server and survive a reload when the page keeps them
- No result is told apart from no entry
- The horizontal one starts at the right in Arabic
- 10,000 entries, loaded in parts, scroll without a stop
- On a phone the horizontal one becomes vertical

**CX-21 QuickView**

- Every way to open it leads to the same content
- With the keyboard: open, go through, close, and the focus is back at the link
- It stays open while the mouse crosses to it
- A related record opens in the same place, with a way back
- Actions that the person may not use are absent, and the server checks again
- A failed load can be tried again

**CX-22 ColorPicker**

- HEX, RGB and HSL show the same color and can be typed or pasted
- Everything can be done with the keyboard, unlike in the reference
- The contrast is shown with its number and what it is enough for
- A chosen token stays a token when the theme changes
- The theme editor uses it, and its files stay as they are
- ColorInput without `picker` loads nothing new

**CX-23 Combobox, MultiSelect and ItemList**

- The heading is read once and cannot be chosen
- Typing hides groups without a hit
- Items without a group look as before
- The main script stays below its limit

**CX-24 Calendar and TimePicker**

- The months of Umm al-Qura are right for 1440 to 1460, compared with a published table
- A special day says its name
- The week follows the first day of the settings
- Old uses look the same

**CX-25 MoneyText**

- EGP, KWD and JPY stand with their points in one line, in both directions
- Copying gives the plain amount
- Totals of different currencies are never added

**CX-26 Carousel, WaitDialog and FigureTag**

- The carousel shows one to four items by width and never moves by itself
- The dialog says how far the step is and can be cancelled when the page allows it
- The badge is a button and says so

**CX-27 Milestone check of 1.1**

- All checks pass on `develop`
- The example module uses at least five of the new parts from the kit
- No public name was removed or changed its meaning
- The owner has one page with pictures and the open questions

## 1.2 Advanced analytics

**CX-30 Charts that filter**

- Choosing works by press, touch and keyboard
- What is chosen shows without color
- The donut has it too
- A chosen value stays when new data comes

**CX-31 VisualFilterBar**

- Switching keeps every filter
- The number of requests for one change is one for each chart at most
- On phones the plain filters show

**CX-32 Analytical dashboard**

- Every figure leads to the records it counts, with the same number
- A slow part does not hold the others
- The state is in the address

**CX-33 ChartExplorer**

- A kind that would mislead is not offered, and the reason is shown
- A saved exploration opens the same
- The server decides which measures a person may see

## 1.3 Planning and resources

**CX-40 GanttChart: links**

- All four kinds are drawn, read out and checked
- A link that is broken is named
- Links can be made with the keyboard

**CX-41 Resource allocation**

- Too much work is shown in words and not only in red
- Days off count as no time
- Both parts scroll together

**CX-42 PlanningCalendar**

- An event is copied by mouse and by keyboard
- Hours of each row show as closed time
- 50 rows with 1,000 events in a month scroll without a stop

**CX-43 SinglePlanningCalendar**

- Without `onChange` it is as before
- Events that overlap stay readable
- Events of a whole day can become events with hours

**CX-44 DateStrip**

- The arrows go the right way in both directions
- Marks and closed days are those of Calendar
- It fits 320 pixels

**CX-45 Scheduling**

- Shared cases give the same dates on both sides
- A circle is refused and named
- The person sees every change before it is made

**CX-46 CalendarCard**

- A day with events says how many
- It loads one month at a time
- It fits the parts of the dashboard

## 1.4 Smart components

**CX-50 Description of data**

- No field is described twice
- A field that a person may not read is absent and not hidden
- The types for TypeScript are made by a program
- The owner has agreed to the decision

**CX-51 SmartForm**

- Checks of the server and of the page agree
- One replaced field needs no other change
- It looks like a form written by hand

**CX-52 SmartTable**

- A list page needs no code for its columns
- Order, filters and rights are decided by the server

**CX-53 SmartList**

- The same description serves SmartTable and SmartList

**CX-54 SmartChart**

- Units and formats come from the description
- Its table has the same numbers as SmartTable

**CX-55 ConfigurableCard**

- A faulty description shows an error in its card only
- An address in it is checked
- A module adds a card to the dashboard without React code

## 1.5 Components for AI

**CX-60 AiNotice and states**

- Generated content is marked in words
- A screen reader hears the start and the end, not each word
- Consent is reported to the page and never kept by the component alone
- The library contains no request to any service

**CX-61 AiButton**

- The focus stays when the button changes
- Stop works at any time

**CX-62 Prompts**

- No text of a prompt stands in the page
- The choices use the fields of Lozema

**CX-63 AiWritingAssistant**

- Nothing typed is ever lost
- It works with one selected part of a text
- The answer goes through the list of what is allowed

**CX-64 Regenerate and versions**

- A changed version is not overwritten without a question
- The place, such as 2 of 3, is read out

**CX-65 AiReview**

- Nothing is saved without a person
- Who accepted what is given to the server for the audit log
- All can be refused in one step
