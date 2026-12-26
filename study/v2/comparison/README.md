# Lozema beside the reference systems

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

All 172 entries of the original inventory, each with its place in the code, its counterparts and its gaps. The same as data: [comparison.json](../comparison.json). This is about the code. How much of it the library shows, documents and tests is measured apart, at each build.

| Category | Entries | Built | Partly built | Not built | Different on purpose |
| --- | --- | --- | --- | --- | --- |
| [Foundations](foundations.md) | 10 | 10 | 0 | 0 | 0 |
| [Shell and navigation](shell-and-navigation.md) | 16 | 14 | 0 | 0 | 2 |
| [Buttons and actions](buttons-and-actions.md) | 10 | 10 | 0 | 0 | 0 |
| [Inputs](inputs.md) | 19 | 19 | 0 | 0 | 0 |
| [Selection](selection.md) | 13 | 12 | 0 | 0 | 1 |
| [Date and time](date-and-time.md) | 9 | 9 | 0 | 0 | 0 |
| [Forms](forms.md) | 10 | 10 | 0 | 0 | 0 |
| [Data grid](data-grid.md) | 22 | 22 | 0 | 0 | 0 |
| [Lists and records](lists-and-records.md) | 13 | 13 | 0 | 0 | 0 |
| [Feedback and status](feedback-and-status.md) | 12 | 12 | 0 | 0 | 0 |
| [Overlays](overlays.md) | 11 | 11 | 0 | 0 | 0 |
| [Charts and figures](charts-and-figures.md) | 12 | 12 | 0 | 0 | 0 |
| [Admin patterns](admin-patterns.md) | 15 | 15 | 0 | 0 | 0 |
| **Together** | 172 | 169 | 0 | 0 | 3 |

Of the 169 built ones 1 still waits for a word of the owner (LZ-LST-08, finding F-002). So 168 are built with nothing open, 1 is built and waits, 3 differ on purpose.

## What was read

| System | Package | Version | License | Parts compared |
| --- | --- | --- | --- | --- |
| [IBM Carbon](https://carbondesignsystem.com/) | @carbon/react | 1.123.0 | Apache-2.0 | 80 |
| [SAP Fiori](https://experience.sap.com/fiori-design-web/) | @ui5/webcomponents and @ui5/webcomponents-fiori | 2.29.0 | Apache-2.0 | 91 |
| [Microsoft Fluent UI](https://react.fluentui.dev/) | @fluentui/react-components | 9.75.3 | MIT | 61 |
| [Ant Design](https://ant.design/components/overview/) | antd | 6.7.4 | MIT | 74 |
| [DevExtreme](https://js.devexpress.com/React/Demos/WidgetsGallery/) | devextreme-react | 26.2.3 | Commercial. Only public names were read | 76 |
| [Serenity (free)](https://github.com/serenity-is/Serenity) | @serenity-is/corelib | 10.22.0 | MIT | 41 |

Read on 2026-12-24. Only public names, addresses and documentation were used. No code, picture or style of these systems is in Lozema, and none of them is needed to run it.

## The 4 gaps in the code

| Severity | Entry | Closed by | What is missing |
| --- | --- | --- | --- |
| Low | LZ-NAV-10 Page header | DS-09 | No back property: the back arrow stands in the header of the frame, on every page (approved design) |
| Low | LZ-NAV-16 Link | DS-09 | The specification asks for an underline. The owner decided on 2026-12-24 that nothing is underlined, so a link differs in color and weight |
| Low | LZ-SEL-05 Select | DS-11 | The list is the one of the browser, so a page can neither open it nor hear that it opens or closes. Chosen for the list of the phone and for screen readers; the combobox has a list of its own |
| Waits for the owner | LZ-LST-08 Value change | IM-02.6 | Finding F-002 stays open until the owner has confirmed it on stored entries |
