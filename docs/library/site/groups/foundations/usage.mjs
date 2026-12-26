/* What to know about the foundations. */
const changes = ['لم يُنشر إصدار بعد، فلا تغييرات تُذكر.', 'No version has been released yet, so there are no changes to list.'];
const omit = {
  csharp: ['لا جزء له في الخادم.', 'It has no part on the server.'],
  serenity: ['صفحات إطار الإدارة تأخذ القيم نفسها من ملف التنسيق، بلا TypeScript.', 'Pages of the admin framework take the same values from the style sheet, without TypeScript.'],
  methods: ['قيم وتنسيقات فقط، بلا دوال.', 'Only values and styles, no methods.'],
  changes,
};
/* The columns of a form are named in C#, so its page has an example of that. */
const { csharp: _, ...withoutServer } = omit;
/* The ring has an example for the framework. */
const { serenity: __, ...withFramework } = omit;
const noCss = { css: ['الأصناف جاهزة في ملفات لوزيما، فلا تكتب CSS.', 'The classes are ready in the files of Lozema, so you write no CSS.'] };

export const usage = {
  Spacing: {
    when: ['لكل مسافة أو حشو أو ارتفاع تكتبه في CSS.', 'For every gap, padding or height that you write in CSS.'],
    not: ['ليس لعرض أجزاء الصفحة. استخدم `LayoutGrid`.', 'Not for the width of the parts of a page. Use `LayoutGrid`.'],
    anatomy: [['space', 'خمس عشرة درجة من 4 إلى 56 بكسل.', 'Fifteen steps from 4 to 56 pixels.'], ['data-density', 'الكثافة، وتغيّر الارتفاعات وحدها.', 'The density, which changes heights only.']],
    reader: ['كل ما يُضغط مساحته 24 بكسل على الأقل، و44 على شاشات اللمس.', 'Everything that can be pressed is at least 24 pixels large, and 44 on touch screens.'],
    arabic: ['استخدم أسماء البداية والنهاية مثل padding-inline-start، فتنعكس المسافة مع الاتجاه.', 'Use the names for start and end, such as padding-inline-start, so that the room turns with the direction.'],
    responsive: ['المقاسات بوحدة rem فتكبر مع حجم خط المتصفح. شاشات اللمس تأخذ الكثافة touch وحدها.', 'The steps are in rem, so they grow with the letter size of the browser. Touch screens take the density touch by themselves.'],
    performance: ['متغيرات CSS فقط، بلا سكربت.', 'Only CSS variables, without a script.'],
    right: [['اختر أقرب درجة من المقياس.', 'Take the nearest step of the scale.']], wrong: [['لا تكتب مقاسًا مثل 13px. فحص التصميم يرفضه.', 'Do not write a size such as 13px. The design check refuses it.']],
    limits: [['كثافة الجداول إعداد مستقل: data-grid-density.', 'The density of data grids is a setting of its own: data-grid-density.']],
    near: 'LayoutGrid Typography ThemeProvider', omit,
  },
  Elevation: {
    when: ['لفصل طبقة عن التي تحتها، مثل قائمة فوق صفحة.', 'To keep a layer apart from the one below it, such as a menu over a page.'],
    not: ['ليس للزينة ولا للفت الانتباه. للتنبيه استخدم `Callout`.', 'Not for decoration or attention. To point something out, use `Callout`.'],
    anatomy: [['shadow', 'الظل: كلما ارتفع المستوى زاد.', 'The shadow: it grows with the level.'], ['line', 'الحد حول العنصر.', 'The border around the element.'], ['radius', 'استدارة الحواف.', 'The round corners.']],
    reader: ['لا يكون الظل وحده هو الفاصل أبدًا: مع كل مستوى حد. وفي التباين العالي تختفي الظلال ويبقى الحد.', 'A shadow is never the only separation: every level has a border too. In high contrast the shadows go and the border stays.'],
    arabic: ['الظلال تسقط إلى أسفل فقط، فلا تتغير مع الاتجاه.', 'Shadows fall straight down, so they do not change with the direction.'],
    responsive: ['واحدة على كل الشاشات.', 'The same on all screens.'], performance: ['ظل CSS واحد أو اثنان لكل عنصر، بلا صور.', 'One or two CSS shadows for an element, without pictures.'],
    right: [['استخدم --lozema-line قبل لون الحد.', 'Write --lozema-line before the color of a border.']], wrong: [['لا تضع ظل نافذة على بطاقة لتبدو أهم.', 'Do not give a card the shadow of a dialog to make it look more important.']],
    limits: [['ترتيب الطبقات فوق بعضها له متغيرات أخرى، تبدأ بـ --lozema-layer.', 'Which layer lies on top has tokens of its own, which start with --lozema-layer.']],
    near: 'Card Dialog MenuButton', omit,
  },
  Motion: {
    when: ['عندما يظهر شيء أو يتحرك أو يتغير لونه، ليفهم القارئ من أين جاء.', 'When something appears, moves or changes its color, so that the reader sees where it came from.'],
    not: ['ليس للزينة، ولا لما ينتظره القارئ. للانتظار استخدم `Spinner` أو `Skeleton`.', 'Not for decoration, and not while the reader waits. For waiting use `Spinner` or `Skeleton`.'],
    keys: [['Enter Space', 'يشغّل زر المثال.', 'Presses the button of the example.']],
    anatomy: [['duration', 'المدة: 120 أو 200 أو 320 جزءًا من ألف من الثانية.', 'How long it takes: 120, 200 or 320 milliseconds.'], ['easing', 'المنحنى، وهو واحد للجميع.', 'The curve, the same for all.']],
    reader: ['لمن طلب في جهازه حركة أقل تصبح كل المدد صفرًا.', 'For people who ask their device for less motion, all durations become zero.'],
    arabic: ['ما ينزلق يأتي من بداية السطر: من اليمين في العربية.', 'What slides comes from the start of the line: from the right in Arabic.'],
    responsive: ['واحدة على كل الشاشات.', 'The same on all screens.'], performance: ['حرّك translate وopacity ما أمكن، فهما لا يعيدان ترتيب الصفحة.', 'Move with translate and opacity where you can: they do not arrange the page anew.'],
    right: [['اكتب المدة بالمتغير دائمًا، فتتوقف الحركة وحدها عند من لا يريدها.', 'Always write the duration as a token, so that motion stops by itself for people who do not want it.']], wrong: [['لا تجعل القارئ ينتظر نهاية حركة ليكمل عمله.', 'Do not make a reader wait for the end of a movement.']],
    limits: [['لا توجد حركة عند الخروج: ما يُغلق يختفي فورًا.', 'Nothing moves when it leaves: what is closed is gone at once.']],
    near: 'Dialog SidePanel Spinner Skeleton', omit,
  },
  LayoutGrid: {
    when: ['لوضع بطاقات أو أقسام بجانب بعضها في صفحة.', 'To put cards or sections of a page beside each other.'],
    not: ['ليس للبيانات في صفوف وأعمدة، ولا لترتيب حقول النموذج، فلها `FormSection`.', 'Not for data in rows and columns, and not for the fields of a form, which have `FormSection`.'],
    anatomy: [['lz-container', 'العرض الأقصى، اختياري.', 'The largest width, if you want one.'], ['lz-cols', 'الأعمدة الاثنا عشر.', 'The twelve columns.'], ['lz-span-N', 'كم عمودًا يأخذ الجزء.', 'How many columns a part takes.']],
    reader: ['ترتيب القراءة هو ترتيب الشيفرة دائمًا. لا تغيّر الترتيب بالتنسيق.', 'The reading order is always the order of the code. Do not change it with styles.'],
    arabic: ['العمود الأول على اليمين في العربية، من غير أي شيء تكتبه.', 'The first column is on the right in Arabic, without anything to write.'],
    responsive: ['عمود واحد تحت 768 بكسل، ثم 12 عمودًا. ومن 1200 تسري أصناف lz-wide-span.', 'One column below 768 pixels, then 12. From 1200 the classes lz-wide-span apply.'],
    performance: ['ملف صغير مستقل، أقل من نصف كيلوبايت. حمّله في الصفحات التي تحتاجه فقط.', 'A small file of its own, less than half a kilobyte. Load it only on pages that need it.'],
    right: [['اجعل مجموع الأعمدة في كل صف 12.', 'Let the columns of each row add up to 12.']], wrong: [['لا تضع أعمدة داخل أعمدة لترتيب كلمات. استخدم gap من المقياس.', 'Do not nest columns to arrange words. Use a gap from the scale.']],
    limits: [['لا توجد أصناف لترك أعمدة فارغة. ضع gap أو جزءًا أوسع.', 'There are no classes that leave columns empty. Use a gap or a wider part.']],
    near: 'Spacing Card AppShell', omit: { ...withoutServer, ...noCss },
  },
  ThemeProvider: {
    when: ['مرة واحدة في القالب المشترك، ولجزء من الصفحة بلغة أو مظهر آخر، مثل معاينة رسالة.', 'Once in the shared layout, and for a part of a page in another language or theme, such as the preview of a message.'],
    not: ['ليس لتلوين جزء ليبدو مهمًا. ولاختيار الشخص نفسه استخدم `ThemeSwitch`.', 'Not to color a part so that it looks important. For the choice of the person, use `ThemeSwitch`.'],
    anatomy: [['data-lz-theme', 'الألوان والظلال.', 'Colors and shadows.'], ['data-density', 'الارتفاعات.', 'Heights.'], ['lang, dir', 'الخط وارتفاع السطر والاتجاه.', 'Font, line height and direction.']],
    keys: [['Tab', 'ينتقل إلى العنصر التالي.', 'Goes to the next control.']],
    reader: ['قارئ الشاشة يختار صوت اللغة من lang، فاكتبها على كل جزء بلغة أخرى.', 'A screen reader takes the voice from lang, so write it on every part in another language.'],
    arabic: ['العربية ومن اليمين إلى اليسار هما الأصل. جزء إنجليزي داخل صفحة عربية يأخذ ارتفاع سطر الإنجليزية وحده.', 'Arabic and right to left are the default. An English part of an Arabic page takes the line height of English by itself.'],
    responsive: ['المظهر device يتبع الجهاز: فاتح أو داكن.', 'The choice device follows the device: light or dark.'],
    performance: ['تبديل المظهر يغيّر خاصية واحدة، ولا يحمّل ملفًا آخر.', 'Changing the theme changes one attribute and loads no other file.'],
    right: [['اكتب الخصائص في الخادم، فتصل الصفحة بمظهرها من أول لحظة.', 'Write the attributes on the server, so that the page arrives in its theme.']], wrong: [['لا تكتب dir بغير lang، ولا العكس.', 'Do not write dir without lang, or the other way round.'], ['لا تضع `LozemaProvider` داخله مرة أخرى: كل خصائصه هنا أيضًا.', 'Do not put a `LozemaProvider` inside it again: it takes all of its properties too.']],
    limits: [['مع `AppShell` يُحفظ اختيار الشخص على هذا الجهاز. مرّر `theme` فقط إن كان تطبيقك يحفظه بنفسه.', 'With `AppShell` the choice of the person is kept on this device. Give `theme` only when your application keeps it itself.']],
    methods: [['chooseTheme', '(choice: ThemeChoice): void', 'يغيّر مظهر الصفحة ويحفظه.', 'Changes the theme of the page and keeps it.'], ['savedTheme', '(): ThemeChoice', 'المظهر المحفوظ.', 'The saved theme.'], ['directionOf', "(language: Language): 'rtl' | 'ltr'", 'اتجاه اللغة.', 'The direction of a language.'], ['isRtl', '(element: Element): boolean', 'هل العنصر من اليمين إلى اليسار.', 'Whether an element runs from right to left.']],
    near: 'ThemeSwitch LanguageSwitch LozemaProvider', omit: { changes, ...noCss },
  },
  FocusRing: {
    when: ['موجودة وحدها على كل زر ورابط وحقل. اكتب قاعدة فقط على خلفية داكنة أو في قائمة تقص أطرافها.', 'It is there by itself on every button, link and field. Write a rule only on a dark surface, or in a list that cuts off its edges.'],
    not: ['ليست علامة على العنصر المختار. الاختيار له لون خلفية.', 'It does not mark what is chosen. A choice has a background color.'],
    anatomy: [['outline', 'الحلقة نفسها.', 'The ring itself.'], ['outline-offset', 'بُعدها عن العنصر: 2 بكسل خارجه أو داخله.', 'Its distance: 2 pixels outside the element or inside.']],
    keys: [['Tab', 'ينقل التركيز إلى العنصر التالي وتظهر الحلقة حوله.', 'Moves the focus to the next control and shows the ring around it.'], ['Shift+Tab', 'يرجع إلى العنصر السابق.', 'Goes back to the control before.']],
    reader: ['تباينها مع ما حولها 3 على الأقل في كل مظهر، ولا تُحذف أبدًا.', 'Its contrast with what is around it is at least 3 in every theme, and it is never removed.'],
    arabic: ['متساوية من كل الجهات، فلا يتغير شيء مع الاتجاه.', 'It is the same on all sides, so nothing changes with the direction.'],
    responsive: ['تظهر أيضًا على الهاتف واللوح مع لوحة مفاتيح موصولة.', 'It also shows on a phone or tablet with a keyboard.'], performance: ['قاعدة CSS واحدة لكل العناصر.', 'One CSS rule for all elements.'],
    right: [['غيّر لونها فقط على الخلفيات الداكنة.', 'Change only its color on dark surfaces.']], wrong: [['لا تكتب outline: none. ففحص التصميم والاختبارات تبحث عن الحلقة.', 'Do not write outline: none. The tests look for the ring.']],
    limits: [['الحقول لها حلقة بلون آخر أثناء الكتابة، تظهر مع المؤشر أيضًا.', 'Fields have a ring in another color while somebody types, which a pointer shows too.']],
    near: 'Button SkipLink ThemeProvider', omit: { ...withFramework, looks: ['حلقة واحدة لكل شيء. تظهر في المثال الحي مع مفتاح Tab.', 'One ring for everything. It appears in the live example with the Tab key.'] },
  },
};
