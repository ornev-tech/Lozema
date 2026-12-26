# Lozema beside StartSharp

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

Version 10.19.0. 90 pages of the public demo and the 50 pages of features in the public documentation. The commercial source was not read and nothing of it is used.

Each line is something that can be looked at. The points were chosen for this study, so their number says what was looked at. It is no measure of the whole.

| Area | Points | Both have it | Met in another way | Only Lozema | Lozema does less | Not in Lozema |
| --- | --- | --- | --- | --- | --- | --- |
| Application shell<br>إطار التطبيق | 5 | 3 | 0 | 1 | 0 | 1 |
| Navigation<br>التنقل | 4 | 3 | 1 | 0 | 0 | 0 |
| Search<br>البحث | 4 | 3 | 0 | 1 | 0 | 0 |
| Data grids<br>جداول البيانات | 14 | 11 | 0 | 0 | 2 | 1 |
| Forms<br>النماذج | 7 | 6 | 0 | 1 | 0 | 0 |
| Dialogs<br>النوافذ | 4 | 2 | 0 | 1 | 0 | 1 |
| Filters<br>التصفية | 4 | 4 | 0 | 0 | 0 | 0 |
| Settings<br>الإعدادات | 3 | 3 | 0 | 0 | 0 | 0 |
| Dashboard<br>لوحة المعلومات | 3 | 2 | 0 | 0 | 0 | 1 |
| User administration<br>إدارة المستخدمين | 6 | 5 | 0 | 0 | 0 | 1 |
| Responsive behavior<br>التجاوب مع الشاشات | 3 | 2 | 0 | 1 | 0 | 0 |
| Keyboard navigation<br>لوحة المفاتيح | 4 | 1 | 0 | 3 | 0 | 0 |
| Enterprise workflows<br>أعمال المؤسسات | 9 | 5 | 0 | 1 | 1 | 2 |
| **Together** | 70 | 50 | 1 | 9 | 3 | 7 |

## Accessibility of the demo, measured

10 pages of the public demo with axe-core and the rules of WCAG 2.2 A and AA: 0 without a fault. Every page of the application of Lozema passes the same rules at each change (tests/app/every-page.test.ts). The demo loads libraries from hosts that this computer could not reach, so a few parts of it may have been missing.

| Rule | Pages with a fault |
| --- | --- |
| label-content-name-mismatch | 10 |
| aria-command-name | 4 |
| label | 5 |
| color-contrast | 2 |
| aria-hidden-focus | 2 |
| button-name | 1 |
| image-alt | 1 |
| aria-required-children | 1 |
| listitem | 1 |
| scrollable-region-focusable | 1 |
| aria-input-field-name | 1 |
| target-size | 1 |

