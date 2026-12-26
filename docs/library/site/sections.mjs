/* The parts of a page in their order. The page draws them, and pages.json tells which ones a page has, both from this list. */
export const sectionNames = {
  live: ['مثال حي', 'Live example'],
  usage: ['متى تستخدمه', 'When to use it'],
  anatomy: ['أجزاؤه', 'Anatomy'],
  looks: ['الأشكال والحالات', 'Variants and states'],
  try: ['جرّبه بنفسك', 'Try it'],
  code: ['شيفرة React', 'React code'],
  html: ['شيفرة HTML', 'HTML code'],
  css: ['شيفرة CSS', 'CSS code'],
  serenity: ['شيفرة TypeScript لصفحات الإدارة', 'TypeScript code for admin pages'],
  csharp: ['شيفرة C#', 'C# code'],
  inUse: ['في التطبيق نفسه', 'In the application itself'],
  properties: ['الخصائص والأحداث', 'Properties and events'],
  methods: ['الدوال', 'Methods'],
  keys: ['لوحة المفاتيح', 'Keyboard'],
  reader: ['سهولة الوصول', 'Accessibility'],
  arabic: ['في العربية', 'In Arabic'],
  responsive: ['على الشاشات المختلفة', 'On different screens'],
  performance: ['الأداء', 'Performance'],
  rightWrong: ['الصحيح والخطأ', 'Right and wrong'],
  permissions: ['الصلاحيات', 'Permissions'],
  tokens: ['رموز التصميم المستخدمة', 'Design tokens it uses'],
  uses: ['المكونات المستخدمة هنا', 'Components used here'],
  near: ['مكونات قريبة', 'Related components'],
  themes: ['في كل مظهر', 'In every theme'],
  tests: ['الاختبارات', 'Tests'],
  limits: ['الحدود المعروفة', 'Known limits'],
  changes: ['التغييرات', 'Changes'],
  omitted: ['ما لا ينطبق هنا', 'What does not apply here'],
};

/** Which parts a page has. `data` is what the build writes into the page. */
export const sectionsOf = data => {
  const { usage, codes } = data;
  const has = {
    live: true, usage: true, anatomy: usage.anatomy.length > 0, looks: data.looks.length + data.scenes.length > 0, try: true,
    code: Boolean(codes.react), html: Boolean(codes.html), css: Boolean(codes.css), serenity: Boolean(codes.serenity), csharp: Boolean(codes.csharp), inUse: data.inUse.length > 0,
    properties: Boolean(data.play.tag) || data.properties.length > 0, methods: usage.methods.length > 0,
    keys: true, reader: true, arabic: true, responsive: Boolean(usage.responsive), performance: Boolean(usage.performance), rightWrong: usage.right.length + usage.wrong.length > 0,
    permissions: Boolean(data.permissions), tokens: true, uses: data.uses.length > 0, near: usage.near.length > 0,
    /* Seven whole pages beside each other are too heavy. The theme is chosen in the playground there. */
    themes: !data.frame && !data.framework,
    tests: data.tests.length > 0, limits: usage.limits.length > 0, changes: usage.changes.length > 0, omitted: usage.omitted.length > 0,
  };
  return Object.keys(sectionNames).filter(name => has[name]);
};
