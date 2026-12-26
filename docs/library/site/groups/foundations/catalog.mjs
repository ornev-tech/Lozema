/* What every component is made of. The colors, the type, the icons and printing stand in ../../catalog.mjs. */
const token = (name, type, initial, ar, en) => ({ name, type, initial, words: [ar, en] });
const attribute = (name, type, ar, en, more = {}) => ({ name, type, words: [ar, en], ...more });
const choice = (name, values, start, ar, en) => ({ name, kind: 'choice', values, start, words: [ar, en] });
const density = choice('density', ['regular', 'compact', 'touch'], 'regular', 'الكثافة', 'Density');
const part = (id, name, ar, en, useAr, useEn, more) => ({ name, ar, en, use: { ar: useAr, en: useEn }, ids: id, covers: [id], ...more });

export const groups = [
  { id: 'measures', order: 11, icon: 'columns', from: '@lozema/core', ar: 'المقاسات والسلوك المشترك', en: 'Shared sizes and behavior', tests: ['foundations', 'tokens'], parts: [
    part('LZ-FND-03', 'Spacing', 'المسافات والأحجام', 'Spacing and sizes', 'مقياس واحد لكل المسافات، وثلاث كثافات لارتفاع الأزرار والحقول.', 'One scale for all room, and three densities for the height of buttons and fields.', { shows: ['compact', 'regular', 'touch'], words: 'padding margin gap scale density حشو هامش كثافة', controls: [density], api: [
      token('--lozema-space-1 … -14', 'length', '0.25rem … 3.5rem', 'درجات المسافات. الدرجة 4 تساوي 16 بكسل.', 'The steps of space. Step 4 is 16 pixels.'),
      token('--lozema-control-height', 'length', '2rem', 'ارتفاع الأزرار والحقول، ويتغير مع الكثافة.', 'The height of buttons and fields. It changes with the density.'),
      token('--lozema-field-gap', 'length', '0.75rem', 'المسافة بين حقول النموذج.', 'The room between the fields of a form.'),
      token('--lozema-button-pad, -field-pad, -card-pad, -dialog-pad, -cell-pad', 'length', 'space-3, 0.65rem, space-4, space-5, space-3', 'الحشو داخل كل نوع من المكونات.', 'The room inside each kind of component.'),
      token('--lozema-target-min', 'length', '24px', 'أصغر مساحة يمكن ضغطها بالمؤشر.', 'The smallest area that a pointer can press.'),
      attribute('data-density', "'regular' | 'compact' | 'touch'", 'على html أو أي جزء من الصفحة. شاشات اللمس تأخذ touch وحدها إلا مع compact.', 'On html or any part of a page. Touch screens take touch by themselves, unless compact is chosen.'),
    ] }),
    part('LZ-FND-05', 'Elevation', 'الارتفاع والحدود', 'Elevation and borders', 'خمسة مستويات تفصل الطبقات، وأربع درجات للحواف.', 'Five levels that keep layers apart, and four sizes of corners.', { shows: ['flat', 'raised', 'overlay'], words: 'shadow radius border depth ظل حواف حدود', controls: [choice('show', ['levels', 'corners'], 'levels', 'المعروض', 'What to show')], api: [
      token('--lozema-shadow-card', 'shadow', '1', 'المستوى 1: بطاقة على الصفحة.', 'Level 1: a card on the page.'),
      token('--lozema-shadow', 'shadow', '2', 'المستوى 2: قائمة أو رسالة.', 'Level 2: a menu or a message.'),
      token('--lozema-shadow-panel', 'shadow', '3', 'المستوى 3: لوحة جانبية.', 'Level 3: a side panel.'),
      token('--lozema-shadow-dialog', 'shadow', '4', 'المستوى 4: نافذة.', 'Level 4: a dialog.'),
      token('--lozema-line', 'border', '1px solid', 'سمك كل حد وفاصل وشكله. يُكتب قبل لون الحد.', 'Width and style of every border and separator. It stands before the color.'),
      token('--lozema-radius-sm, -md, -lg, -full, -dialog', 'length', '3.5px, 5.25px, 7px', 'استدارة الحواف.', 'How round the corners are.'),
    ] }),
    part('LZ-FND-06', 'Motion', 'الحركة', 'Motion', 'ثلاث مدد ومنحنى واحد لكل تغيّر يُرى. تتوقف لمن طلب حركة أقل.', 'Three durations and one curve for every change that is seen. They stop for people who ask for less motion.', { shows: ['normal', 'reduced'], controls: [{ name: 'reduced', kind: 'boolean', start: false, words: ['حركة أقل', 'Less motion'] }], words: 'animation transition duration easing حركة انتقال مدة', api: [
      token('--lozema-motion-fast', 'time', '120ms', 'تغير لون أو سهم.', 'A color or an arrow changes.'),
      token('--lozema-motion-base', 'time', '200ms', 'ظهور قائمة أو نافذة.', 'A menu or a dialog arrives.'),
      token('--lozema-motion-slow', 'time', '320ms', 'حركة لمسافة كبيرة.', 'Something moves a long way.'),
      token('--lozema-motion-ease-out', 'easing', 'cubic-bezier(.2,0,0,1)', 'يبدأ سريعًا ويهدأ في النهاية.', 'Starts fast and slows down at the end.'),
      token('--lozema-motion-spin, -pulse', 'time', '800ms, 1400ms', 'علامة الانتظار والشكل المنتظر.', 'The waiting sign and the waiting shape.'),
    ] }),
    part('LZ-FND-07', 'LayoutGrid', 'شبكة الصفحة', 'Layout grid', 'اثنا عشر عمودًا لترتيب أجزاء الصفحة، وعمود واحد على الهاتف.', 'Twelve columns to arrange the parts of a page, and one column on a phone.', { shows: ['fluid', 'fixed'], words: 'grid columns row col container breakpoint أعمدة تخطيط', controls: [choice('layout', ['main', 'equal', 'columns'], 'main', 'التوزيع', 'Arrangement'), choice('gap', ['near', 'usual', 'far'], 'usual', 'المسافة', 'Gap'), { name: 'fixed', kind: 'boolean', start: false, words: ['بعرض أقصى', 'With a largest width'] }], api: [
      attribute('.lz-cols', 'class', 'يصف أبناءه المباشرين في 12 عمودًا من 768 بكسل. ما لا صنف له يأخذ الصف كله.', 'Puts its direct children into 12 columns from 768 pixels on. One without a class takes the whole row.'),
      attribute('.lz-span-1 … -12', 'class', 'عدد الأعمدة من 768 بكسل.', 'How many columns from 768 pixels on.'),
      attribute('.lz-wide-span-1 … -12', 'class', 'عدد الأعمدة من 1200 بكسل.', 'How many columns from 1200 pixels on.'),
      attribute('.lz-cols-near, .lz-cols-far', 'class', 'مسافة أصغر أو أكبر بين الأجزاء.', 'Less or more room between the parts.'),
      attribute('.lz-container', 'class', 'محتوى في الوسط بأقصى عرض محدد. من غيره المحتوى بعرض الصفحة كلها.', 'Content in the middle with a largest width. Without it the content is as wide as the page.'),
    ] }),
    part('LZ-FND-08', 'ThemeProvider', 'مزوّد المظهر', 'Theme provider', 'يحدد المظهر والكثافة واللغة والاتجاه، للصفحة أو لجزء منها. مكوّن React، أو أربع خصائص HTML من الخادم.', 'Sets theme, density, language and direction, for a page or a part of it. A React component, or four HTML attributes from a server.', { from: '@lozema/react/shell', words: 'theme dark mode scope provider rtl مظهر داكن اتجاه', controls: [density, choice('language', ['ar', 'en'], 'ar', 'لغة الجزء', 'Language of the part')], api: [
      attribute('data-lz-theme', "ThemeId | 'contrast'", 'رمز المظهر على html أو على عنصر له الصنف lz-scope.', 'The id of the theme, on html or on an element with the class lz-scope.', { initial: 'haly' }),
      attribute('data-density', "'regular' | 'compact' | 'touch'", 'كثافة الأزرار والحقول.', 'The density of buttons and fields.', { initial: 'regular' }),
      attribute('lang, dir', "'ar' | 'en', 'rtl' | 'ltr'", 'اللغة والاتجاه. يُكتبان معًا دائمًا.', 'Language and direction. Always write both.', { required: true }),
      attribute('.lz-scope', 'class', 'جزء من الصفحة بمظهر أو لغة خاصة به: يأخذ الخلفية ولون النص والخط من جديد.', 'A part of a page with a theme or language of its own: it takes background, text color and font anew.'),
      attribute('lozema:theme', 'CustomEvent<SavedTheme>', 'اختار الشخص مظهرًا آخر.', 'The person has chosen another theme.', { event: true }),
    ] }),
    part('LZ-FND-09', 'FocusRing', 'حلقة التركيز', 'Focus ring', 'حلقة واحدة حول كل ما يصل إليه زر Tab. لا تظهر عند الضغط بالمؤشر.', 'One ring around everything that the Tab key reaches. It does not show for a pointer.', { controls: [{ ...choice('surface', ['all', 'page', 'dark', 'inside'], 'all', 'الخلفية', 'Surface'), still: false }], words: 'outline keyboard focus visible تركيز لوحة المفاتيح', api: [
      token('--lozema-focus-width', 'length', '2px', 'سمك الحلقة.', 'The width of the ring.'),
      token('--lozema-border-focus', 'color', 'teal', 'لونها على خلفيات الصفحة.', 'Its color on the surfaces of a page.'),
      token('--lozema-header-focus', 'color', 'header-text', 'لونها على الشريط العلوي والخلفيات الداكنة.', 'Its color on the header and other dark surfaces.'),
      token('--lozema-ring-field, --lozema-ring-width', 'color, length', 'by theme', 'حلقة الحقول أثناء الكتابة.', 'The ring of a field while somebody types.'),
    ] }),
  ] },
];