## Application shell

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Header, side menu, content and footer<br>رأس وقائمة جانبية ومحتوى وتذييل | Both have it | R001 | [AppShell.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/shell/AppShell.tsx) | – |
| A list of notices behind the bell<br>قائمة الإشعارات خلف الجرس | Both have it | R001, Notifications | [Notices](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Notices) | – |
| Themes chosen by the person<br>المظهر يختاره المستخدم | Both have it | Premium Themes | [ThemeProvider.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/shell/ThemeProvider.tsx) | – |
| An editor for own themes<br>محرر للمظاهر الخاصة | Only Lozema | – | [theme-editor](https://github.com/Lozema/Lozema/tree/develop/docs/theme-editor) | – |
| An assistant that answers questions<br>مساعد يجيب عن الأسئلة | Not in Lozema | AI Assistant | – | A service of its own with costs and private data. Left out of the design system in the first study |

## Navigation

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Side menu with levels<br>قائمة جانبية بمستويات | Both have it | R001 | [shell.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Core/components/shell/shell.ts) | – |
| Path above the page<br>مسار الصفحة | Both have it | R002 | [index.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/index.ts) | – |
| Search in the menu<br>بحث في القائمة | Met in another way | R001 | [search.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Core/components/search/search.ts) | The search of the header finds pages and records together, also with Arabic letters written in other ways |
| Each record has an address of its own<br>لكل سجل عنوان خاص | Both have it | R002 | [useAddress.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/overlays/useAddress.ts) | – |

## Search

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| One search over all records<br>بحث واحد في كل السجلات | Both have it | Global Search | [search.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Core/components/search/search.ts) | – |
| Quick search in a list, also in one field<br>بحث سريع في القائمة أو في حقل واحد | Both have it | R004 | [SearchListHandler.cs](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Host/Services/SearchListHandler.cs) | – |
| A line for conditions such as total>100<br>سطر للشروط مثل total>100 | Both have it | Grid Query Bar | [QueryBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/QueryBar.tsx) | – |
| Arabic letters found in every spelling<br>إيجاد الكلمة العربية بكل كتاباتها | Only Lozema | – | [search.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/browser/search.test.ts) | – |

## Data grids

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Groups by dragging a column<br>التجميع بسحب عمود | Both have it | Drag & Drop Grouping | [GroupingBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/GroupingBar.tsx) | – |
| Totals that the person chooses<br>إجماليات يختارها المستخدم | Both have it | Customizable Summaries | [totals.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/totals.ts) | – |
| Details below a row<br>تفاصيل تحت الصف | Both have it | Expandable Row Details | [details.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/details.ts) | – |
| Endless and virtual scrolling<br>تمرير بلا نهاية | Both have it | Infinite and Virtual Scrolling | [endless.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/endless.ts) | – |
| Editing in the cells, with undo<br>التعديل داخل الخلايا مع التراجع | Both have it | Grid Edit Controller | [edit.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/edit.ts) | – |
| Tree in a grid<br>شجرة داخل الجدول | Both have it | R038.2 | [tree.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/tree.ts) | – |
| Moving rows into another branch by dragging<br>نقل الصفوف بين الفروع بالسحب | Not in Lozema | R038.1 | – | No list of Lozema has a tree that people arrange. The reason stands in capabilities.md |
| Pivot table<br>جدول محوري | Both have it | Pivot Grid | [PivotTable.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/pivot-table/PivotTable.tsx) | – |
| Card view<br>عرض البطاقات | Both have it | Card View | [cards.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/cards.ts) | – |
| Saved views<br>طرق عرض محفوظة | Both have it | Favorite Views | [SavedViews.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/SavedViews.tsx) | – |
| Actions of a row, in place and in a menu<br>إجراءات الصف ظاهرة وفي قائمة | Both have it | Row Actions | [RowActions.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/actions/RowActions.tsx) | – |
| Colors by condition<br>ألوان بحسب الشرط | Lozema does less | R036 | – | A page sets badges and tones for its columns. A person cannot make rules of color, on purpose: a tone says the same thing on every page |
| Names over several columns<br>عنوان فوق عدة أعمدة | Both have it | R052.1 | [grids.ts](https://github.com/Lozema/Lozema/tree/develop/docs/library/site/groups/grid/grids.ts) | – |
| Cells that change by themselves many times a second<br>خلايا تتغير وحدها مرات كثيرة في الثانية | Lozema does less | R053 | [liveCells.tsx](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Shared/liveCells.tsx) | Live cells exist. A stream of many changes a second was not tried |

## Forms

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Fields with buttons inside<br>حقول بأزرار داخلها | Both have it | Editors with Inline Buttons | [TextInput.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/fields/TextInput.tsx) | – |
| Sections and tabs<br>أقسام وتبويبات | Both have it | R017 | [FormSection.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/FormSection.tsx) | – |
| Steps<br>خطوات متتابعة | Both have it | Step by Step Wizard | [Wizard.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/Wizard.tsx) | – |
| Several days in one field<br>عدة أيام في حقل | Both have it | Multi Dates Picker Widget | [dates.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/advanced-forms/dates.tsx) | – |
| Choosing several records from a window<br>اختيار عدة سجلات من نافذة | Both have it | Product Picker Dialog | [record-picker](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/record-picker) | – |
| Fields for each language<br>حقول لكل لغة | Both have it | Translations and Languages | [TranslationFields.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/TranslationFields.tsx) | – |
| All errors above the form, each leading to its field<br>كل الأخطاء أعلى النموذج وتقود إلى حقولها | Only Lozema | – | [ErrorSummary.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/forms/ErrorSummary.tsx) | – |

## Dialogs

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| A record in a window, a panel or in the page<br>السجل في نافذة أو لوحة أو داخل الصفحة | Both have it | R021 | [SidePanel.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/overlays/SidePanel.tsx) | – |
| Asks before changes are lost<br>سؤال قبل ضياع التغييرات | Both have it | R018 | [Dialog.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/overlays/Dialog.tsx) | – |
| Moved and stretched by the person<br>نافذة تُحرَّك ويتغير حجمها | Not in Lozema | R018 | – | Left out on purpose: three sizes and the full screen on phones are enough, and moving has no way for the keyboard |
| A panel that stays beside the page<br>لوحة مثبتة بجانب الصفحة | Only Lozema | – | [SidePanel.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/overlays/SidePanel.tsx) | – |

## Filters

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Lists of values in the head of a column<br>قائمة القيم في رأس العمود | Both have it | Excel Style Filtering | [ColumnFilter.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ColumnFilter.tsx) | – |
| Filters above the list<br>عناصر تصفية فوق القائمة | Both have it | R041.2 | [FilterBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/filters/FilterBar.tsx) | – |
| Conditions with and, or and groups<br>شروط مع «و» و«أو» ومجموعات | Both have it | R041.4 | [FilterBuilder.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/advanced-choices/FilterBuilder.tsx) | – |
| The filter stands in the address<br>التصفية محفوظة في العنوان | Both have it | R041.3 | [useFilters.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/filters/useFilters.ts) | – |

## Settings

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Settings of the system on a page<br>إعدادات النظام في صفحة | Both have it | R082 | [Settings](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Settings) | – |
| Languages and texts changed by an administrator<br>لغات ونصوص يعدلها المدير | Both have it | R083, R084 | [Texts](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Texts) | – |
| Page of the own account<br>صفحة الحساب | Both have it | R087 | [Account](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Administration/Account) | – |

## Dashboard

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Figures, charts and latest records<br>أرقام ورسوم وأحدث السجلات | Both have it | R001 | [DashboardPage.tsx](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Dashboard/DashboardPage.tsx) | – |
| The person arranges the parts<br>المستخدم يرتب الأجزاء | Both have it | R064 | [BoardEditor.tsx](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Dashboard/BoardEditor.tsx) | – |
| New boards from own queries<br>لوحات جديدة من استعلامات خاصة | Not in Lozema | R065 to R067 | – | A builder over the database is a product of its own, with rights and security of its own. Out of the design system since the first study |

## User administration

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| People, roles and rights<br>الأشخاص والأدوار والصلاحيات | Both have it | R085, R086 | [Roles](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Administration/Roles) | – |
| Invitations<br>الدعوات | Both have it | R086 | [Invitations](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Administration/Invitations) | – |
| Activity of a person<br>نشاط الشخص | Both have it | R086 | [ActivityPage.tsx](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Administration/Users/ActivityPage.tsx) | – |
| Second step at the sign-in<br>خطوة ثانية عند الدخول | Both have it | Two Factor Authentication | [SecondFactor](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Administration/SecondFactor) | – |
| Signing in as another person<br>الدخول باسم شخص آخر | Not in Lozema | Login As User | – | A matter of security and of the audit log, not of the design system. Nobody asked for it yet |
| Audit log with old and new value<br>سجل التدقيق بالقيمة القديمة والجديدة | Both have it | R078 | [Audit](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Audit) | Finding F-002 stays open until the owner has checked it on stored records |

## Responsive behavior

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| No page wider than a phone<br>لا صفحة أعرض من الهاتف | Both have it | R001 to R090, one of them 7 pixels too wide | [every-page.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/app/every-page.test.ts) | – |
| Rows become cards on a phone<br>الصفوف تصبح بطاقات على الهاتف | Both have it | R037 | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | – |
| Larger targets for a finger<br>أهداف أكبر للمس | Only Lozema | – | [tokens](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Core/tokens) | – |

## Keyboard navigation

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Arrow keys in the grid<br>الأسهم داخل الجدول | Both have it | R050 | [keys.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/keys.ts) | – |
| F6 between page and panel<br>F6 بين الصفحة واللوحة | Only Lozema | – | [SidePanel.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/overlays/SidePanel.tsx) | – |
| A whole order made without a mouse, as a test<br>طلب كامل دون فأرة، كاختبار | Only Lozema | – | [order-keyboard.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/app/order-keyboard.test.ts) | – |
| Arrows follow the direction of reading<br>الأسهم تتبع اتجاه القراءة | Only Lozema | – | [README.md](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Core/README.md) | – |

## Enterprise workflows

| Point | State | Seen there | Ours | To know |
| --- | --- | --- | --- | --- |
| Import from Excel<br>الاستيراد من Excel | Both have it | R046 | [ImportDialog.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-import/ImportDialog.tsx) | – |
| Export with a choice of columns<br>التصدير مع اختيار الأعمدة | Both have it | Grid Export Dialog | [ExportDialog.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ExportDialog.tsx) | – |
| Background jobs<br>أعمال في الخلفية | Both have it | R077 | [Jobs](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Jobs) | – |
| Many records at once, with progress<br>عدة سجلات معًا مع التقدم | Both have it | R044 | [ChosenBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ChosenBar.tsx) | – |
| Notes on a record<br>ملاحظات على السجل | Both have it | Notes on Records | [CommentThread.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/advanced-data/records/CommentThread.tsx) | – |
| Approval of refunds<br>الموافقة على الاسترداد | Only Lozema | – | [Approvals](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Approvals) | – |
| Reports by a schedule<br>تقارير مجدولة | Not in Lozema | Scheduled Reports | – | Put off in the first study: a job and a letter, no component is missing for it |
| Queue of letters<br>قائمة البريد المنتظر | Lozema does less | Email Queue | [Settings](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Settings) | The page of the mail server shows letters that wait and sends them again. It has no list of all that was sent |
| Email, meetings, work logs, files as applications<br>بريد واجتماعات وسجلات عمل وملفات كتطبيقات | Not in Lozema | R058 to R076 | – | Business modules. The owner put them on hold until the design system is complete |
