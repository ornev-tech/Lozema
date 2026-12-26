/* The second inventory: components that the owner ordered on 2026-12-24 beyond the 172 (phase 2, sections 5 and 6).
   Those from 19 on were ordered on 2026-12-26.
   The first inventory is a record of the start and never changes. Nothing here is counted in it, and nothing of it is counted here.
   Arabic name, reason and counterparts stand in outside.mjs, under the same English name.

   One line for each: id, English name, class in outside.mjs, where the code is, how far it is (whole, part, none), the states that its page must show,
   what it must do, the entry of the 172 that stands closest and why it is not the same, and what is missing.
   Code and state as in entries.mjs. A gap: severity, phase, what is missing in English and in Arabic. */
const add = (number, name, code, state, shows, does, near = '', ...gaps) => ({ id: `LZ-ADD-${String(number).padStart(2, '0')}`, name, code: code ? code.split(' ') : [], state, shows: shows.split(' '), does, near, gaps: gaps.map(([severity, work, text, ar]) => ({ severity, work, text, ar })) });

export const additions = [
  add(1, 'QR code', 'Lozema.React/qr-code', 'whole', 'empty too-long', 'Any text as SVG, with size, colors from tokens, four levels of correction, PNG, printing and a description for screen readers'),
  add(2, 'Splitter and resizable panels', 'Lozema.React/layout', 'whole', 'focus dragging collapsed disabled', 'Two or more panels beside or below each other, with smallest and largest sizes, closing, nesting, a layout that is kept, keyboard, touch and both directions'),
  add(3, 'Attachment manager', 'Lozema.React/attachments', 'whole', 'empty loading uploading error denied read-only', 'Several files by dropping or choosing, progress, preview of images and PDF, checks, try again, remove, download, rights, and a storage that the application brings', 'LZ-INP-12 only chooses and sends files, LZ-INP-13 only knows images'),
  add(4, 'Divider', 'Lozema.React/layout', 'whole', 'label icon', 'Beside or below each other, with words or an icon, placed at the start, middle or end, with thickness, color and spacing from tokens, as decoration or with a meaning'),
  add(5, 'Rule builder', 'Lozema.React/rules', 'whole', 'empty error disabled', 'When, if and then as one rule', 'LZ-FRM-09 builds the conditions only and is used for them'),
  add(6, 'Time range picker', 'Lozema.React/combined-fields', 'whole', 'error disabled read-only', 'From and to on one day or over midnight, with the length and a check of the order', 'LZ-DAT-03 is one time'),
  add(7, 'Recurrence editor', 'Lozema.React/rules', 'whole', 'error disabled', 'Repeats by day, week, month or year, with an end, the next dates and the rule in words'),
  add(8, 'Barcode input', 'Lozema.React/combined-fields', 'whole', 'error disabled scanning denied', 'Typed, from a scanner that types, or by camera, with a check of the last digit'),
  add(9, 'Address editor', 'Lozema.React/combined-fields', 'whole', 'error disabled read-only', 'The parts of an address as its country writes it'),
  add(10, 'Unit selector', 'Lozema.React/combined-fields', 'whole', 'error disabled read-only', 'A number with a unit that can be changed, with the value turned into the new unit', 'LZ-INP-03 shows one fixed unit'),
  add(11, 'Scheduler', 'Lozema.React/planning', 'whole', 'loading empty dragging read-only', 'Events that are moved and stretched, rows for people or rooms, working hours and repeated events', 'LZ-DAT-08 only shows events and is its base'),
  add(12, 'Gantt', 'Lozema.React/planning', 'whole', 'loading empty dragging read-only', 'Tasks over time with levels, dependencies and progress'),
  add(13, 'Heatmap', 'Lozema.React/heatmap', 'whole', 'loading empty', 'Numbers in rows and columns as tones, with the numbers for everybody who cannot see them'),
  add(14, 'Comparison viewer', 'Lozema.React/comparison', 'whole', 'loading empty same', 'Two or more whole records side by side, with what differs', 'LZ-LST-08 shows one value before and after'),
  add(15, 'Code block', 'Lozema.React/reading', 'whole', 'copied', 'Code with copying, line numbers and always from left to right'),
  add(16, 'Shortened text with more', 'Lozema.React/reading', 'whole', 'open closed', 'Long text cut after some lines and opened in place'),
  add(17, 'Avatar group', 'Lozema.React/reading', 'whole', 'more empty', 'Several people in little room, with the number of the rest and all names', 'LZ-LST-04 is one person'),
  add(18, 'Free arrangement by dragging', 'Lozema.React/arrange', 'whole', 'dragging disabled empty', 'One way to put things in order by mouse, touch and keyboard, for lists and grids'),
  /* Ordered on 2026-12-26: the ones that were put off as large. */
  add(19, 'Sankey chart', 'Lozema.React/special-charts', 'whole', 'reading empty', 'How amounts go from one place to the next, placed by itself, with every flow in a table', 'LZ-CHT-12 shows one number that gets smaller'),
  add(20, 'Tree map', 'Lozema.React/special-charts', 'whole', 'open empty', 'Many parts of a whole as areas, in groups that open, with a second number as the tone'),
  add(21, 'Polar chart', 'Lozema.React/special-charts', 'whole', 'reading gap empty', 'Values around a circle, as lines to compare shapes or as pieces for what comes around again'),
  add(22, 'Range selector', 'Lozema.React/special-charts', 'whole', 'focus disabled', 'A part of a long time, chosen on a small chart of it with two ends or as one', 'LZ-DAT-02 needs the two dates'),
  add(23, 'Diagram', 'Lozema.React/diagram', 'whole', 'selected dragging empty', 'Steps and what joins them, arranged by itself around the nodes between, and changed by mouse, touch and keyboard', 'LZ-FRM-10 goes from step to step without branches'),
  add(24, 'Product tour', 'Lozema.React/tour', 'whole', 'welcome step last', 'Shows a new page one thing after the other, in the light and with words beside it, once for each person', 'LZ-OVL-06 explains one control when it is asked'),
  add(25, 'Formula editor', 'Lozema.React/formula', 'whole', 'suggestions error no-result disabled read-only', 'Fields and functions as a formula, checked while typing, with a result for example values, and the same small safe language on the server'),
  add(26, 'File manager', 'Lozema.React/file-manager', 'whole', 'selected empty loading uploading failed error denied read-only', 'Folders and files of a server with rights: open, upload, rename, move by pulling or by a list, and delete, with the server side that checks each request', 'LZ-ADD-03 keeps the files of one record without folders'),
  add(27, 'Document viewer', 'Lozema.React/document-viewer', 'whole', 'sheets slides picture text loading broken error too-large unsupported empty', 'PDF, pictures and text inside the page, and the content of Word, Excel and PowerPoint files, read in the browser without a server', 'LZ-ADD-03 opens pictures and PDF of one record'),
  /* Ordered on 2026-12-26 with the expansion of the components. */
  add(28, 'Dynamic date range', 'Lozema.React/dynamic-dates', 'whole', 'fixed two-dates own error disabled read-only', 'A period kept as a rule, such as the last 30 days or this quarter, with the dates that it gives today, and the same rule on the server', 'LZ-DAT-02 keeps two fixed dates'),
  add(29, 'Chosen filters', 'Lozema.React/filter-set', 'whole', 'choosing hidden empty error disabled', 'Filters that each person shows, hides and puts in order, conditions that include or leave out, and every active one in words with its own way out', 'LZ-GRD-04 shows the same filters to everybody'),
  add(30, 'Message center', 'Lozema.React/messages', 'whole', 'open filtered details', 'The errors, warnings and other messages of a page behind one button with their number, a list that leads to each field or record, and the same form for the messages of the server', 'LZ-FRM-04 lists only the errors of a form'),
  add(31, 'Work dialog', 'Lozema.React/work-dialog', 'whole', 'open moved resized full unsaved', 'A dialog that people move by its title, resize at its corner and fill the screen with, with the pointer and with the keyboard', 'LZ-OVL-01 has three fixed sizes and stands in the middle'),
  add(32, 'Combination chart', 'Lozema.React/business-charts', 'whole', 'stacked one-axis below-zero cut reading empty', 'Columns and lines over the same categories, a second axis with a name of its own, and a goal for each category', 'LZ-CHT-03 shows one kind on one axis'),
  add(33, 'Marks on records', 'Lozema.React/record-marks', 'whole', 'quiet failed small disabled unknown', 'The same mark for a draft, a lock with its person, unsaved changes, a flag and a favorite in every place, buttons that put a flag or a star on a record, and the states of a module defined once', 'LZ-FBK-01 is a badge whose words, tone and icon each page chooses for itself'),
  add(34, 'Waterfall chart', 'Lozema.React/business-charts', 'whole', 'below-zero opens empty', 'Steps from one value to another with totals that the chart adds up exactly, a rise and a fall told apart without color, and values below zero', 'LZ-CHT-03 compares values that do not build on each other'),
  add(35, 'Bullet chart', 'Lozema.React/business-charts', 'whole', 'below-zero opens empty', 'Many values against their targets with the period before, up to three ranges, and the difference in words', 'The meter shows one value with its limits'),
  add(36, 'Scatter and bubble chart', 'Lozema.React/business-charts', 'whole', 'reading bubbles together many opens empty', 'Records by two values with a third as their area, a shape for each group, every point read with the keyboard, and points in one place named together', 'LZ-CHT-03 shows values over categories, not two values against each other'),
];

