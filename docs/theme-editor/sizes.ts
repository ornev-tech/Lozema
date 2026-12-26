/* Everything a theme can set that is no color: type, room, lines, sizes, density and motion. The colors come from the themes themselves (theme.ts).
   Only values that a component really uses stand here; tests/browser/theme-editor.test.ts checks each one against the built style sheets. */

export type SizeGroup = 'type' | 'room' | 'lines' | 'parts' | 'density' | 'motion';
export type Kind = 'length' | 'ratio' | 'weight' | 'font' | 'spacing' | 'shadow' | 'line' | 'time' | 'curve';
/** Values that a page has more than once: for each language, or for each density. */
export type Variant = 'ar' | 'en' | 'compact' | 'regular' | 'touch';

export interface Size {
  /** Without `--lozema-`. */
  name: string;
  group: SizeGroup;
  kind: Kind;
  words: [ar: string, en: string];
  /** In pixels for lengths, in milliseconds for times. */
  least?: number;
  most?: number;
  per?: 'language' | 'density';
  /** Narrow windows have a value of their own that stays. */
  wide?: true;
}

const length = (group: SizeGroup, least: number, most: number, all: Record<string, [string, string]>, more: Partial<Size> = {}): Size[] => Object.entries(all).map(([name, words]) => ({ name, group, kind: 'length', words, least, most, ...more }));
const plain = (group: SizeGroup, kind: Kind, all: Record<string, [string, string]>, more: Partial<Size> = {}): Size[] => Object.entries(all).map(([name, words]) => ({ name, group, kind, words, ...more }));

