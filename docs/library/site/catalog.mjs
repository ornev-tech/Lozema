/* Every released component, in the groups of the side menu. The build makes one page for each, in Arabic and in English.
   A part is: name in code, Arabic name, English name, Arabic use, English use. Its example is the constant of the same name in samples.tsx. */
import { fromGroups } from './read-groups.mjs';

const part = (name, ar, en, useAr, useEn, api, controls) => ({ name, ar, en, use: { ar: useAr, en: useEn }, ...(api ? { api } : {}), ...(controls ? { controls } : {}) });
/* What the playground changes where the example is no component with properties. It stands in play.tsx. `still: false` for what only a press shows. */
const control = (name, kind, start, ar, en, more = {}) => ({ name, kind, start, words: [ar, en], ...more });
/* What the types of the component of that name do not hold: a token, a class or an option of a function. */
const row = (name, type, ar, en, more = {}) => ({ name, type, words: [ar, en], ...more });
const token = (name, type, initial, ar, en) => row(name, type, ar, en, { initial });

const own = [
  { id: 'base', icon: 'gear', from: '@lozema/core', ar: 'الأساس', en: 'Foundation', tests: ['base', 'tokens'], parts: [
    part('Colors', 'الألوان', 'Colors', 'ألوان لها أسماء بحسب دورها. تتغير قيمها مع المظهر، ولا يكتب أي مكوّن لونًا بنفسه.', 'Colors named by their role. Their values change with the theme, and no component writes a color of its own.', [
      token('--lozema-bg-page, -surface', 'color', '#fafafa, #ffffff', 'خلفية الصفحة وخلفية ما يقف عليها.', 'The background of the page, and of what stands on it.'),
      token('--lozema-text-primary, -secondary', 'color', '#232f3e, #404959', 'النص الأساسي ونص أقل أهمية.', 'Text, and text that matters less.'),
      token('--lozema-border-default', 'color', '#d3d5d8', 'الحد المعتاد. حد الحقول له متغير آخر بتباين أعلى.', 'The usual border. That of fields is another token with more contrast.'),
      token('--lozema-accent', 'color', '#138296', 'لون المظهر، للزر الرئيسي وما اختير.', 'The color of the theme, for the main button and what is chosen.'),
      token('--lozema-success-text, -danger-text', 'color', '#387010, #cc0b3a', 'نص النجاح ونص الخطأ. لكل حالة أيضًا خلفية وحد.', 'Text for success and for an error. Each state has a background and a border too.'),
      row('data-lz-theme', 'string', 'على html أو أي جزء من الصفحة: اسم المظهر الذي تؤخذ منه القيم. القيم هنا من مظهر haly.', 'On html or any part of a page: the theme that the values come from. Those here are of the theme haly.'),
    ], [control('role', 'choice', 'success', 'الدور', 'Role', { values: ['success', 'info', 'warning', 'danger'] })]),
    part('Typography', 'الخطوط والنصوص', 'Typography', 'أحجام النص وأوزانه، والنص المختلط بين العربية والإنجليزية، والأرقام.', 'Sizes and weights of text, mixed Arabic and English text, and numbers.', [
      token('--lozema-font', 'font-family', 'Poppins, "IBM Plex Sans Arabic"', 'الخطان معًا. يأخذ كل حرف الخط الذي فيه لغته.', 'Both typefaces. Each letter takes the one that has its script.'),
      token('--lozema-body-size', 'length', '0.875rem', 'حجم النص المعتاد.', 'The usual size of text.'),
      token('--lozema-section-size', 'length', '1rem', 'عنوان القسم.', 'The heading of a section.'),
      token('--lozema-caption-size', 'length', '0.75rem', 'السطر الصغير تحت الحقل أو الصورة.', 'The small line under a field or a picture.'),
      row('.lz-num', 'class', 'رقم أو تاريخ: أرقام بعرض واحد، ولا تقلب ترتيب الجملة.', 'A number or a date: digits of one width that do not turn the sentence around.'),
      row('.lz-ltr', 'class', 'ما يُكتب من اليسار دائمًا، مثل هاتف أو رمز.', 'What always runs from left to right, such as a phone number or a code.'),
      row('.lz-small, .lz-muted', 'class', 'سطر أصغر، وسطر أخف.', 'A smaller line, and a quieter one.'),
    ], [control('text', 'string', '', 'النص', 'Text', { still: false })]),
    part('Icon', 'الأيقونات', 'Icons', 'تنعكس الأيقونات التي تشير إلى اتجاه في العربية وحدها.', 'Icons that point somewhere turn around in Arabic by themselves.'),
    part('Print', 'الطباعة', 'Print', 'الصفحة على الورق: بلا قوائم ولا أزرار، وبخلفية بيضاء في كل مظهر، وبكل صفوف الجدول. يحتاج إلى ملف lozema-print.css.', 'The page on paper: without menus and buttons, white in every theme, and with all rows of a list. Needs the file lozema-print.css.', [
      row('.lz-no-print', 'class', 'لا يظهر على الورق.', 'Does not appear on paper.'),
      row('media="print"', 'attribute', 'على رابط الملف، فلا يؤخر عرض الصفحة.', 'On the link to the file, so that it does not hold up the page.'),
    ], [control('paper', 'boolean', false, 'على الورق', 'On paper', { still: false }), control('marked', 'boolean', true, 'الملاحظة لا تُطبع: lz-no-print', 'The note is not printed: lz-no-print', { still: false })]),
    part('LozemaProvider', 'لغة الصفحة', 'Language of the page', 'يخبر كل المكونات بلغة القارئ وأرقامه وتقويمه.', 'Tells every component the language, digits and calendar of the reader.'),
  ] },
  { id: 'pages', icon: 'file', from: '@lozema/react', ar: 'رأس الصفحة والتبويبات', en: 'Page head and tabs', tests: ['tabs'], parts: [
    part('PageHeader', 'رأس الصفحة', 'Page header', 'عنوان الصفحة وحالتها وإجراءاتها.', 'The title of the page, its status and its actions.'),
    part('Breadcrumb', 'مسار الصفحة', 'Breadcrumb', 'يوضح مكان الصفحة ويعيدك إلى المستويات الأعلى.', 'Shows where the page is and leads back to the levels above.'),
    part('Tabs', 'التبويبات', 'Tabs', 'أجزاء من سجل واحد، يظهر منها جزء واحد. لا تستخدمها لخطوات متتابعة.', 'Parts of one record, one shown at a time. Do not use them for steps that follow each other.'),
  ] },
  { id: 'actions', icon: 'check', from: '@lozema/react', ar: 'الأزرار والقوائم', en: 'Buttons and menus', tests: ['actions'], parts: [
    part('Button', 'الزر', 'Button', 'إجراء واحد. زر رئيسي واحد في الصفحة يكفي.', 'One action. One main button for each page is enough.'),
    part('IconButton', 'زر الأيقونة', 'Icon button', 'إجراء معروف في مساحة ضيقة. له اسم يُقرأ ويظهر عند المرور.', 'A well-known action in a small space. Its name is read out and shown on hover.'),
    part('ToggleButton', 'زر التبديل', 'Toggle button', 'يبقى مضغوطًا إلى أن يُضغط مرة أخرى.', 'Stays pressed until it is pressed again.'),
    part('ButtonGroup', 'مجموعة الأزرار', 'Button group', 'أزرار متقاربة المعنى بجانب بعضها.', 'Buttons of a similar meaning beside each other.'),
    part('SplitButton', 'الزر المقسوم', 'Split button', 'الإجراء المعتاد، ومعه بدائل في قائمة.', 'The usual action, with others in a menu.'),
    part('MenuButton', 'زر القائمة', 'Menu button', 'عدة إجراءات خلف زر واحد.', 'Several actions behind one button.'),
    part('SegmentedControl', 'المبدّل المقطعي', 'Segmented control', 'اختيار واحد من خيارات قليلة قصيرة يتغير بها العرض فورًا.', 'One of a few short options that changes the view at once.'),
    part('Toolbar', 'شريط الأدوات', 'Toolbar', 'أدوات صفحة أو جدول. ما لا تتسع له المساحة ينتقل إلى قائمة.', 'The tools of a page or a table. What does not fit moves into a menu.'),
    part('RowActions', 'إجراءات السجل', 'Row actions', 'إجراءات سجل واحد في قائمة. تختفي الإجراءات التي لا يملك المستخدم صلاحيتها.', 'The actions of one record. Those without permission are left out.'),
    part('CopyButton', 'زر النسخ', 'Copy button', 'ينسخ قيمة، ويخبر بالنجاح أو الفشل.', 'Copies a value and says whether that worked.'),
    part('Tooltip', 'التلميح', 'Tooltip', 'كلمات قليلة تشرح عنصرًا. لا تضع فيه معلومة ضرورية.', 'A few words about a control. Put nothing there that people must know.'),
  ] },
  { id: 'fields', icon: 'edit', from: '@lozema/react', ar: 'الحقول', en: 'Fields', tests: ['fields'], parts: [
    part('Field', 'الحقل', 'Field', 'يربط الاسم والمساعدة والخطأ بأي حقل إدخال.', 'Joins a name, a hint and an error to any input.'),
    part('TextInput', 'حقل النص', 'Text input', 'سطر واحد من النص.', 'One line of text.'),
    part('TextArea', 'النص الطويل', 'Text area', 'عدة أسطر، ويكبر مع الكتابة.', 'Several lines. It grows while you type.'),
    part('LetterCount', 'عدّاد الأحرف', 'Letter counter', 'يعدّ أحرف الحقل الذي هو فيه، وما زاد عن الحد يظهر كخطأ.', 'Counts the letters of its field. What is over the limit shows as an error.'),
    part('NumberInput', 'حقل الرقم', 'Number input', 'يقبل الأرقام العربية واللاتينية وفواصلها.', 'Takes Arabic and Latin digits and their separators.'),
    part('MoneyInput', 'حقل المبلغ', 'Money input', 'مبلغ مع عملته، بعدد منازلها العشرية.', 'An amount with its currency and the decimals of that currency.'),
    part('EmailInput', 'حقل البريد', 'Email input', 'عنوان بريد، من اليسار إلى اليمين دائمًا.', 'An email address, always from left to right.'),
    part('UrlInput', 'حقل الرابط', 'Web address input', 'عنوان على الويب، من اليسار إلى اليمين دائمًا.', 'A web address, always from left to right.'),
    part('PasswordInput', 'كلمة المرور', 'Password input', 'يمكن إظهار ما كُتب للتأكد منه.', 'What was typed can be shown to check it.'),
    part('PasswordStrength', 'قوة كلمة المرور', 'Password strength', 'يوضح بالكلمات أي الشروط تحقق.', 'Says in words which rules are met.'),
    part('CodeInput', 'رمز التحقق', 'Code input', 'رمز من رسالة أو من تطبيق. يمكن لصقه كاملًا.', 'A code from a message or an app. It can be pasted as a whole.'),
    part('FileUpload', 'رفع الملفات', 'File upload', 'بالسحب أو بالاختيار، مع التقدم والإلغاء والإعادة.', 'By dropping or choosing, with progress, cancel and try again.'),
  ] },
  { id: 'choices', icon: 'list', from: '@lozema/react', ar: 'الاختيارات', en: 'Choices', tests: ['choices'], parts: [
    part('Checkbox', 'مربع الاختيار', 'Checkbox', 'نعم أو لا، ويُحفظ مع النموذج.', 'Yes or no, saved together with the form.'),
    part('CheckboxGroup', 'مجموعة مربعات', 'Checkbox group', 'عدة اختيارات من قائمة قصيرة.', 'Several choices from a short list.'),
    part('RadioGroup', 'اختيار واحد', 'Radio group', 'اختيار واحد من قائمة قصيرة تظهر كلها.', 'One choice from a short list that is shown as a whole.'),
    part('Switch', 'مفتاح التشغيل', 'Switch', 'تشغيل أو إيقاف يعمل فورًا، بلا زر حفظ.', 'On or off, at once, without a save button.'),
    part('Select', 'القائمة المنسدلة', 'Select', 'اختيار واحد من قائمة لا تحتاج إلى بحث.', 'One choice from a list that needs no search.'),
    part('Combobox', 'القائمة مع البحث', 'Combobox', 'اختيار واحد من قائمة طويلة أو من الخادم.', 'One choice from a long list or from the server.'),
    part('LookupCreate', 'اختيار سجل أو إضافته', 'Lookup with a new record', 'قائمة بحث مع زر يفتح نافذة لإضافة سجل ناقص، ثم يختاره.', 'A combobox with a button that opens a dialog for a missing record and then chooses it.', [
      row('create.label', 'string', 'اسم الزر، ويذكر السجل: «إضافة عميل».', 'The name of the button. It names the record: “Add customer”.', { required: true }),
      row('create.run', '(typed: string) => Promise<ComboItem | null>', 'يفتح نافذتك بما كُتب، ثم يعيد السجل الجديد ليُختار، أو null إن أُلغيت.', 'Opens your dialog with what was typed, then gives back the new record, which is chosen, or null after a cancel.', { required: true, event: true }),
    ], [control('noPermission', 'boolean', false, 'بلا صلاحية الإضافة', 'Without the permission to add')]),
    part('MultiSelect', 'اختيار متعدد', 'Multi-select', 'عدة اختيارات من قائمة طويلة.', 'Several choices from a long list.'),
  ] },
  { id: 'dates', icon: 'calendar', from: '@lozema/react', ar: 'التاريخ والوقت', en: 'Date and time', tests: ['dates'], parts: [
    part('DatePicker', 'اختيار التاريخ', 'Date picker', 'يُكتب التاريخ أو يُختار من التقويم.', 'Type the date or choose it from the calendar.'),
    part('DateRangePicker', 'اختيار فترة', 'Date range picker', 'من يوم إلى يوم، مع فترات جاهزة.', 'From one day to another, with ready periods.'),
    part('TimePicker', 'اختيار الوقت', 'Time picker', 'وقت من اليوم. يمكن كتابة أي دقيقة.', 'A time of the day. Any minute can be typed.'),
    part('DateTimePicker', 'التاريخ والوقت معًا', 'Date and time picker', 'لحظة في منطقة زمنية معروفة.', 'A moment in a known time zone.'),
    part('Calendar', 'التقويم', 'Calendar', 'التقويم وحده، حين يجب أن يبقى ظاهرًا.', 'The calendar alone, where it should stay in view.'),
    part('DateText', 'عرض التاريخ', 'Date text', 'يعرض تاريخًا، ومعه الهجري عند الحاجة.', 'Shows a date, with the Hijri one when needed.'),
    part('HijriDate', 'التاريخ الهجري', 'Hijri date', 'بتقويم أم القرى، للعرض فقط.', 'By the Umm al-Qura calendar, for showing only.'),
    part('RelativeTime', 'الوقت النسبي', 'Relative time', 'منذ متى حدث الشيء، مع التاريخ الكامل عند المرور.', 'How long ago something happened, with the full date on hover.'),
  ] },
  { id: 'forms', icon: 'columns', from: '@lozema/react', ar: 'النماذج والتصفية', en: 'Forms and filters', tests: ['forms'], parts: [
    part('FormSection', 'قسم النموذج', 'Form section', 'حقول متقاربة تحت عنوان، ويمكن طيّها.', 'Related fields under a title. It can fold.'),
    part('ErrorSummary', 'ملخص الأخطاء', 'Error summary', 'كل أخطاء النموذج في أعلاه، وكل منها يقود إلى حقله.', 'All errors of the form at its top. Each leads to its field.'),
    part('SaveBar', 'شريط الحفظ', 'Save bar', 'يظهر عند وجود تغييرات غير محفوظة ويبقى في مكانه.', 'Appears when something is unsaved and stays in view.'),
    part('SettingRow', 'سطر الإعداد', 'Setting row', 'إعداد واحد مع قيمته الأصلية.', 'One setting with its original value.'),
    part('TranslationFields', 'حقول الترجمة', 'Translation fields', 'النص نفسه بعدة لغات، كل لغة باتجاهها.', 'The same text in several languages, each in its own direction.'),
    part('Wizard', 'الخطوات المتتابعة', 'Wizard', 'عمل طويل نادر، خطوة بعد خطوة.', 'A long and rare task, one step after the other.'),
    part('FilterBar', 'شريط التصفية', 'Filter bar', 'البحث والتصفية فوق القائمة، ويمكن حفظها في عنوان الصفحة.', 'Search and filters above a list, kept in the address of the page.'),
  ] },
  { id: 'feedback', icon: 'info', from: '@lozema/react', ar: 'الحالة والرسائل', en: 'Status and messages', tests: ['feedback'], parts: [
    part('Badge', 'الشارة', 'Badge', 'حالة سجل بكلمة أو كلمتين.', 'The status of a record in a word or two.'),
    part('StatusDot', 'نقطة الحالة', 'Status dot', 'حالة تتغير، مثل الاتصال.', 'A state that changes, such as being online.'),
    part('Tags', 'الوسوم', 'Tags', 'كلمات أضافها المستخدم، يمكن حذفها أو اختيارها.', 'Words that people added. They can be removed or chosen.'),
    part('Callout', 'رسالة في الصفحة', 'Callout', 'رسالة تبقى في الصفحة ما دامت صحيحة.', 'A message that stays on the page as long as it is true.'),
    part('Toasts', 'الرسالة القصيرة', 'Toast', 'تأكيد قصير يختفي وحده. الأخطاء تبقى حتى تُغلق.', 'A short confirmation that leaves by itself. Errors stay until they are closed.', [
      row('text', 'string', 'ما حدث، في جملة قصيرة.', 'What happened, in a short sentence.', { required: true }),
      row('options.tone', "'success' | 'info' | 'warning' | 'danger'", 'اللون والأيقونة. رسالة الخطأ تبقى حتى تُغلق.', 'The color and the icon. An error stays until it is closed.', { initial: "'success'" }),
      row('options.action', '{ text: string; run: () => void }', 'اختصار مثل التراجع. يجب أن يكون الفعل نفسه ممكنًا في مكان آخر.', 'A shortcut, such as Undo. The same must also be possible somewhere else on the page.'),
      row('options.duration', 'number', 'مدة البقاء بالمللي ثانية.', 'How long it stays, in milliseconds.', { initial: '6000' }),
    ], [control('tone', 'choice', 'success', 'اللون', 'Tone', { values: ['success', 'info', 'warning', 'danger'], still: false }), control('text', 'string', '', 'النص', 'Text', { still: false }), control('undo', 'boolean', false, 'زر التراجع', 'A button that undoes', { still: false })]),
    part('PopoverButton', 'النافذة الصغيرة', 'Popover', 'خيارات قليلة قرب الزر الذي يفتحها.', 'A few options near the button that opens them.'),
    part('ProgressBar', 'شريط التقدم', 'Progress bar', 'عمل جارٍ تُعرف نسبة ما تم منه.', 'Work in progress with a known share done.'),
    part('Spinner', 'مؤشر الانتظار', 'Spinner', 'انتظار قصير لا تُعرف مدته.', 'A short wait of unknown length.'),
    part('Skeleton', 'شكل الانتظار', 'Skeleton', 'شكل المحتوى قبل وصوله.', 'The shape of the content before it arrives.'),
    part('EmptyState', 'لا يوجد محتوى', 'Empty state', 'يوضح سبب خلو المكان، وما يمكن فعله.', 'Says why a place is empty and what can be done.'),
    part('ErrorPage', 'صفحة الخطأ', 'Error page', 'صفحة لا يمكن عرضها، مع طريق للعودة.', 'A page that cannot be shown, with a way back.'),
  ] },
  { id: 'overlays', icon: 'copy', from: '@lozema/react', ar: 'النوافذ واللوحات', en: 'Dialogs and panels', tests: ['dialogs'], parts: [
    part('Dialog', 'النافذة', 'Dialog', 'عمل قصير يوقف ما خلفه.', 'A short task that stops what is behind it.'),
    part('ConfirmDialog', 'نافذة التأكيد', 'Confirmation dialog', 'سؤال قبل إجراء لا يمكن التراجع عنه.', 'A question before something that cannot be undone.'),
    part('CloseButton', 'زر الإغلاق', 'Close button', 'يغلق النافذة التي هو فيها، ويسأل إن كان فيها ما لم يُحفظ.', 'Closes the dialog around it, and asks when something is unsaved.'),
    part('SidePanel', 'اللوحة الجانبية', 'Side panel', 'تفاصيل بجانب القائمة، ويمكن تثبيتها.', 'Details beside the list. It can be pinned.'),
    part('RecordPanel', 'صفحة السجل', 'Record panel', 'سجل كامل في الصفحة، له عنوان ويُحفظ بلوحة المفاتيح.', 'A whole record in the page, with an address and saving by keyboard.'),
  ] },
  { id: 'content', icon: 'cards', from: '@lozema/react/content', ar: 'عرض المحتوى', en: 'Content', tests: ['content'], parts: [
    part('Card', 'البطاقة', 'Card', 'محتوى مترابط تحت عنوان واحد.', 'Things that belong together under one title.'),
    part('FileList', 'الملفات المحفوظة', 'File list', 'ملفات محفوظة مع سجل: معاينة وتنزيل وحذف.', 'Files saved with a record: look, download and remove.'),
    part('KeyValueList', 'قائمة البيانات', 'Facts', 'بيانات سجل: الاسم ثم القيمة.', 'The facts of a record: a name, then a value.'),
    part('ItemList', 'قائمة العناصر', 'Item list', 'قائمة قصيرة. للسجلات الكثيرة استخدم الجدول.', 'A short list. Use the grid for many records.'),
    part('Avatar', 'الصورة الرمزية', 'Avatar', 'صورة الشخص، أو حرفان من اسمه.', 'The picture of a person, or two letters of the name.'),
    part('Person', 'الشخص', 'Person', 'اسم الشخص مع صورته، حتى بعد حذف حسابه.', 'A name with its picture, also after the account is deleted.'),
    part('ActivityFeed', 'سجل النشاط', 'Activity feed', 'من فعل ماذا ومتى.', 'Who did what, and when.'),
    part('StatusTracker', 'متتبع الحالة', 'Status tracker', 'أين وصل الطلب، وما الذي تأخر.', 'How far an order is and what is late.'),
    part('Accordion', 'الأقسام المطوية', 'Accordion', 'أقسام يفتح القارئ ما يحتاجه منها.', 'Sections of which the reader opens what is needed.'),
    part('InPageNav', 'التنقل داخل الصفحة', 'In-page navigation', 'عناوين صفحة طويلة كروابط، ويظهر منها ما تقرؤه الآن. لصفحة واحدة لا تُقسم إلى تبويبات.', 'The headings of a long page as links. The one being read is marked. For one page that is not split into tabs.'),
  ] },
  { id: 'change', icon: 'history', from: '@lozema/react', ar: 'تغيّر القيمة', en: 'Changed values', tests: ['change'], parts: [
    part('ValueChange', 'القيمة القديمة والجديدة', 'Old and new value', 'القديمة ثم الجديدة بحسب اتجاه القراءة. القيمة الفارغة تُذكر بالكلمات.', 'The old value, then the new one, in the direction of reading. An empty value is said in words.'),
  ] },
  { id: 'charts', icon: 'chart', from: '@lozema/react/charts', ar: 'الرسوم والمؤشرات', en: 'Charts and figures', tests: ['charts'], parts: [
    part('KpiTile', 'المؤشر الرئيسي', 'Key figure', 'رقم واحد مهم وتغيّره.', 'One important number and its change.'),
    part('LineChart', 'الرسم الخطي', 'Line chart', 'التغيّر عبر الزمن. القيمة الناقصة فراغ وليست صفرًا.', 'Change over time. A missing value is a gap, not zero.'),
    part('ColumnChart', 'رسم الأعمدة', 'Column chart', 'مقارنة قيم بجانب بعضها أو فوق بعضها.', 'Compares values, side by side or stacked.'),
    part('BarChart', 'رسم الأعمدة الأفقي', 'Bar chart', 'مقارنة قيم تحت بعضها، حين تكون الأسماء طويلة أو كثيرة.', 'Compares values under each other, where names are long or many.'),
    part('ChartLegend', 'مفتاح الرسم', 'Chart legend', 'أسماء السلاسل. الضغط يخفي سلسلة أو يعيدها.', 'The names of the series. A press hides one or brings it back.'),
    part('Sparkline', 'الرسم المصغّر', 'Sparkline', 'اتجاه الرقم في مساحة صغيرة بجانبه.', 'The course of a number in a small space beside it.'),
    part('Meter', 'مقياس الحد', 'Meter', 'قيمة مقابل حد، مع تنبيه بالكلمات.', 'A value against a limit, with a warning in words.'),
    part('RankedList', 'قائمة الترتيب', 'Ranked list', 'الأعلى أولًا، مثل أكثر المنتجات مبيعًا.', 'The highest first, such as the best-selling products.'),
  ] },
  { id: 'advanced-forms', icon: 'edit', from: '@lozema/react/advanced-forms', ar: 'حقول متقدمة', en: 'Advanced fields', tests: ['advanced-forms'], parts: [
    part('PhoneInput', 'رقم الهاتف', 'Phone number', 'الدولة والرقم. الرقم الملصوق مع رمزه يختار دولته.', 'The country and the number. A number pasted with its code chooses its country.'),
    part('MaskedInput', 'قيمة بشكل ثابت', 'Masked field', 'لقيم مثل رقم الهوية. تظهر الفواصل وحدها.', 'For values such as a national number. The signs appear by themselves.'),
    part('ColorInput', 'اختيار اللون', 'Color picker', 'لون برقمه أو من الألوان الجاهزة، مع أوضح لون للكتابة فوقه.', 'A color by its number or from ready ones, and which text can be read on it.'),
    part('Slider', 'شريط التمرير', 'Slider', 'رقم يسهل اختياره بالسحب. الحقل بجانبه يقبل الرقم الدقيق.', 'A number that is easy to find by dragging. The field beside it takes the exact one.'),
    part('RangeSlider', 'شريط المدى', 'Range slider', 'من رقم إلى رقم، بمقبضين لا يتجاوز أحدهما الآخر.', 'From one number to another, with two handles that cannot pass each other.'),
    part('IconPicker', 'اختيار الأيقونة', 'Icon picker', 'أيقونة من مجموعة لوزيما، بالبحث بالعربية أو الإنجليزية.', 'An icon of the Lozema set, found in Arabic or English.'),
    part('TagInput', 'إدخال الوسوم', 'Tag input', 'كلمات حرة مع اقتراحات. لا تُضاف الكلمة مرتين.', 'Free words with suggestions. A word is not added twice.'),
    part('MultiDatePicker', 'عدة أيام', 'Several dates', 'أيام منفصلة في تقويم واحد، مثل العطلات.', 'Separate days in one calendar, such as holidays.'),
    part('MonthPicker', 'اختيار الشهر', 'Month picker', 'شهر كامل، مثل فترة تقرير.', 'A whole month, such as the period of a report.'),
    part('InlineEdit', 'تعديل في المكان', 'Inline edit', 'نص يُعدّل في مكانه. Enter يحفظ وEscape يعيد النص القديم.', 'A text that is changed where it stands. Enter saves, Escape brings the old text back.'),
  ] },
  { id: 'advanced-choices', icon: 'filter', from: '@lozema/react/advanced-choices', ar: 'اختيارات متقدمة', en: 'Advanced choices', tests: ['advanced-choices'], parts: [
    part('TreeSelect', 'الاختيار من شجرة', 'Tree select', 'عنصر واحد من قائمة متفرعة، مثل التصنيفات. فيها بحث، ويظهر المسار كاملًا.', 'One item of a tree, such as a category. It can be searched and shows the whole path.'),
    part('TreeMultiSelect', 'اختيار عدة عناصر من شجرة', 'Tree select for several', 'اختيار الفرع يختار كل ما تحته.', 'Choosing a branch chooses all that is below it.'),
    part('TransferList', 'قائمتا النقل', 'Transfer list', 'اختيار عناصر كثيرة بنقلها من قائمة إلى أخرى، مثل صلاحيات دور.', 'Chooses many items by moving them from one list to the other, such as the rights of a role.'),
    { ...part('FilterBuilder', 'منشئ التصفية', 'Filter builder', 'شروط يركّبها المستخدم، ومجموعات يكفي فيها شرط واحد. للتصفية المعتادة استخدم FilterBar.', 'Conditions that a person puts together, with groups where one is enough. For the usual filters use FilterBar.'), later: true },
  ] },
  { id: 'rich-text', icon: 'text', from: '@lozema/react/rich-text', ar: 'النص المنسق', en: 'Formatted text', tests: ['rich-text'], parts: [
    part('RichTextEditor', 'محرر النص المنسق', 'Rich text editor', 'نص بعناوين وقوائم وروابط وجداول، ولكل فقرة اتجاهها. يجب أن ينظّف الخادم النص أيضًا قبل حفظه.', 'A text with titles, lists, links and tables, where each paragraph has its own direction. The server must clean the text too before it is saved.'),
  ] },
  { id: 'event-calendar', icon: 'calendar', from: '@lozema/react/event-calendar', ar: 'تقويم المواعيد', en: 'Event calendar', tests: ['event-calendar'], parts: [
    part('EventCalendar', 'تقويم المواعيد', 'Event calendar', 'السجلات بحسب تاريخها: شهر أو أسبوع أو يوم أو قائمة. على الهاتف يعرض الشهر عدد مواعيد كل يوم.', 'Records by their date: a month, a week, a day or a list. On a phone the month shows how many events each day has.'),
  ] },
  { id: 'advanced-charts', icon: 'chart', from: '@lozema/react/advanced-charts', ar: 'رسوم متقدمة', en: 'Advanced charts', tests: ['advanced-charts'], parts: [
    part('DonutChart', 'الرسم الحلقي', 'Donut chart', 'أجزاء من كل، ستة على الأكثر، وكل جزء مكتوب بقيمته ونسبته.', 'Parts of a whole, at most six, each with its value and share in words.'),
    part('ShareBar', 'شريط الحصص', 'Share bar', 'أجزاء من كل في شريط واحد، حين لا تتسع المساحة للحلقة.', 'Parts of a whole in one bar, where a ring takes too much room.'),
    part('GaugeChart', 'العدّاد', 'Gauge', 'قيمة واحدة على قوس، مع الحدود والتنبيه بالكلمات.', 'One value on an arc, with its limits and a warning in words.'),
    part('FunnelChart', 'رسم القمع', 'Funnel chart', 'كم يكمل من خطوة إلى التالية وكم يُفقد بينهما.', 'How many go on from one step to the next, and how many are lost.'),
    part('StatusHistory', 'سجل المرات الأخيرة', 'Status history', 'آخر مرات التشغيل كمربعات صغيرة، مثل النسخ الاحتياطي. الارتفاع يقول ما يقوله اللون.', 'Recent runs as small blocks, such as a backup. The height says the same as the color.'),
  ] },
  { id: 'advanced-records', icon: 'list', from: '@lozema/react/advanced-records', ar: 'سجلات متقدمة', en: 'Advanced records', tests: ['advanced-records'], parts: [
    part('TreeView', 'عرض الشجرة', 'Tree view', 'تصفح التصنيفات أو المجلدات. الفروع الكبيرة تُحمّل عند فتحها.', 'Browses categories or folders. Large branches are loaded when they are opened.'),
    part('CommentThread', 'التعليقات', 'Comments', 'تعليقات وردود على سجل، مع ذكر الأشخاص بعلامة @.', 'Comments and replies on a record, where people are named with an @.'),
    part('HoverCard', 'بطاقة المعاينة', 'Hover card', 'أهم بيانات السجل عند الوقوف على رابطه، وتُحمّل مرة واحدة.', 'The main facts of a record while its link is pointed at, loaded once.'),
    part('ImageViewer', 'عارض الصور', 'Image viewer', 'الصور كبيرة، مع التكبير والتنزيل ووصف كل صورة.', 'Images large, with zoom, download and a description of each.'),
    part('SessionNotice', 'تنبيه انتهاء الجلسة', 'Session notice', 'ينبّه قبل تسجيل الخروج، ولا يضيع ما كُتب في الصفحة.', 'Warns before the person is signed out, and nothing on the page is lost.'),
  ] },
  { id: 'image-manager', icon: 'image', from: '@lozema/react/image-manager', ar: 'مدير الصور', en: 'Image manager', tests: ['image-manager'], parts: [
    part('ImageManager', 'مدير الصور', 'Image manager', 'صور السجل: إضافة وترتيب وعرض وحذف. الأولى هي الرئيسية، وكل تغيير يُحفظ فورًا.', 'The images of a record: add, order, view and delete. The first one is the main image, and every change is saved at once.'),
  ] },
  { id: 'grid-tools', icon: 'filter', from: '@lozema/react/grid-tools', ar: 'أدوات الجداول', en: 'Grid tools', tests: ['grid-tools'], parts: [
    part('QueryBar', 'شريط الاستعلام', 'Query bar', 'بحث يفهم الشروط المكتوبة، مثل الإجمالي>100، بالعربية والإنجليزية، مع اقتراحات.', 'A search that understands typed conditions, such as total>100, in Arabic and English, with suggestions.'),
    part('ColumnFilter', 'تصفية العمود', 'Column filter', 'زر في رأس العمود يفتح قائمة القيم أو شرطًا على رقم أو تاريخ أو نص.', 'A button in the header of a column with its values, or a condition on a number, a date or a text.'),
    part('SavedViews', 'طرق العرض المحفوظة', 'Saved views', 'أعمدة وترتيب وتصفية محفوظة باسم، خاصة بالمستخدم أو مشتركة.', 'Columns, order and filters saved under a name, for one person or shared.'),
    part('GroupingBar', 'شريط التجميع', 'Grouping bar', 'تجميع الصفوف حسب ثلاثة أعمدة على الأكثر، من القائمة أو بالسحب.', 'Groups the rows by up to three columns, from a menu or by dragging.'),
  ] },
  { id: 'grid-import', icon: 'upload', from: '@lozema/react/grid-import', ar: 'الاستيراد من ملف', en: 'Import from a file', tests: ['grid-import'], parts: [
    part('ImportDialog', 'نافذة الاستيراد', 'Import dialog', 'استيراد السجلات من Excel أو CSV: الملف، ثم مطابقة الأعمدة، ثم فحص كل صف قبل الحفظ. الخادم يقرأ الملف.', 'Brings records in from Excel or CSV: the file, its columns, then a check of every row before anything is saved. The server reads the file.'),
  ] },
  { id: 'record-picker', icon: 'search', from: '@lozema/react/record-picker', ar: 'اختيار سجلات', en: 'Record picker', tests: ['record-picker'], parts: [
    { ...part('RecordPicker', 'نافذة اختيار السجلات', 'Record picker dialog', 'اختيار سجل أو أكثر من قائمة طويلة على الخادم. ما تم اختياره يبقى مع البحث والتنقل بين الصفحات.', 'Chooses one or many records from a long list on the server. What is chosen stays chosen while searching and turning pages.'), later: true },
  ] },
  { id: 'pivot-table', icon: 'chart', from: '@lozema/react/pivot-table', ar: 'الجدول المحوري', en: 'Pivot table', tests: ['pivot-table'], parts: [
    part('PivotTable', 'الجدول المحوري', 'Pivot table', 'يلخص السجلات بالعدد أو المجموع حسب حقول يختارها المستخدم، مع تنزيل النتيجة.', 'Summarizes records by count or sum along fields that the person chooses, and downloads the result.'),
  ] },
];
/* The groups of this file stand at 10, 20 and so on. A folder says its own place with `order`. */
export const groups = [...own.map((group, at) => ({ order: (at + 1) * 10, ...group })), ...(await fromGroups('catalog.mjs', 'groups')).flatMap(({ folder, value }) => value.map(group => ({ order: 1000, folder, ...group })))].toSorted((a, b) => a.order - b.order);
export const parts = groups.flatMap(group => group.parts.map(one => ({ ...one, group })));

/** Components that open something over the page. The frame of their playground is high enough for it. */
export const tall = new Set([
  ...groups.filter(group => ['choices', 'dates', 'overlays', 'advanced-choices', 'grid-import', 'record-picker', 'grid-tools'].includes(group.id)).flatMap(group => group.parts.map(one => one.name)),
  ...groups.flatMap(group => group.parts.filter(one => one.tall).map(one => one.name)),
  'MenuButton', 'SplitButton', 'RowActions', 'PopoverButton', 'IconPicker', 'ColorInput', 'PhoneInput', 'MultiDatePicker', 'MonthPicker', 'TagInput', 'HoverCard', 'ImageViewer', 'SessionNotice', 'ImageManager', 'CommentThread', 'Breadcrumb', 'FilterBar', 'ErrorPage',
]);
