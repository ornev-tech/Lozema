/* The frame of an application and its parts, navigation inside a page, and more for forms. */
const part = (id, name, ar, en, useAr, useEn, more = {}) => ({ name, ar, en, use: { ar: useAr, en: useEn }, ids: id, covers: [id], ...more });
const yes = (name, start, ar, en) => ({ name, kind: 'boolean', start, words: [ar, en] });
const open = yes('open', true, 'مفتوحة', 'Open');
const sections = yes('sections', true, 'أيقونة لكل قسم', 'An icon for each section');
const unread = { name: 'unread', kind: 'number', start: 3, words: ['عدد غير المقروء', 'Unread notices'] };
const frame = { frame: true };
const attribute = (name, type, ar, en, more = {}) => ({ name, type, words: [ar, en], ...more });
const event = (name, type, ar, en) => attribute(name, type, ar, en, { event: true });

const side = [
  attribute('data-lz-side', "'open' | 'closed' | 'none'", 'على body: حالة القائمة التي حفظها الخادم. وnone لصفحة هي قسم بنفسها، فتأخذ العرض كله.', 'On body: the state of the menu that the server has saved. none is for a page that is a section by itself and has the full width.', { initial: 'open' }),
  attribute('data-lz-area', 'attribute', 'على أيقونة قسم: يعرض صفحاته، ومعه aria-controls برمز مجموعته.', 'On the icon of a section: shows its pages. aria-controls holds the id of their group.'),
  attribute('data-lz-find-page', 'attribute', 'على حقل داخل القسم: يُبقي الصفحات التي تطابق ما كُتب.', 'On a field in a section: keeps the pages that match what was typed.'),
  attribute('data-lz-toggle-side', 'attribute', 'على زر: يفتح القائمة أو يغلقها، وعلى الشاشات الأضيق يفتح درجًا.', 'On a button: opens or closes the menu, and on narrower screens opens the drawer.'),
  event('lozema:side', "CustomEvent<'open' | 'closed'>", 'تغيرت القائمة. يحفظ التطبيق الاختيار.', 'The menu has changed. The application saves the choice.'),
];
const back = [
  attribute('data-lz-back', 'string', 'على سهم الرجوع: العنوان الذي يُفتح إن لم توجد صفحة سابقة.', 'On the back arrow: the address to open when there is no page before.'),
  event('lozema:leave', 'CustomEvent<() => void>', 'سيغادر القارئ الصفحة. صفحة فيها تعديلات غير محفوظة تمنع ذلك وتسأل.', 'The reader is about to leave. A page with unsaved changes prevents it and asks.'),
];
const search = attribute('data-lz-search', 'string', 'على زر البحث: العنوان الذي يُسأل عن السجلات، أو فارغ للصفحات وحدها.', 'On the search button: the address that is asked for records, or empty for pages only.');
const menu = [
  attribute('aria-current', "'page' | 'true'", 'على رابط الصفحة المفتوحة، أو الأقرب فوقها.', 'On the link of the open page, or of the nearest one above it.'),
  attribute('data-lz-other', 'string', 'اسم الصفحة باللغة الأخرى، للبحث السريع.', 'The name of the page in the other language, for the quick search.'),
  attribute('data-lz-words', 'string', 'كلمات أخرى يبحث بها الناس.', 'Other words that people search for.'),
];
const command = attribute('data-lz-command', 'string', 'على زر أو رابط: يظهر في البحث أمرًا يُنفَّذ. وبلا قيمة يؤخذ اسمه من نصه.', 'On a button or a link: the search offers it as a command. Without a value its text is the name.');
const finds = [
  search, command, ...menu.filter(({ name }) => name !== 'aria-current'),
  attribute('url', 'string', 'خيار في openSearch: العنوان نفسه لمن يفتح النافذة بنفسه.', 'Option of openSearch: the same address, for whoever opens the dialog by hand.'),
  attribute('find', '(query: string) => FoundGroup[] | Promise<FoundGroup[]>', 'خيار: يجيب بدل الخادم، وتحل نتائجه محل صفحات القائمة.', 'Option: answers in place of the server. What it finds also replaces the pages of the menu.'),
  attribute('suggest', '(query: string) => string[]', 'خيار: كلمات تُقترح حين لا توجد نتائج.', 'Option: words to try when nothing was found.'),
  attribute('recent', 'string', 'خيار: اسم تُحفظ تحته آخر خمس عمليات بحث في هذا المتصفح.', 'Option: the name under which this browser keeps the last five searches.'),
];
const theme = [
  attribute('data-lz-choose-theme', 'string', 'على زر: رمز المظهر، أو device أو contrast.', 'On a button: the id of the theme, or device or contrast.'),
  event('lozema:theme', 'CustomEvent<SavedTheme>', 'تغير المظهر. يحفظه التطبيق ليصل مع الصفحة التالية بلا وميض.', 'The theme has changed. The application saves it, so the next page arrives with it and without a flash.'),
];
const notices = [
  attribute('data-lz-notice', 'string', 'رقم الإشعار على رابطه.', 'The id of a notice, on its link.'),
  attribute('data-lz-read-all', 'attribute', 'على زر: يجعل كل الإشعارات مقروءة.', 'On a button: marks all notices as read.'),
  attribute('data-lz-unread', 'number', 'حيث يظهر العدد. الدالة showUnread تغيّره في كل الأماكن.', 'Where the number stands. The function showUnread changes it everywhere.'),
  event('lozema:notice', 'CustomEvent<string>', 'فُتح إشعار، ومعه رقمه.', 'A notice was opened, with its id.'),
  event('lozema:notices', 'CustomEvent', 'صارت كل الإشعارات مقروءة.', 'All notices were marked as read.'),
];