export const sizes: readonly Size[] = [
  ...plain('type', 'font', { 'font': ['خط النصوص', 'Font of texts'], 'font-number': ['خط الأرقام', 'Font of numbers'], 'font-code': ['خط الشيفرة', 'Font of code'] }),
  ...length('type', 10, 48, {
    'page-title-size': ['حجم عنوان الصفحة', 'Size of the page title'],
    'dialog-title-size': ['حجم عنوان النافذة', 'Size of the title of a dialog'],
    'section-size': ['حجم عنوان القسم', 'Size of a section title'],
    'body-strong-size': ['حجم العنوان الصغير', 'Size of a small title'],
    'body-size': ['حجم النص', 'Size of text'],
    'caption-size': ['حجم النص الثانوي', 'Size of secondary text'],
    'nav-section-size': ['حجم عناوين القائمة', 'Size of the titles in the side menu'],
    'tiny-size': ['حجم أصغر نص', 'Size of the smallest text'],
    'code-size': ['حجم الشيفرة', 'Size of code'],
    'figure-size': ['حجم الرقم الكبير', 'Size of a key figure'],
  }),
  ...plain('type', 'weight', {
    'page-title-weight': ['وزن عنوان الصفحة', 'Weight of the page title'],
    'dialog-title-weight': ['وزن عنوان النافذة', 'Weight of the title of a dialog'],
    'section-weight': ['وزن عنوان القسم', 'Weight of a section title'],
    'body-strong-weight': ['وزن النص البارز والروابط', 'Weight of strong text and links'],
    'body-weight': ['وزن النص', 'Weight of text'],
    'weight-medium': ['الوزن المتوسط، مثل رأس الجدول', 'Medium weight, such as heads of tables'],
    'button-weight': ['وزن نص الأزرار', 'Weight of buttons'],
    'nav-active-weight': ['وزن الصفحة الحالية في القائمة', 'Weight of the current page in the menu'],
    'figure-weight': ['وزن الرقم الكبير', 'Weight of a key figure'],
  }),
  ...plain('type', 'ratio', {
    'body-line': ['ارتفاع سطر النص', 'Line height of text'],
    'body-strong-line': ['ارتفاع سطر العنوان الصغير', 'Line height of a small title'],
    'caption-line': ['ارتفاع سطر النص الثانوي', 'Line height of secondary text'],
    'section-line': ['ارتفاع سطر عنوان القسم', 'Line height of a section title'],
    'dialog-title-line': ['ارتفاع سطر عنوان النافذة', 'Line height of the title of a dialog'],
    'page-title-line': ['ارتفاع سطر عنوان الصفحة', 'Line height of the page title'],
    'figure-line': ['ارتفاع سطر الرقم الكبير', 'Line height of a key figure'],
  }, { per: 'language', least: 1, most: 2.5 }),
  ...plain('type', 'spacing', { 'letter-spacing': ['المسافة بين الحروف الإنجليزية', 'Space between Latin letters'] }),

  ...length('room', 0, 96, Object.fromEntries(['1', '1-5', '2', '2-5', '3', '3-5', '4', '5', '6', '7', '8', '9', '10', '12', '14'].map(step => [`space-${step}`, [`درجة المسافات ${step.replace('-', '.')}`, `Step ${step.replace('-', '.')} of the scale`]]))),
  ...length('room', 0, 64, {
    'button-pad': ['الحشو على جانبي الزر', 'Room at the sides of a button'],
    'field-pad': ['الحشو على جانبي الحقل', 'Room at the sides of a field'],
    'card-pad': ['حشو البطاقة', 'Room inside a card'],
    'dialog-pad': ['حشو النافذة', 'Room inside a dialog'],
    'cell-pad': ['الحشو على جانبي خلية الجدول', 'Room at the sides of a cell'],
  }),
  ...length('room', 0, 96, {
    'page-gap': ['المسافة على جانبي الصفحة', 'Room at the sides of the page'],
    'page-gap-top': ['المسافة أعلى الصفحة', 'Room above the page'],
    'page-gap-end': ['المسافة أسفل الصفحة', 'Room below the page'],
  }, { wide: true }),

  ...length('lines', 0, 4, { 'border-width': ['سمك الحدود والفواصل', 'Width of borders and separators'] }),
  ...plain('lines', 'line', { 'border-style': ['شكل الحدود والفواصل', 'Style of borders and separators'] }),
  ...length('lines', 1, 6, { 'focus-width': ['سمك حلقة التركيز', 'Width of the focus ring'] }),
  ...length('lines', 0, 32, {
    'radius-sm': ['الحواف الصغيرة', 'Small corners'],
    'radius-md': ['الحواف المتوسطة: الأزرار والحقول والبطاقات', 'Medium corners: buttons, fields, cards'],
    'radius-lg': ['الحواف الكبيرة', 'Large corners'],
    'radius-dialog': ['حواف النوافذ', 'Corners of dialogs'],
  }),
  ...plain('lines', 'shadow', {
    'shadow-card': ['المستوى 1: البطاقات', 'Level 1: cards'],
    'shadow': ['المستوى 2: القوائم والرسائل', 'Level 2: menus and messages'],
    'shadow-panel': ['المستوى 3: اللوحات الجانبية', 'Level 3: side panels'],
    'shadow-dialog': ['المستوى 4: النوافذ', 'Level 4: dialogs'],
  }),

  ...length('parts', 40, 96, { 'header-height': ['ارتفاع الشريط العلوي', 'Height of the header'] }),
  ...length('parts', 160, 480, { 'side-width': ['عرض قائمة التطبيق مع القائمة الجانبية', 'Width of the app menu with the side menu'] }, { per: 'language' }),
  ...length('parts', 40, 96, { 'rail-width': ['عرض قائمة التطبيق', 'Width of the app menu'] }),
  ...length('parts', 240, 480, { 'side-width-drawer': ['عرض القائمة في الهاتف', 'Width of the menu on a phone'] }),
  ...length('parts', 960, 2560, { 'page-width': ['أقصى عرض للحاوية', 'Largest width of a container'] }),
  ...length('parts', 280, 1200, { 'dialog-width': ['عرض النافذة', 'Width of a dialog'], 'sheet-width': ['عرض النافذة الصغيرة واللوحة', 'Width of a small dialog and a panel'] }),
  ...length('parts', 200, 640, { 'toast-width': ['عرض الرسالة', 'Width of a message'], 'search-width': ['عرض البحث في الشريط العلوي', 'Width of the search in the header'] }),
  ...length('parts', 10, 40, { 'icon-size': ['حجم الأيقونات', 'Size of icons'], 'icon-header': ['حجم أيقونات الشريط العلوي', 'Size of icons in the header'], 'icon-nav': ['حجم أيقونات القائمة', 'Size of icons in the menu'], 'check-size': ['حجم مربع الاختيار', 'Size of a check box'] }),
  ...length('parts', 16, 40, { 'badge-height': ['ارتفاع الشارة', 'Height of a badge'] }),

  ...length('density', 24, 72, { 'control-height': ['ارتفاع الأزرار والحقول', 'Height of buttons and fields'], 'menu-item': ['ارتفاع عنصر القائمة', 'Height of an entry in a list'] }, { per: 'density' }),
  ...length('density', 10, 24, { 'control-font': ['حجم نص الأزرار والحقول والجداول', 'Text of buttons, fields and tables'] }, { per: 'density' }),
  ...length('density', 0, 48, { 'field-gap': ['المسافة بين حقول النموذج', 'Room between the fields of a form'] }, { per: 'density' }),
  ...length('density', 24, 96, {
    'row-compact': ['صف الجدول المضغوط', 'Row of a compact table'],
    'row-comfortable': ['صف الجدول المريح', 'Row of a comfortable table'],
    'row-touch': ['صف الجدول المريح على شاشة لمس', 'Row of a comfortable table on a touch screen'],
    'row-head-compact': ['رأس الجدول المضغوط', 'Head of a compact table'],
    'row-head-comfortable': ['رأس الجدول المريح', 'Head of a comfortable table'],
    'row-head-touch': ['رأس الجدول على شاشة لمس', 'Head of a table on a touch screen'],
  }),

  ...plain('motion', 'time', {
    'motion-fast': ['مدة التغير السريع: الألوان والأسهم', 'Fast change: colors and arrows'],
    'motion-base': ['مدة ظهور القوائم والنوافذ', 'Menus and dialogs that arrive'],
    'motion-spin': ['دورة علامة الانتظار', 'One turn of the waiting sign'],
    'motion-pulse': ['نبضة الشكل المنتظر', 'One beat of a waiting shape'],
  }, { least: 0, most: 5000 }),
  ...plain('motion', 'curve', { 'motion-ease-out': ['منحنى الحركة', 'Curve of the movement'] }),
];

