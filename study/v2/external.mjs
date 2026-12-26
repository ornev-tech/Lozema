/* Lozema beside two systems that are no library of components: the commercial edition of the admin framework, and the usual workshop for components.
   Read on 2026-12-24 from what everybody can open. `theirs` says where it was seen: R001 to R090 are pages of the public demo (study/v1/results/route-inventory.md, signed in with the account that its login page publishes), other words name a page of the public documentation.
   `ours` is a file of this repository that does it or proves it. State: `both`, `other` (the same need met in another way), `ours` (only Lozema), `part` (ours does less), `none` (ours does not). `why` is needed for `other`, `part` and `none`. */
const p = (name, ar, theirs, ours, state = 'both', why = '') => ({ name, ar, theirs, ours, state, why });
const ADMIN = 'examples/Lozema.Admin';
const REACT = 'src/Lozema.React';
const BRIDGE = 'src/Lozema.Bridge';
const SITE = 'docs/library/site';

export const STATES = { both: 'Both have it', other: 'Met in another way', ours: 'Only Lozema', part: 'Lozema does less', none: 'Not in Lozema' };

/** What was measured on the public demo and on a workshop built here with one component, both on 2026-12-24 with axe-core 4.14.1 and the rules of WCAG 2.2 A and AA. */
export const measured = {
  startsharp: { pages: 10, clean: 0, faults: { 'label-content-name-mismatch': 10, 'aria-command-name': 4, label: 5, 'color-contrast': 2, 'aria-hidden-focus': 2, 'button-name': 1, 'image-alt': 1, 'aria-required-children': 1, listitem: 1, 'scrollable-region-focusable': 1, 'aria-input-field-name': 1, 'target-size': 1 } },
  storybook: { version: '11.1.0', js: 721_937, ours: 924_910, faults: 0 },
  /** The same small page with each free system, printed by measure-others.mjs: bytes after compression, with React where the system needs it, and what axe-core found before and after the window was opened. */
  page: {
    Lozema: { js: 91_954, css: 20_592, faults: [] },
    'IBM Carbon': { js: 169_233, css: 111_399, faults: [] },
    'SAP Fiori': { js: 305_264, css: 0, faults: [] },
    'Microsoft Fluent UI': { js: 162_711, css: 0, faults: ['aria-hidden-focus, 4 places: the marks at the edges of its keyboard groups'] },
    'Ant Design': { js: 353_642, css: 0, faults: [] },
  },
};

/** The seven dimensions, never added up. What nobody measured says so. The numbers of the first two are counted from the other files at each run. */
export const dimensions = {
  existence: ['Component existence', 'وجود المكوّن'],
  coverage: ['Interface coverage', 'تغطية الخصائص'],
  behavior: ['Functional behavior', 'السلوك'],
  visual: ['Visual quality', 'الجودة البصرية'],
  documentation: ['Documentation quality', 'جودة التوثيق'],
  accessibility: ['Accessibility', 'سهولة الوصول'],
  development: ['Developer experience', 'تجربة المطور'],
};
const TYPES = 'Read from types and documentation. Its components were not tested against ours';
const LOOK = 'Not measured. Lozema keeps a look of its own, and only the owner can judge it';
const NOT_READ = 'Not measured. Only names, types and addresses of its documentation were read';
export const judged = {
  'IBM Carbon': { behavior: TYPES, visual: LOOK, documentation: NOT_READ },
  'SAP Fiori': { behavior: TYPES, visual: LOOK, documentation: NOT_READ },
  'Microsoft Fluent UI': { behavior: TYPES, visual: LOOK, documentation: 'Not measured. Its site cannot be read as text' },
  'Ant Design': { behavior: TYPES, visual: LOOK, documentation: NOT_READ },
  DevExtreme: { behavior: `${TYPES}. The grid was compared option by option in grid.md`, visual: LOOK, documentation: NOT_READ, accessibility: 'Not measured: it needs a paid license', development: 'Not measured: it needs a paid license' },
  'Serenity (free)': { coverage: 'Not counted. Lozema stands on it: its editors stay and get the look and the keys from the bridge', behavior: 'The application of Lozema runs on it, and tests/app opens every page', visual: LOOK, documentation: NOT_READ, accessibility: 'Not measured without the bridge. The pages of Lozema that stand on it have no fault', development: 'Not measured' },
  StartSharp: { visual: 'Its type, spacing and colors were measured in the first study. Whether ours look better is for the owner to judge', documentation: 'Not measured. 50 pages of features were read, their quality was not judged' },
  Storybook: { existence: 'Not comparable: it has no components for applications', coverage: 'Not comparable', visual: 'Not measured' },
};

