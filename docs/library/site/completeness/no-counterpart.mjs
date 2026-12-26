/* The entries that have no counterpart in the administration framework, each with a reason of its own.
   Only these leave the count of "Framework integration", and the page of the component shows the same words.
   The yardstick is study/v1/results/serenity-integration-map.md: measure.test.ts refuses an entry for which it names a source. */
export const noCounterpart = {
  'LZ-FND-01': ['الألوان متغيرات CSS. تأخذها صفحات الإطار من ملف التنسيق وحده، فلا شيفرة تُكتب.', 'Colors are CSS variables. Pages of the framework take them from the style sheet, so there is no code to write.'],
  'LZ-FND-02': ['الخط وأحجامه في ملف التنسيق، ونصوص الإطار ترثها.', 'The typeface and its sizes stand in the style sheet, and the texts of the framework inherit them.'],
  'LZ-FND-03': ['ليس في الإطار مقياس للمسافات. تصل مسافات لوزيما إلى صفحاته من ملف التنسيق.', 'The framework has no scale of spacing. The spacing of Lozema reaches its pages through the style sheet.'],
  'LZ-FND-05': ['ليس في الإطار درجات للظلال والحدود. تأخذ نوافذه وقوائمه درجات لوزيما من ملف التنسيق.', 'The framework has no levels of shadows and borders. Its dialogs and menus take those of Lozema from the style sheet.'],
  'LZ-FND-06': ['ليس في الإطار مدد مسماة للحركة. تأتي المدد من ملف تنسيق لوزيما.', 'The framework has no named durations of motion. They come from the style sheet of Lozema.'],
  'LZ-NAV-07': ['قائمة الإطار الجانبية لا ترسم مسار الصفحة. اكتب المسار في قالب الصفحة.', 'The side menu of the framework does not draw the path to a page. Write the path in the template of the page.'],
  'LZ-NAV-09': ['تبويبات الإطار أفقية فقط.', 'The tabs of the framework are horizontal only.'],
  'LZ-NAV-15': ['ليس في الإطار قائمة تتبع أقسام الصفحة أثناء التمرير.', 'The framework has no list that follows the sections of a page while it scrolls.'],
  'LZ-NAV-16': ['الرابط عنصر HTML عادي، ولا أداة له في الإطار.', 'A link is plain HTML. The framework has no widget for it.'],
  'LZ-ACT-09': ['ليس في الإطار زر ينسخ قيمة ويعلن نسخها.', 'The framework has no button that copies a value and says so.'],
  'LZ-INP-15': ['ليس في الإطار حقل يختار لونًا.', 'The framework has no field that chooses a color.'],
  'LZ-INP-16': ['ليس في الإطار شريط تمرير لقيمة أو لمدى. للرقم فيه حقل عادي.', 'The framework has no slider for a value or a range. It has a plain field for a number.'],
  'LZ-INP-17': ['ليس في الإطار حقل تقييم بالنجوم.', 'The framework has no field for a rating with stars.'],
  'LZ-INP-18': ['ليس في الإطار مساحة يُرسم فيها توقيع.', 'The framework has no area to draw a signature in.'],
  'LZ-INP-19': ['ليس في الإطار حقل يختار أيقونة.', 'The framework has no field that chooses an icon.'],
  'LZ-SEL-12': ['ليس في الإطار قائمتان تنتقل العناصر بينهما. للاختيار المتعدد فيه قائمة واحدة.', 'The framework has no pair of lists between which entries move. For several choices it has one list.'],
  'LZ-SEL-13': ['قوائم الإطار تختار من عناصر معروفة، وليس فيه حقل لكلمات حرة.', 'The lists of the framework choose among known entries. It has no field for free words.'],
  'LZ-DAT-05': ['حقل التاريخ في الإطار ليوم واحد، ولا شيء فيه يجمع أيامًا متفرقة.', 'The date field of the framework is for one day. Nothing in it collects separate days.'],
  'LZ-DAT-08': ['ليس في الإطار تقويم يعرض مواعيد.', 'The framework has no calendar that shows events.'],
  'LZ-DAT-09': ['ينسق الإطار التاريخ والوقت كما هما، ولا يكتب «منذ ساعة».', 'The framework formats a date and time as they are. It does not write “an hour ago”.'],
  'LZ-FRM-06': ['يرسم الإطار الحقول تحت بعضها، وليس فيه صف إعداد بشرح في جانب ومفتاح في الآخر.', 'The framework draws fields below each other. It has no row of a setting with its explanation at one side and a switch at the other.'],
  'LZ-FRM-10': ['نموذج الإطار قطعة واحدة أو تبويبات، وليس فيه خطوات متتابعة.', 'A form of the framework is one piece or has tabs. It has no steps that follow each other.'],
  'LZ-LST-01': ['ليس في الإطار بطاقة جاهزة. البطاقة عنصر HTML له صنف من لوزيما.', 'The framework has no ready card. A card is an HTML element with a class of Lozema.'],
  'LZ-LST-05': ['يعرض الإطار اسم المستخدم نصًا، بلا صورة ولا أحرف أولى.', 'The framework shows the name of a user as text, without a picture or initials.'],
  'LZ-LST-06': ['ليس في الإطار سجل نشاط يُعرض كقائمة.', 'The framework has no activity shown as a feed.'],
  'LZ-LST-07': ['ليس في الإطار تعليقات وردود.', 'The framework has no comments and replies.'],
  'LZ-LST-08': ['ليس في الإطار عرض لقيمة قبل التغيير وبعده.', 'The framework has nothing that shows a value before and after a change.'],
  'LZ-LST-09': ['ليس في الإطار متتبع لمراحل سجل، مثل مراحل شحنة.', 'The framework has no tracker for the stages of a record, such as those of a parcel.'],
  'LZ-LST-10': ['شجرة الإطار جدول أو حقل اختيار. ليس فيه قائمة شجرية للتصفح.', 'A tree in the framework is a grid or a field to choose in. It has no tree to browse.'],
  'LZ-LST-11': ['تُطوى فئات النموذج في الإطار، لكن ليس فيه أقسام قابلة للطي خارج النماذج.', 'The categories of a form can fold in the framework, but it has no folding sections outside forms.'],
  'LZ-LST-12': ['ليس في الإطار عارض صور متتابع.', 'The framework has no carousel of images.'],
  'LZ-FBK-03': ['ليس في الإطار وسوم ملونة. في خلايا جدوله يُكتب الوسم بصنف من لوزيما.', 'The framework has no colored tags. In a cell of its grid a tag is written with a class of Lozema.'],
  'LZ-FBK-11': ['ليس في الإطار عرض لتاريخ حالات سجل.', 'The framework has nothing that shows the earlier states of a record.'],
  'LZ-OVL-07': ['في الإطار تلميح ونافذة، وليس فيه بطاقة منبثقة يبقى فيها محتوى يُستخدم.', 'The framework has tooltips and dialogs, but no popover that holds content to use.'],
  'LZ-CHT-04': ['النسخة المجانية من الإطار بلا رسوم بيانية، ومنها الرسم الحلقي.', 'The free edition of the framework has no charts, the donut among them.'],
  'LZ-CHT-05': ['ليس في الإطار رسم صغير داخل سطر أو خلية.', 'The framework has no small chart inside a line or a cell.'],
  'LZ-CHT-06': ['في الإطار شريط تقدم لعملية تجري، وليس فيه مقياس لقيمة ضمن حد.', 'The framework has a progress bar for work that runs, but no meter for a value within a limit.'],
  'LZ-CHT-07': ['ليس في الإطار شريط يقسم المجموع إلى حصص.', 'The framework has no bar that divides a total into shares.'],
  'LZ-CHT-08': ['ليس في الإطار قائمة مرتبة بأشرطة.', 'The framework has no ranked list with bars.'],
  'LZ-CHT-09': ['لا رسوم بيانية في الإطار المجاني، فلا دليل ألوان لها.', 'The free framework has no charts, so it has no legend for them.'],
  'LZ-CHT-10': ['ليس في الإطار خريطة.', 'The framework has no map.'],
  'LZ-CHT-11': ['ليس في الإطار رسم عداد نصف دائري.', 'The framework has no half-round gauge.'],
  'LZ-CHT-12': ['ليس في الإطار رسم قمعي لمراحل البيع.', 'The framework has no funnel for the stages of a sale.'],
  'LZ-ADM-04': ['يفتح الإطار السجل في نافذة أو صفحة، ولا يعرضه بجانب قائمته.', 'The framework opens a record in a dialog or a page. It does not show it beside its list.'],
};

/** The entries that the map connects to a source in the framework, and those for which it found none. */
export const readMap = text => {
  const rows = [...text.matchAll(/^\| (LZ-[A-Z]+-\d+) \|[^|]*\|[^|]*\| ([^|]*) \|/gm)];
  return { connected: rows.filter(([, , source]) => source !== 'None found').map(([, id]) => id), none: rows.filter(([, , source]) => source === 'None found').map(([, id]) => id) };
};