export const sizeOf = new Map(sizes.map(size => [size.name, size]));
export const variantsOf = (size: Size): readonly Variant[] => (size.per === 'language' ? ['ar', 'en'] : size.per === 'density' ? ['regular', 'compact', 'touch'] : []);

const NUMBER = '-?(?:\\d+\\.?\\d*|\\.\\d+)';
const short = (value: number) => String(Math.round(value * 10_000) / 10_000);
const FAMILY = /^(?:"[\p{L}\d][\p{L}\d .-]*"|-?[\p{L}][\p{L}\d-]*(?: [\p{L}\d-]+)*)$/u;

/** The value in its shortest safe form, or null. Nothing passes that is not a plain value of its kind: no addresses, no other tokens, no end of a rule. */
export function sizeValue(size: Size, text: string): string | null {
  const typed = text.trim();
  if (!typed || typed.length > 400) return null;
  const { least = -Infinity, most = Infinity } = size;
  const inside = (value: number) => value >= least && value <= most;
  switch (size.kind) {
    case 'length': {
      const [, number, unit = 'px'] = new RegExp(`^(${NUMBER})(px|rem|em)?$`, 'i').exec(typed) ?? [];
      if (number === undefined) return null;
      const small = unit.toLowerCase();
      return inside(Number(number) * (small === 'px' ? 1 : 16)) ? `${short(Number(number))}${small}` : null;
    }
    case 'ratio': return new RegExp(`^${NUMBER}$`).test(typed) && inside(Number(typed)) ? short(Number(typed)) : null;
    case 'weight': return /^[1-9]00$/.test(typed) ? typed : null;
    case 'line': return /^(solid|dashed|dotted|double)$/.test(typed) ? typed : null;
    case 'spacing': {
      if (typed === 'normal') return typed;
      const [, number, unit] = new RegExp(`^(${NUMBER})(em|px)?$`, 'i').exec(typed) ?? [];
      if (number === undefined || (!unit && Number(number) !== 0)) return null;
      return Math.abs(Number(number)) <= (unit?.toLowerCase() === 'px' ? 4 : 0.25) ? `${short(Number(number))}${unit?.toLowerCase() ?? 'em'}` : null;
    }
    case 'time': {
      const [, number, unit = 'ms'] = new RegExp(`^(${NUMBER})(ms|s)?$`, 'i').exec(typed) ?? [];
      const value = Number(number) * (unit.toLowerCase() === 's' ? 1000 : 1);
      return number !== undefined && inside(value) ? `${short(value)}ms` : null;
    }
    case 'curve': {
      if (/^(linear|ease|ease-in|ease-out|ease-in-out)$/.test(typed)) return typed;
      const [, inner] = /^cubic-bezier\(([^()]*)\)$/i.exec(typed) ?? [];
      const four = inner?.split(',').map(part => (new RegExp(`^${NUMBER}$`).test(part.trim()) ? Number(part) : NaN)) ?? [];
      return four.length === 4 && four.every(value => Math.abs(value) <= 3) && [four[0]!, four[2]!].every(x => x >= 0 && x <= 1) ? `cubic-bezier(${four.map(short).join(',')})` : null;
    }
    case 'font': {
      const all = typed.split(',').map(family => family.trim().replace(/^'(.*)'$/, '"$1"'));
      return all.length <= 12 && all.every(family => FAMILY.test(family) && !/^(inherit|initial|unset|revert|revert-layer|default)$/i.test(family)) ? all.join(',') : null;
    }
    case 'shadow': {
      if (typed === 'none') return typed;
      const color = '#[0-9a-f]{3,8}|rgba?\\([\\d.,%/ ]+\\)|hsla?\\([\\d.,%/ deg]+\\)|transparent';
      const far = `(?:0|${NUMBER}(?:px|rem|em)) `;
      const one = new RegExp(`^(?:inset )?(?:${far}){2,4}(?:${color})$`, 'i');
      const layers = typed.replaceAll(/\s+/g, ' ').split(/,(?![^(]*\))/).map(layer => layer.trim());
      return layers.length <= 4 && layers.every(layer => one.test(layer)) ? layers.join(', ') : null;
    }
  }
}
