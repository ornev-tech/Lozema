/* A line between parts, and panels that people size. */
export const groups = [{
  id: 'layout', order: 178, icon: 'columns', area: 'content', from: '@lozema/react/layout', ar: 'تقسيم المساحة', en: 'Dividing space', tests: ['layout-parts'], parts: [
    { name: 'Divider', ar: 'الفاصل', en: 'Divider', use: { ar: 'خط بين جزأين، ومعه كلمة أو أيقونة إن لزم.', en: 'A line between two parts, with a word or an icon where it helps.' }, adds: ['LZ-ADD-04'], words: 'line separator hr rule خط فاصل سطر' },
    { name: 'Splitter', ar: 'لوحات بحجم متغيّر', en: 'Splitter', use: { ar: 'لوحات متجاورة أو متتالية يغيّر المستخدم مساحتها ويغلقها، ويبقى ما اختاره.', en: 'Panels beside or below each other that people size and close. Their choice is kept.' }, adds: ['LZ-ADD-02'], words: 'split resize panels panes collapse drag تقسيم لوحة حجم سحب', uses: ['IconButton'] },
  ],
}];
