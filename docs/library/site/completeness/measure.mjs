/* How complete the library is, in eighteen measures that stand apart. None is an average of others, and there is no overall number.
   Input: the 172 entries (study/v2/comparison.json), what the site really contains (pages.json) and what the tests look at on every page. */

/** The parts that a page of a component has, or leaves out with a reason. The code for other places than React is measured apart, and parts that only some pages can have are not asked for. */
export const asked = ['live', 'usage', 'anatomy', 'looks', 'try', 'code', 'properties', 'keys', 'reader', 'arabic', 'responsive', 'performance', 'rightWrong', 'tokens', 'near', 'themes', 'tests', 'limits', 'changes'];

/* A specification and a property can have different words for the same state. */
const sameState = { invalid: ['error'], 'read-only': ['readOnly'], loading: ['busy'], busy: ['loading'], focused: ['focus'], active: ['selected'], 'no-access': ['denied'], changed: ['dirty'], 'phone-one-at-a-time': ['phone'], some: ['selected'], all: ['allSelected'], 'pinned-start': ['pinned'], 'loading-rows': ['loadingMore'], expanded: ['open'] };

const WIDTHS = 7, THEMES = 6;

/** `apart` holds the entries without a counterpart in the administration framework, by id, each with its reason (no-counterpart.mjs). */
export function measure({ entries, pages, checks, apart = {} }) {
  const of = new Map(entries.map(({ id }) => [id, pages.filter(page => page.covers.includes(id))]));
  const any = (id, test) => of.get(id).some(test);
  const left = (id, part) => of.get(id).length > 0 && of.get(id).every(page => page.omitted.includes(part));
  const lacks = new Map(entries.map(({ id }) => [id, []]));
  const measures = [];
  const add = (id, ar, en, howAr, howEn, done, all) => measures.push({ id, ar, en, how: { ar: howAr, en: howEn }, done, of: all, target: all });
  /* One yes or no for each entry. `asks` says which entries are asked for at all. */
  const each = (id, ar, en, howAr, howEn, test, asks = () => true) => {
    const wanted = entries.filter(asks);
    const open = wanted.filter(one => !test(one));
    for (const one of open) lacks.get(one.id).push(id);
    add(id, ar, en, howAr, howEn, wanted.length - open.length, wanted.length);
  };
  /* Several things for each entry: states, widths, themes, parts of the page. */
  const many = (id, ar, en, howAr, howEn, wanted, has) => {
    let done = 0, all = 0;
    for (const one of entries) {
      const list = wanted(one), found = list.filter(what => has(one, what)).length;
      if (found < list.length) lacks.get(one.id).push(id);
      done += found;
      all += list.length;
    }
    add(id, ar, en, howAr, howEn, done, all);
  };
  const checked = (language, one) => checks.languages.includes(language) && of.get(one.id).length > 0;
  const properties = pages.flatMap(page => page.properties), events = pages.flatMap(page => page.events);
  const both = one => one.documented.ar && one.documented.en;
  /* Any of the icons can stand in a button. They are shown once, on their own page. */
  const values = pages.flatMap(page => page.properties.filter(one => one.values?.length && !['IconName', 'AnyIcon'].includes(one.type)).flatMap(one => one.values.map(value => ({
    page: page.name, property: one.name, value, isShown: page.variants.some(shown => shown === `${one.name}="${value}"` || shown === `${one.name}={${value}}`),
  }))));

  each('built', 'التنفيذ', 'Implementation', 'العناصر المبنية كما تطلب مواصفتها، أو المختلفة عن قصد بسبب مكتوب، من كل العناصر.', 'Entries built as their specification says, or different on purpose with a written reason, of all entries.', one => one.build === 'whole' || one.build === 'other');
  each('example', 'الأمثلة الحية', 'Interactive examples', 'العناصر التي لها مثال يعمل للعنصر نفسه، لا جملة ولا صورة.', 'Entries with a working example of that very entry, not a sentence or a picture.', one => of.get(one.id).length > 0);
  each('playground', 'مساحة التجربة', 'Playground', 'العناصر التي يمكن تغيير خصائصها أو حالاتها في الصفحة.', 'Entries whose properties or states can be changed on the page.', one => any(one.id, page => page.controls.length > 0 || page.states.length > 0), one => !left(one.id, 'try'));
  add('properties', 'شرح الخصائص', 'Properties documented', 'الخصائص العامة المشروحة باللغتين، من كل الخصائص المقروءة من الأنواع.', 'Public properties explained in both languages, of all that the types have.', properties.filter(both).length, properties.length);
  add('events', 'شرح الأحداث', 'Events documented', 'الأحداث المشروحة باللغتين، من كل الأحداث المقروءة من الأنواع.', 'Events explained in both languages, of all that the types have.', events.filter(both).length, events.length);
  add('variants', 'الأشكال', 'Variants', 'قيم الخصائص ذات الاختيارات المعروضة في الصفحة، من كل القيم الممكنة.', 'Values of properties with choices that the page shows, of all possible ones.', values.filter(one => one.isShown).length, values.length);
  many('states', 'الحالات', 'States', 'الحالات التي تسميها المواصفة ويمكن رؤيتها في الصفحة.', 'States that the specification names and the page shows.', one => one.required.shows, (one, word) => any(one.id, page => [word, ...(sameState[word] ?? [])].some(shown => page.shows.includes(shown))));
  each('react', 'أمثلة React', 'React examples', 'العناصر التي لها مثال React يُترجم بلا أخطاء.', 'Entries with a React example that compiles.', one => any(one.id, page => page.codes.includes('react')), one => !left(one.id, 'code'));
  each('framework', 'التكامل مع إطار الإدارة', 'Framework integration', 'العناصر التي لها مثال مع إطار الإدارة أو C#.', 'Entries with an example for the administration framework or C#.', one => any(one.id, page => page.codes.includes('serenity') || page.codes.includes('csharp')), one => !(one.id in apart));
  each('accessibility', 'سهولة الوصول، آليًا', 'Accessibility, automatic', 'العناصر التي تُفحص صفحتها آليًا وفق WCAG 2.2 AA مع كل تغيير. فحص الأشخاص بقارئ الشاشة غير محسوب هنا.', 'Entries whose page is checked by a program against WCAG 2.2 AA with every change. Checks by people with a screen reader are not counted here.', one => checks.accessibility && of.get(one.id).length > 0);
  each('arabic', 'العربية من اليمين', 'Arabic, right to left', 'العناصر التي تُفتح صفحتها وتُفحص بالعربية مع كل تغيير.', 'Entries whose page is opened and checked in Arabic with every change.', one => checked('ar', one));
  each('english', 'الإنجليزية من اليسار', 'English, left to right', 'العناصر التي تُفتح صفحتها وتُفحص بالإنجليزية مع كل تغيير.', 'Entries whose page is opened and checked in English with every change.', one => checked('en', one));
  many('responsive', 'عرض الشاشة', 'Screen widths', 'كل عنصر في سبعة مقاسات من 320 إلى 1920، بلا تمرير جانبي للصفحة.', 'Each entry at seven widths from 320 to 1920, without the page moving sideways.', () => Array.from({ length: WIDTHS }, (_, at) => at), (one, at) => at < checks.widths.length && of.get(one.id).length > 0);
  many('themes', 'المظاهر', 'Themes', 'كل عنصر مرسوم ومفحوص في المظاهر الستة مع كل تغيير: على صفحته، أو في اختبار يفتح مثاله إن كان يملأ الشاشة.', 'Each entry drawn and checked in the six themes with every change: on its own page, or in a test that opens its example if it fills the window.', () => Array.from({ length: THEMES }, (_, at) => at), (one, at) => at < checks.themes.length && any(one.id, page => page.themed || page.sections.en.includes('themes')));
  each('tests', 'اختبارات السلوك', 'Behaviour tests', 'العناصر المستخدمة في الأمثلة التي تشغّلها اختبارات مجموعتها في متصفح، أو التي يفتح اختبار منها مثال صفحتها نفسه.', 'Entries used in the examples on which the browser tests of their group run, or whose own page one of these tests opens.', one => any(one.id, page => page.tested));
  each('pictures', 'مقارنة الصور', 'Picture comparison', 'العناصر المصورة والمقارنة بالنسخة السابقة مع كل تغيير.', 'Entries that are photographed and compared with the version before, with every change.', one => any(one.id, page => page.pictures));
  many('sections', 'أقسام الصفحة', 'Parts of the page', `أقسام صفحة العنصر الموجودة باللغتين من ${asked.length}، ولا يُطلب ما استُبعد بسبب مكتوب.`, `Parts of the page of an entry that are there in both languages, of ${asked.length}. What is left out with a written reason is not asked for.`,
    one => asked.filter(part => !left(one.id, part)), (one, part) => any(one.id, page => page.sections.ar.includes(part) && page.sections.en.includes(part)));
  const compared = entries.filter(one => one.references.length);
  add('references', 'ما في الأنظمة المرجعية', 'What reference systems have', 'العناصر الموجودة في نظام مرجعي والمبنية هنا بلا نقص وبلا خاصية منتظرة من تلك الأنظمة، من كل ما له نظير.', 'Entries that a reference system has and that are built here without a gap and without a property that we still want from them, of all with a counterpart.', compared.filter(one => one.build === 'whole' && !one.gaps.length && !one.wanted.length).length, compared.length);

  const classOf = one => (one.build === 'none' ? 'missing' : one.build === 'other' ? 'other' : one.gaps.length && one.gaps.every(gap => gap.severity === 'owner') ? 'owner' : one.build === 'part' ? 'part' : of.get(one.id).length ? 'full' : 'undocumented');
  const unseen = [...Map.groupBy(values.filter(one => !one.isShown), one => `${one.page} ${one.property}`).values()].map(list => ({ page: list[0].page, property: list[0].property, values: list.map(one => one.value) }));
  const notApplicable = entries.filter(one => one.id in apart).map(one => ({ id: one.id, ar: one.ar, en: one.en, page: of.get(one.id)[0]?.name ?? null, why: apart[one.id] }));
  return { measures, unseen, notApplicable, entries: entries.map(one => ({ id: one.id, ar: one.ar, en: one.en, category: one.category, priority: one.priority, class: classOf(one), pages: of.get(one.id).map(page => page.name), lacks: lacks.get(one.id), gaps: one.gaps, wanted: one.wanted })) };
}