export const groups = [
  { id: 'shell', order: 21, icon: 'panel', from: '@lozema/core', ar: 'أجزاء إطار التطبيق', en: 'Application shell', tests: ['shell', 'frame'], parts: [
    part('LZ-NAV-01', 'AppShell', 'إطار التطبيق', 'App shell', 'الشريط العلوي والقائمة الجانبية ومكان المحتوى، حول كل صفحة إدارة. مكوّن React واحد، أو HTML من الخادم.', 'Header, side menu and the place of the content, around every admin page. One React component, or plain HTML from a server.', { ...frame, from: '@lozema/react/shell', tests: ['shell', 'frame', 'app-shell'], words: 'layout navbar frame قائمة جانبية شريط علوي هيكل', shows: ['expanded', 'collapsed', 'mobile'], controls: [{ name: 'side', kind: 'choice', values: ['open', 'closed'], start: 'open', words: ['القائمة الجانبية', 'Side menu'] }, sections, unread], api: [...side, ...back, search, ...theme] }),
    part('LZ-NAV-02', 'HeaderBar', 'الشريط العلوي', 'Header bar', 'الشعار والبحث وأدوات الشخص في أعلى كل صفحة.', 'The logo, the search and the tools of the person, at the top of every page.', { ...frame, words: 'topbar navbar banner شريط الأدوات العلوي ترويسة', shows: ['default', 'compact'], controls: [yes('search', true, 'زر البحث', 'Search button'), unread], api: [search, ...back] }),
    part('LZ-NAV-03', 'Sidebar', 'القائمة الجانبية', 'Sidebar', 'صفحات التطبيق في مجموعات، ولا يظهر فيها إلا ما يحق للشخص فتحه.', 'The pages of the application in groups. It holds only what the person may open.', { ...frame, words: 'navigation menu side nav قائمة رئيسية تنقل', shows: ['current', 'expanded', 'collapsed'], controls: [yes('limited', false, 'شخص بلا صلاحيات إدارة', 'A person without administration rights')], api: [...menu, ...side], permissions: ['يكتب الخادم روابط ما يحق للشخص فتحه فقط، ويتحقق مرة أخرى عند فتح الصفحة. إخفاء الرابط وحده ليس حماية.', 'The server writes only the links that the person may open, and checks again when the page is opened. Hiding a link is no protection by itself.'] }),
    part('LZ-NAV-04', 'IconRail', 'شريط الأيقونات', 'Icon rail', 'القائمة الجانبية مطوية: أيقونات بأسماء تظهر عند المرور، ومساحة أوسع للمحتوى.', 'The side menu closed: icons whose names show on hover, and more room for the content.', { ...frame, words: 'mini sidebar collapsed قائمة مطوية مصغرة', shows: ['current', 'hover'], controls: [sections], api: side }),
    part('LZ-NAV-05', 'MobileDrawer', 'درج التنقل', 'Mobile drawer', 'القائمة نفسها فوق الصفحة على الهاتف والجهاز اللوحي. ضيّق العرض لترى المثال.', 'The same menu over the page on phones and tablets. Choose a narrow width to see it.', { ...frame, words: 'offcanvas hamburger قائمة الهاتف', shows: ['open', 'closed'], controls: [open], api: side }),
    part('LZ-NAV-06', 'SkipLink', 'رابط التجاوز', 'Skip link', 'أول محطة لزر Tab في الصفحة: ينقل التركيز إلى المحتوى مباشرة.', 'The first stop of the Tab key on a page: it moves the focus straight to the content.', { ...frame, words: 'bypass blocks تخطي المحتوى', shows: ['hidden', 'focused'], controls: [yes('focused', false, 'التركيز على الرابط', 'The link has the focus')] }),
    part('LZ-NAV-11', 'UserMenu', 'قائمة المستخدم', 'User menu', 'حساب الشخص وتسجيل الخروج. وعلى الهاتف تضم اللغة والمظهر أيضًا.', 'The account of the person and signing out. On a phone it also holds language and theme.', { ...frame, words: 'account profile avatar حساب خروج', shows: ['open', 'closed'], controls: [open] }),
    part('LZ-NAV-12', 'LanguageSwitch', 'تبديل اللغة', 'Language switch', 'يغيّر لغة التطبيق واتجاهه، ويبقى القارئ في الصفحة نفسها.', 'Changes the language and the direction of the application. The reader stays on the same page.', { ...frame, words: 'locale arabic english rtl عربي إنجليزي', shows: ['current'], controls: [open] }),
    part('LZ-NAV-13', 'ThemeSwitch', 'تبديل المظهر', 'Theme switch', 'المظاهر الستة والتباين العالي. يتغير الشكل فورًا ويُحفظ الاختيار.', 'The six themes and high contrast. The look changes at once and the choice is kept.', { ...frame, words: 'dark mode colors ألوان داكن', shows: ['light', 'dark', 'system'], controls: [open], api: theme }),
    part('LZ-OVL-09', 'QuickSearch', 'البحث السريع والأوامر', 'Quick search', 'يجد الصفحات والأوامر والسجلات بالعربية والإنجليزية، من أي مكان في التطبيق.', 'Finds pages, commands and records in Arabic and English, from anywhere in the application.', { ...frame, words: 'command palette spotlight ctrl k أوامر', tests: ['search', 'frame'], shows: ['open', 'loading', 'failed', 'no-results'], controls: [yes('open', false, 'مفتوحة', 'Open'), { name: 'records', kind: 'choice', values: ['found', 'slow', 'failed'], start: 'found', words: ['رد الخادم عن السجلات', 'What the server answers about records'] }], api: finds }),
    part('LZ-OVL-10', 'NotificationCenter', 'مركز الإشعارات', 'Notification center', 'جرس بعدد ما لم يُقرأ، وقائمة بأحدث الإشعارات تفتح السجل المقصود.', 'A bell with the number of unread notices, and a list of the latest ones that lead to their record.', { ...frame, words: 'alerts bell inbox تنبيهات جرس', shows: ['unread', 'empty'], controls: [open, unread, yes('empty', false, 'بلا إشعارات', 'No notices')], api: notices }),
  ] },
  { id: 'page-navigation', order: 31, icon: 'list', from: '@lozema/react', ar: 'التنقل داخل الصفحة', en: 'Navigation inside a page', tests: ['tabs', 'frame'], parts: [
    part('LZ-NAV-09', 'VerticalTabs', 'تبويبات رأسية', 'Vertical tabs', 'أقسام صفحة إعدادات في قائمة بجانب المحتوى، مع عدد الأخطاء في كل قسم.', 'The sections of a settings page in a list beside the content, with the number of errors in each.', { words: 'settings sections أقسام الإعدادات', controls: [{ name: 'errors', kind: 'number', start: 1, still: false, words: ['عدد الأخطاء في قسم البريد', 'Errors in the section Mail'] }, { ...yes('off', true, 'قسم الدفع غير متاح', 'The section Payment is off'), still: false }] }),
    part('LZ-NAV-16', 'Link', 'الرابط', 'Link', 'ينقل إلى صفحة أو ملف أو عنوان. يميّزه اللون والوزن، بلا خط تحته.', 'Leads to a page, a file or an address. Color and weight mark it, never a line below it.', { from: '@lozema/react/shell', tests: ['frame', 'app-shell'], words: 'anchor hyperlink url رابط خارجي', controls: [{ name: 'kind', kind: 'choice', values: ['page', 'file', 'new-window', 'unavailable'], start: 'page', still: false, words: ['إلى أين يقود', 'Where it leads'] }, { name: 'text', kind: 'string', start: '', still: false, words: ['النص', 'Text'] }] }),
  ] },
  { id: 'more-forms', order: 41, icon: 'edit', from: '@lozema/react', ar: 'المزيد للنماذج', en: 'More for forms', tests: ['fields', 'frame'], parts: [
    part('LZ-INP-11', 'FieldAddons', 'إضافات الحقل', 'Field add-ons', 'وحدة قياس أو أيقونة أو زر داخل حد الحقل نفسه.', 'A unit, an icon or a button inside the border of the field itself.', { words: 'prefix suffix input group unit وحدة بادئة لاحقة' }),
    part('LZ-FRM-03', 'PropertyForm', 'نموذج من C#', 'Property form', 'نموذج يصفه صنف C# واحد: الحقول والتبويبات والشروط. ترسمه أدوات إطار الإدارة بمظهر لوزيما.', 'A form described by one C# class: fields, tabs and conditions. The widgets of the admin framework draw it in the look of Lozema.', { framework: true, words: 'property grid dialog نموذج خصائص', shows: ['conditional-fields', 'read-only'], controls: [yes('tracked', true, 'تنبيه عند النقص: شرط يُظهر حقلًا', 'Warn when low: a condition that shows a field'), yes('locked', false, 'النموذج كله للقراءة فقط', 'The whole form is only to read')], api: [
      attribute('[FormScript]', 'attribute', 'يجعل الصنف نموذجًا، ومعه مفتاحه الذي تطلبه الصفحة.', 'Makes a form of the class, under the key that the page asks for.', { required: true }),
      attribute('[DisplayText]', 'attribute', 'اسم الحقل، ويمر عبر النصوص المترجمة.', 'The name of the field, taken through the translated texts.'),
      attribute('[Tab], [Category]', 'attribute', 'يبدأ بهما تبويب أو قسم جديد من هذا الحقل.', 'A new tab or section starts at this field.'),
      attribute('[Hint]', 'attribute', 'سطر توضيح تحت الحقل.', 'A line of help below the field.'),
      attribute('[VisibleWhen]', 'attribute', 'يظهر الحقل حين تكون لحقل آخر قيمة، أو قيمة معينة. ليس حماية: الخادم يقرر ما يُقبل.', 'The field shows when another field has a value, or a certain one. It protects nothing: the server decides what is accepted.'),
      attribute('[ReadOnly], [Required]', 'attribute', 'للقراءة فقط، أو لا بد من قيمة. ضع القاعدة نفسها على السجل ليتحقق منها الخادم.', 'Only to read, or a value is needed. Put the same rule on the row, so that the server checks it.'),
    ] }),
  ] },
];