/** Which of them have no counterpart in the administration framework, by id, each with a reason of its own in Arabic and English. All others need an example for the framework or for C#. */
export const withoutCounterpart = {
  'LZ-ADD-01': ['ليس في الإطار ما يرسم رمز QR. يُستخدم المكوّن كما هو في مثال React.', 'The framework draws no QR codes. The component is used as in the React example.'],
  'LZ-ADD-02': ['ليس في الإطار لوحات يغيّر المستخدم مساحتها.', 'The framework has no panels that people size.'],
  'LZ-ADD-04': ['الفاصل عنصر HTML، ولا أداة له في الإطار. اكتبه في قالب الصفحة كما في مثال HTML.', 'A divider is plain HTML, and the framework has no widget for it. Write it in the template of the page as in the HTML example.'],
  'LZ-ADD-05': ['في الإطار محرر شروط، وليس فيه ما يربط حدثًا بشروط وإجراءات. يُستخدم المكوّن كما هو في مثال React.', 'The framework has an editor for conditions, and nothing that joins an event with conditions and actions. The component is used as in the React example.'],
  'LZ-ADD-11': ['ليس في الإطار المجاني جدول بصفوف للأشخاص. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no plan with rows for people. The component is used as in the React example.'],
  'LZ-ADD-12': ['ليس في الإطار المجاني مخطط للمهام على الزمن. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no chart of tasks over time. The component is used as in the React example.'],
  'LZ-ADD-31': ['نافذة الإطار تتحرك ولها مقاسها، وهي للنماذج التي يبنيها. هذا المكوّن لمحتوى صفحات React.', 'The dialog of the framework moves by itself and holds the forms that the framework makes. This one is for the content of React pages.'],
  'LZ-ADD-32': ['ليس في الإطار المجاني رسوم. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no charts. The component is used as in the React example.'],
  'LZ-ADD-34': ['ليس في الإطار المجاني رسوم. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no charts. The component is used as in the React example.'],
  'LZ-ADD-35': ['ليس في الإطار المجاني رسوم. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no charts. The component is used as in the React example.'],
  'LZ-ADD-36': ['ليس في الإطار المجاني رسوم. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no charts. The component is used as in the React example.'],
  'LZ-ADD-13': ['ليس في الإطار جدول يلوّن الأرقام بدرجات.', 'The framework has no table that shows numbers as tones.'],
  'LZ-ADD-14': ['الإطار يعرض سجلًا واحدًا في كل نافذة، ولا يقارن بين سجلات.', 'The framework shows one record in each dialog, and does not compare records.'],
  'LZ-ADD-15': ['الشيفرة وسم `pre` في قالب الصفحة، ولا أداة لها في الإطار.', 'Code is a `pre` element in the template of the page, and the framework has no widget for it.'],
  'LZ-ADD-16': ['الإطار يعرض النص كاملًا أو يقصه في خلية الجدول، ولا يفتحه في مكانه.', 'The framework shows a text whole or cuts it in a cell, and does not open it in place.'],
  'LZ-ADD-17': ['ليس في الإطار صور لعدة أشخاص معًا. يُستخدم المكوّن كما هو في مثال React.', 'The framework has no pictures of several people together. The component is used as in the React example.'],
  'LZ-ADD-19': ['ليس في الإطار رسوم للتدفق. يُستخدم المكوّن كما هو في مثال React.', 'The framework has no charts of flows. The component is used as in the React example.'],
  'LZ-ADD-20': ['ليس في الإطار رسوم بالمساحات. يُستخدم المكوّن كما هو في مثال React.', 'The framework has no charts of areas. The component is used as in the React example.'],
  'LZ-ADD-21': ['ليس في الإطار رسوم دائرية. يُستخدم المكوّن كما هو في مثال React.', 'The framework has no charts on a circle. The component is used as in the React example.'],
  'LZ-ADD-22': ['ليس في الإطار اختيار فترة على رسم. يُستخدم المكوّن كما هو في مثال React.', 'The framework chooses no period on a chart. The component is used as in the React example.'],
  'LZ-ADD-23': ['ليس في الإطار المجاني مخطط للخطوات. يُستخدم المكوّن كما هو في مثال React.', 'The free framework has no diagram of steps. The component is used as in the React example.'],
  'LZ-ADD-24': ['ليس في الإطار جولة في الصفحة. يُستخدم المكوّن كما هو في مثال React.', 'The framework has no tour of a page. The component is used as in the React example.'],
  'LZ-ADD-27': ['ليس في الإطار ما يعرض ملفات Office داخل الصفحة. يُستخدم المكوّن كما هو في مثال React.', 'The framework shows no Office files inside a page. The component is used as in the React example.'],
};