export const external = {
  startsharp: {
    title: 'StartSharp',
    read: 'Version 10.19.0. 90 pages of the public demo and the 50 pages of features in the public documentation. The commercial source was not read and nothing of it is used.',
    areas: [
      { name: 'Application shell', ar: 'إطار التطبيق', points: [
        p('Header, side menu, content and footer', 'رأس وقائمة جانبية ومحتوى وتذييل', 'R001', `${REACT}/shell/AppShell.tsx`),
        p('A list of notices behind the bell', 'قائمة الإشعارات خلف الجرس', 'R001, Notifications', `${ADMIN}/Modules/Notices`),
        p('Themes chosen by the person', 'المظهر يختاره المستخدم', 'Premium Themes', `${REACT}/shell/ThemeProvider.tsx`),
        p('An editor for own themes', 'محرر للمظاهر الخاصة', '–', 'docs/theme-editor', 'ours'),
        p('An assistant that answers questions', 'مساعد يجيب عن الأسئلة', 'AI Assistant', '', 'none', 'A service of its own with costs and private data. Left out of the design system in the first study'),
      ] },
      { name: 'Navigation', ar: 'التنقل', points: [
        p('Side menu with levels', 'قائمة جانبية بمستويات', 'R001', 'src/Lozema.Core/components/shell/shell.ts'),
        p('Path above the page', 'مسار الصفحة', 'R002', `${REACT}/index.ts`),
        p('Search in the menu', 'بحث في القائمة', 'R001', 'src/Lozema.Core/components/search/search.ts', 'other', 'The search of the header finds pages and records together, also with Arabic letters written in other ways'),
        p('Each record has an address of its own', 'لكل سجل عنوان خاص', 'R002', `${REACT}/overlays/useAddress.ts`),
      ] },
      { name: 'Search', ar: 'البحث', points: [
        p('One search over all records', 'بحث واحد في كل السجلات', 'Global Search', 'src/Lozema.Core/components/search/search.ts'),
        p('Quick search in a list, also in one field', 'بحث سريع في القائمة أو في حقل واحد', 'R004', `${ADMIN}/Host/Services/SearchListHandler.cs`),
        p('A line for conditions such as total>100', 'سطر للشروط مثل total>100', 'Grid Query Bar', `${REACT}/grid-tools/QueryBar.tsx`),
        p('Arabic letters found in every spelling', 'إيجاد الكلمة العربية بكل كتاباتها', '–', 'tests/browser/search.test.ts', 'ours'),
      ] },
      { name: 'Data grids', ar: 'جداول البيانات', points: [
        p('Groups by dragging a column', 'التجميع بسحب عمود', 'Drag & Drop Grouping', `${REACT}/grid-tools/GroupingBar.tsx`),
        p('Totals that the person chooses', 'إجماليات يختارها المستخدم', 'Customizable Summaries', `${BRIDGE}/rows/totals.ts`),
        p('Details below a row', 'تفاصيل تحت الصف', 'Expandable Row Details', `${BRIDGE}/rows/details.ts`),
        p('Endless and virtual scrolling', 'تمرير بلا نهاية', 'Infinite and Virtual Scrolling', `${BRIDGE}/rows/endless.ts`),
        p('Editing in the cells, with undo', 'التعديل داخل الخلايا مع التراجع', 'Grid Edit Controller', `${BRIDGE}/rows/edit.ts`),
        p('Tree in a grid', 'شجرة داخل الجدول', 'R038.2', `${BRIDGE}/rows/tree.ts`),
        p('Moving rows into another branch by dragging', 'نقل الصفوف بين الفروع بالسحب', 'R038.1', '', 'none', 'No list of Lozema has a tree that people arrange. The reason stands in capabilities.md'),
        p('Pivot table', 'جدول محوري', 'Pivot Grid', `${REACT}/pivot-table/PivotTable.tsx`),
        p('Card view', 'عرض البطاقات', 'Card View', `${BRIDGE}/rows/cards.ts`),
        p('Saved views', 'طرق عرض محفوظة', 'Favorite Views', `${REACT}/grid-tools/SavedViews.tsx`),
        p('Actions of a row, in place and in a menu', 'إجراءات الصف ظاهرة وفي قائمة', 'Row Actions', `${REACT}/actions/RowActions.tsx`),
        p('Colors by condition', 'ألوان بحسب الشرط', 'R036', '', 'part', 'A page sets badges and tones for its columns. A person cannot make rules of color, on purpose: a tone says the same thing on every page'),
        p('Names over several columns', 'عنوان فوق عدة أعمدة', 'R052.1', `${SITE}/groups/grid/grids.ts`),
        p('Cells that change by themselves many times a second', 'خلايا تتغير وحدها مرات كثيرة في الثانية', 'R053', `${ADMIN}/Modules/Shared/liveCells.tsx`, 'part', 'Live cells exist. A stream of many changes a second was not tried'),
      ] },
      { name: 'Forms', ar: 'النماذج', points: [
        p('Fields with buttons inside', 'حقول بأزرار داخلها', 'Editors with Inline Buttons', `${REACT}/fields/TextInput.tsx`),
        p('Sections and tabs', 'أقسام وتبويبات', 'R017', `${REACT}/forms/FormSection.tsx`),
        p('Steps', 'خطوات متتابعة', 'Step by Step Wizard', `${REACT}/forms/Wizard.tsx`),
        p('Several days in one field', 'عدة أيام في حقل', 'Multi Dates Picker Widget', `${REACT}/advanced-forms/dates.tsx`),
        p('Choosing several records from a window', 'اختيار عدة سجلات من نافذة', 'Product Picker Dialog', `${REACT}/record-picker`),
        p('Fields for each language', 'حقول لكل لغة', 'Translations and Languages', `${REACT}/forms/TranslationFields.tsx`),
        p('All errors above the form, each leading to its field', 'كل الأخطاء أعلى النموذج وتقود إلى حقولها', '–', `${REACT}/forms/ErrorSummary.tsx`, 'ours'),
      ] },
      { name: 'Dialogs', ar: 'النوافذ', points: [
        p('A record in a window, a panel or in the page', 'السجل في نافذة أو لوحة أو داخل الصفحة', 'R021', `${REACT}/overlays/SidePanel.tsx`),
        p('Asks before changes are lost', 'سؤال قبل ضياع التغييرات', 'R018', `${REACT}/overlays/Dialog.tsx`),
        p('Moved and stretched by the person', 'نافذة تُحرَّك ويتغير حجمها', 'R018', '', 'none', 'Left out on purpose: three sizes and the full screen on phones are enough, and moving has no way for the keyboard'),
        p('A panel that stays beside the page', 'لوحة مثبتة بجانب الصفحة', '–', `${REACT}/overlays/SidePanel.tsx`, 'ours'),
      ] },
      { name: 'Filters', ar: 'التصفية', points: [
        p('Lists of values in the head of a column', 'قائمة القيم في رأس العمود', 'Excel Style Filtering', `${REACT}/grid-tools/ColumnFilter.tsx`),
        p('Filters above the list', 'عناصر تصفية فوق القائمة', 'R041.2', `${REACT}/filters/FilterBar.tsx`),
        p('Conditions with and, or and groups', 'شروط مع «و» و«أو» ومجموعات', 'R041.4', `${REACT}/advanced-choices/FilterBuilder.tsx`),
        p('The filter stands in the address', 'التصفية محفوظة في العنوان', 'R041.3', `${REACT}/filters/useFilters.ts`),
      ] },
      { name: 'Settings', ar: 'الإعدادات', points: [
        p('Settings of the system on a page', 'إعدادات النظام في صفحة', 'R082', `${ADMIN}/Modules/Settings`),
        p('Languages and texts changed by an administrator', 'لغات ونصوص يعدلها المدير', 'R083, R084', `${ADMIN}/Modules/Texts`),
        p('Page of the own account', 'صفحة الحساب', 'R087', `${ADMIN}/Modules/Administration/Account`),
      ] },
      { name: 'Dashboard', ar: 'لوحة المعلومات', points: [
        p('Figures, charts and latest records', 'أرقام ورسوم وأحدث السجلات', 'R001', `${ADMIN}/Modules/Dashboard/DashboardPage.tsx`),
        p('The person arranges the parts', 'المستخدم يرتب الأجزاء', 'R064', `${ADMIN}/Modules/Dashboard/BoardEditor.tsx`),
        p('New boards from own queries', 'لوحات جديدة من استعلامات خاصة', 'R065 to R067', '', 'none', 'A builder over the database is a product of its own, with rights and security of its own. Out of the design system since the first study'),
      ] },
      { name: 'User administration', ar: 'إدارة المستخدمين', points: [
        p('People, roles and rights', 'الأشخاص والأدوار والصلاحيات', 'R085, R086', `${ADMIN}/Modules/Administration/Roles`),
        p('Invitations', 'الدعوات', 'R086', `${ADMIN}/Modules/Administration/Invitations`),
        p('Activity of a person', 'نشاط الشخص', 'R086', `${ADMIN}/Modules/Administration/Users/ActivityPage.tsx`),
        p('Second step at the sign-in', 'خطوة ثانية عند الدخول', 'Two Factor Authentication', `${ADMIN}/Modules/Administration/SecondFactor`),
        p('Signing in as another person', 'الدخول باسم شخص آخر', 'Login As User', '', 'none', 'A matter of security and of the audit log, not of the design system. Nobody asked for it yet'),
        p('Audit log with old and new value', 'سجل التدقيق بالقيمة القديمة والجديدة', 'R078', `${ADMIN}/Modules/Audit`, 'both', 'Finding F-002 stays open until the owner has checked it on stored records'),
      ] },
      { name: 'Responsive behavior', ar: 'التجاوب مع الشاشات', points: [
        p('No page wider than a phone', 'لا صفحة أعرض من الهاتف', 'R001 to R090, one of them 7 pixels too wide', 'tests/app/every-page.test.ts'),
        p('Rows become cards on a phone', 'الصفوف تصبح بطاقات على الهاتف', 'R037', `${BRIDGE}/list-grid.ts`),
        p('Larger targets for a finger', 'أهداف أكبر للمس', '–', 'src/Lozema.Core/tokens', 'ours'),
      ] },
      { name: 'Keyboard navigation', ar: 'لوحة المفاتيح', points: [
        p('Arrow keys in the grid', 'الأسهم داخل الجدول', 'R050', `${BRIDGE}/rows/keys.ts`),
        p('F6 between page and panel', 'F6 بين الصفحة واللوحة', '–', `${REACT}/overlays/SidePanel.tsx`, 'ours'),
        p('A whole order made without a mouse, as a test', 'طلب كامل دون فأرة، كاختبار', '–', 'tests/app/order-keyboard.test.ts', 'ours'),
        p('Arrows follow the direction of reading', 'الأسهم تتبع اتجاه القراءة', '–', 'src/Lozema.Core/README.md', 'ours'),
      ] },
      { name: 'Enterprise workflows', ar: 'أعمال المؤسسات', points: [
        p('Import from Excel', 'الاستيراد من Excel', 'R046', `${REACT}/grid-import/ImportDialog.tsx`),
        p('Export with a choice of columns', 'التصدير مع اختيار الأعمدة', 'Grid Export Dialog', `${REACT}/grid-tools/ExportDialog.tsx`),
        p('Background jobs', 'أعمال في الخلفية', 'R077', `${ADMIN}/Modules/Jobs`),
        p('Many records at once, with progress', 'عدة سجلات معًا مع التقدم', 'R044', `${REACT}/grid-tools/ChosenBar.tsx`),
        p('Notes on a record', 'ملاحظات على السجل', 'Notes on Records', `${REACT}/advanced-data/records/CommentThread.tsx`),
        p('Approval of refunds', 'الموافقة على الاسترداد', '–', `${ADMIN}/Modules/Approvals`, 'ours'),
        p('Reports by a schedule', 'تقارير مجدولة', 'Scheduled Reports', '', 'none', 'Put off in the first study: a job and a letter, no component is missing for it'),
        p('Queue of letters', 'قائمة البريد المنتظر', 'Email Queue', `${ADMIN}/Modules/Settings`, 'part', 'The page of the mail server shows letters that wait and sends them again. It has no list of all that was sent'),
        p('Email, meetings, work logs, files as applications', 'بريد واجتماعات وسجلات عمل وملفات كتطبيقات', 'R058 to R076', '', 'none', 'Business modules. The owner put them on hold until the design system is complete'),
      ] },
    ],
  },
  storybook: {
    title: 'Storybook',
    read: `Version ${measured.storybook.version}. The public documentation, and a workshop with one component built and measured here. It is a tool for any library and Lozema's site shows one library, so only the work with components is compared.`,
    areas: [
      { name: 'Interactive controls', ar: 'عناصر التحكم', points: [
        p('Made from the types of the component', 'تُصنع من أنواع المكوّن', 'Controls', `${SITE}/Control.tsx`),
        p('Yes and no, choice, number, text, color, date, lists', 'نعم ولا واختيار ورقم ونص ولون وتاريخ وقوائم', 'Controls', `${SITE}/Control.tsx`),
        p('Data of an example edited as JSON', 'بيانات المثال تُعدّل كنص JSON', 'Controls', `${SITE}/Control.tsx`),
        p('Undo and redo', 'التراجع والإعادة', '–', `${SITE}/history.ts`, 'ours'),
        p('Digits, direction and kind of content', 'الأرقام والاتجاه ونوع المحتوى', '–', `${SITE}/trial.ts`, 'ours'),
        p('A file chosen as a value', 'ملف كقيمة', 'Controls', '', 'none', 'No property of a component takes a file. FileUpload is tried in its own example'),
        p('Changes written back into the source', 'حفظ التغييرات في الشيفرة', 'Controls', '', 'none', 'The site is static and has no access to the source, by design. The code of a trial can be copied'),
      ] },
      { name: 'Stories', ar: 'القصص', points: [
        p('Named examples of one component', 'أمثلة لكل مكوّن لها أسماء', 'Browse stories', `${SITE}/scenes.tsx`),
        p('An address for each', 'عنوان لكل مثال', 'Browse stories', `${SITE}/Stage.tsx`),
        p('What a person does first, before the state is seen', 'خطوات تسبق ظهور الحالة', 'Interaction tests', `${SITE}/act.ts`),
        p('Steps of a play shown one by one', 'عرض خطوات التشغيل واحدة واحدة', 'Interaction tests', '', 'none', 'The steps run at once. They are proven in tests/browser and debugged with Playwright'),
        p('Stories of other projects in one place', 'قصص مشاريع أخرى في مكان واحد', 'Composition', '', 'none', 'Lozema is one library'),
      ] },
      { name: 'Component variants', ar: 'أشكال المكوّن', points: [
        p('All values of a property beside each other', 'كل قيم الخاصية متجاورة', 'Stories', `${SITE}/Looks.tsx`),
        p('Coverage of variants measured at each build', 'قياس تغطية الأشكال عند كل بناء', '–', `${SITE}/completeness`, 'ours'),
        p('Hover, focus and pressed without a pointer', 'المرور والتركيز والضغط دون مؤشر', 'By an addon of the community', `${SITE}/forced.ts`),
      ] },
      { name: 'Documentation structure', ar: 'بنية التوثيق', points: [
        p('A page for each component by itself', 'صفحة تلقائية لكل مكوّن', 'Autodocs', `${SITE}/PartPage.tsx`),
        p('When to use it and when not, keys, screen reader, Arabic', 'متى يُستخدم ومتى لا، والمفاتيح وقارئ الشاشة والعربية', 'Written by hand in MDX', `${SITE}/usage.mjs`),
        p('A missing part fails the build', 'الجزء الناقص يوقف البناء', '–', `${SITE}/completeness/check.mjs`, 'ours'),
        p('Every page in Arabic and English', 'كل صفحة بالعربية والإنجليزية', '–', `${SITE}/texts.mjs`, 'ours'),
        p('Search', 'البحث', 'Browse stories', `${SITE}/find.ts`),
        p('Pages written freely with components in them', 'صفحات حرة فيها مكونات', 'MDX', `${SITE}/guides/guides.mjs`, 'part', 'Guides are written as data and Markdown. A guide cannot hold a live component yet'),
      ] },
      { name: 'Property tables', ar: 'جداول الخصائص', points: [
        p('Name, type, start value and description', 'الاسم والنوع والقيمة الأولى والوصف', 'Autodocs', `${SITE}/Properties.tsx`),
        p('Events apart from properties', 'الأحداث منفصلة عن الخصائص', 'Autodocs', `${SITE}/Properties.tsx`),
        p('Description in two languages', 'وصف بلغتين', '–', `${SITE}/props.mjs`, 'ours'),
        p('Tokens that the component uses', 'المتغيرات التي يستخدمها المكوّن', '–', `${SITE}/Tokens.tsx`, 'ours'),
      ] },
      { name: 'Event logs', ar: 'سجل الأحداث', points: [
        p('Each event with what it carries', 'كل حدث وما يحمله', 'Actions', `${SITE}/Playground.tsx`),
        p('Events sent to the component', 'أحداث تُرسل إلى المكوّن', '–', `${SITE}/Playground.tsx`, 'ours'),
      ] },
      { name: 'Viewport controls', ar: 'عرض الشاشة', points: [
        p('Ready widths and one of its own', 'مقاسات جاهزة ومقاس خاص', 'Viewport', `${SITE}/trial.ts`),
        p('Turning the device', 'تدوير الجهاز', 'Viewport', '', 'part', 'Any width can be set. The height follows the content, so there is no turning'),
        p('Zoom, grid, measuring and outlines', 'التكبير والشبكة والقياس والحدود', 'Measure, Outline, Backgrounds', '', 'none', 'The tools of the browser do this in the frame. Density and themes are in the playground'),
      ] },
      { name: 'Theme switching', ar: 'تبديل المظهر', points: [
        p('Six themes and high contrast', 'ستة مظاهر وتباين عالٍ', 'By globals and an addon', `${SITE}/themes.mjs`),
        p('All themes beside each other', 'كل المظاهر متجاورة', '–', `${SITE}/Looks.tsx`, 'ours'),
        p('Own theme from the editor', 'مظهر خاص من المحرر', '–', 'docs/theme-editor', 'ours'),
      ] },
      { name: 'Accessibility tools', ar: 'أدوات سهولة الوصول', points: [
        p('axe-core over every example, a fault fails the build', 'فحص axe-core لكل مثال، والخطأ يوقف البناء', 'Accessibility tests', 'tests/browser/library.test.ts'),
        p('In every theme and both languages', 'في كل مظهر وباللغتين', '–', 'tests/browser/library.test.ts', 'ours'),
        p('Result shown beside the example', 'النتيجة بجانب المثال', 'Accessibility tests', `${SITE}/PartPage.tsx`, 'part', 'The page says what is checked and by which tests. It does not run the check in front of the reader'),
        p('Pretending weak sight and color blindness', 'محاكاة ضعف النظر وعمى الألوان', 'Accessibility tests', '', 'none', 'The tools of Chromium do this. Contrast is checked for every theme'),
        p('High contrast of Windows as a test', 'التباين العالي في Windows كاختبار', '–', 'tests/browser/library-keys.test.ts', 'ours'),
      ] },
      { name: 'Testing integration', ar: 'ربط الاختبارات', points: [
        p('Examples are what the tests open', 'الاختبارات تفتح الأمثلة نفسها', 'Interaction tests', 'tests/lib/stage.ts'),
        p('Comparison of pictures', 'مقارنة الصور', 'Visual tests, by a paid service', 'tests/visual/visual.mjs'),
        p('Tests started from the page', 'تشغيل الاختبارات من الصفحة', 'Testing widget', '', 'none', 'They run on GitHub and in the terminal'),
        p('Which lines the examples reach', 'الأسطر التي تصل إليها الأمثلة', 'Test coverage', '', 'none', 'The site measures eighteen things for each component, lines of code are not among them'),
      ] },
      { name: 'Source examples', ar: 'أمثلة الشيفرة', points: [
        p('The code of the example, to copy', 'شيفرة المثال للنسخ', 'Docs', `${SITE}/Code.tsx`),
        p('The code follows the controls', 'الشيفرة تتبع عناصر التحكم', 'Docs', `${SITE}/Playground.tsx`),
        p('React, HTML, C# and the admin framework', 'React وHTML وC# وإطار الإدارة', '–', `${SITE}/framework`, 'ours'),
      ] },
      { name: 'Shareable configurations', ar: 'إعدادات تُشارك', points: [
        p('A trial stands in the address', 'التجربة محفوظة في العنوان', 'Controls', `${SITE}/trial.ts`),
        p('Only data is read from an address, never code', 'لا يُقرأ من العنوان إلا بيانات', 'Controls', `${SITE}/trial.ts`),
        p('Settings saved as a file', 'الإعدادات كنص منظم', '–', `${SITE}/Playground.tsx`, 'ours'),
      ] },
      { name: 'Developer experience', ar: 'تجربة المطور', points: [
        p('A changed file is seen at once', 'ظهور التعديل فورًا', 'Vite', 'build/build.mjs', 'part', 'The site is built again as a whole, about five seconds, and the page is loaded again by hand'),
        p('Works for any library and framework', 'يعمل مع أي مكتبة', 'Frameworks', '', 'none', 'Lozema documents Lozema'),
        p('Addons', 'إضافات', 'Addons', '', 'none', 'A new group of pages is a folder. There is no market of addons, and none is planned'),
        p('Instructions for coding agents', 'تعليمات لوكلاء البرمجة', 'Skills, MCP', '', 'none', 'Not asked for. The data of all pages stands in pages.json'),
        p('No service or account needed', 'لا يحتاج خدمة أو حسابًا', 'Free, pictures by a paid service', 'package.json'),
      ] },
    ],
  },
};
