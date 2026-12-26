/* The areas of the site: what stands together in the menu, each with a page of its own that leads to its groups, guides and tools.
   A new group of components names its area with `area` in its catalog, or stands in the list here. */
const area = (id, icon, ar, en, use, { groups = [], guides = [], pages = [] } = {}) => ({ id, icon, ar, en, use: { ar: use[0], en: use[1] }, groups, guides, pages });

export const areas = [
  area('start', 'book', 'البداية', 'Start', ['التثبيت وأول صفحة، مع React أو C# أو إطار الإدارة، والعربية والإتاحة.', 'Installation and a first page, with React, C# or the admin framework, Arabic and accessibility.'],
    { guides: ['getting-started', 'docker', 'react', 'csharp', 'modules', 'serenity', 'arabic-rtl', 'accessibility'], pages: ['playground'] }),
  area('foundations', 'palette', 'الأساس والمظاهر', 'Foundations and themes', ['الألوان والخطوط والمسافات والحدود والحركة، والمظاهر ومحررها.', 'Colors, type, spacing, borders and motion, the themes and their editor.'],
    { groups: ['base', 'measures'], guides: ['design-system', 'themes'], pages: ['theme-editor'] }),
  area('navigation', 'panel', 'الإطار والتنقل', 'Frame and navigation', ['إطار التطبيق وقوائمه، ورأس الصفحة وتبويباتها.', 'The frame of the application with its menus, the head of a page and its tabs.'], { groups: ['shell', 'pages', 'page-navigation'] }),
  area('actions', 'check', 'الأزرار والقوائم', 'Buttons and menus', ['ما يُضغط لتنفيذ شيء.', 'What is pressed to do something.'], { groups: ['actions'] }),
  area('forms', 'edit', 'النماذج', 'Forms', ['الحقول والاختيارات والتواريخ، وما يجمعها في نموذج يُحفظ.', 'Fields, choices and dates, and what joins them to a form that is saved.'],
    { groups: ['fields', 'choices', 'dates', 'forms', 'more-forms', 'advanced-forms', 'advanced-choices', 'rich-text'] }),
  area('content', 'cards', 'عرض المحتوى', 'Content', ['القوائم والبطاقات والأشخاص والصور والخرائط والمواعيد.', 'Lists, cards, people, images, maps and appointments.'], { groups: ['content', 'change', 'advanced-records', 'image-manager', 'event-calendar', 'extras'] }),
  area('grid', 'columns', 'جداول البيانات', 'Data grid', ['أدوات الجداول: البحث والتصفية والتجميع والاستيراد والجدول المحوري.', 'The tools of a grid: search, filters, groups, import and the pivot table.'], { groups: ['grid-tools', 'grid-import', 'record-picker', 'pivot-table'] }),
  area('charts', 'chart', 'الرسوم والمؤشرات', 'Charts', ['الأرقام المهمة والرسوم، وتحت كل رسم جدوله.', 'Key figures and charts, each chart with its table.'], { groups: ['charts', 'advanced-charts'] }),
  area('messages', 'bell', 'الحالة والرسائل', 'Feedback', ['ما يقول للمستخدم ماذا حدث، أو ماذا ينتظر.', 'What tells people what happened, or what they wait for.'], { groups: ['feedback'] }),
  area('dialogs', 'copy', 'النوافذ واللوحات', 'Overlays', ['ما يفتح فوق الصفحة، ومتى لا يلزم.', 'What opens over the page, and when it is not needed.'], { groups: ['overlays'] }),
  area('patterns', 'file', 'أنماط الصفحات', 'Page patterns and templates', ['صفحات إدارة كاملة تعمل ببيانات خيالية.', 'Whole admin pages that work with made-up data.'], { groups: ['patterns'] }),
  area('project', 'history', 'المشروع', 'The project', ['حالة كل مكوّن واكتمال المكتبة والإصدارات، وكيف تشارك فيها.', 'The state of every component, how complete the library is, its releases, and how to take part.'],
    { guides: ['architecture', 'developer', 'contributing-components', 'testing', 'versioning-migration', 'licenses'], pages: ['status', 'coverage', 'changelog'] }),
];
export const areaOf = group => {
  const found = areas.find(({ id, groups }) => id === group.area || groups.includes(group.id));
  if (!found) throw new Error(`The group ${group.id} stands in no area of docs/library/site/areas.mjs. Give it \`area\` in its catalog: ${areas.map(({ id }) => id).join(', ')}`);
  return found;
};
/** The groups of an area, in the order of its list. A group that names its area itself comes last. */
export const groupsIn = (id, groups) => {
  const list = areas.find(one => one.id === id).groups;
  const place = group => (list.includes(group.id) ? list.indexOf(group.id) : list.length);
  return groups.filter(group => areaOf(group).id === id).toSorted((a, b) => place(a) - place(b));
};
/** The file of the page of an area. */
export const areaFile = id => `area-${id}`;
