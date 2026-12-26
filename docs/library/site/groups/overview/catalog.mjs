/* Seeing much at once and putting it in order. */
const uses = (...names) => ({ uses: names });
export const groups = [{
  id: 'overview', order: 181, icon: 'cards', area: 'content', from: '@lozema/react/comparison', ar: 'مقارنة وترتيب', en: 'Comparing and arranging', tests: ['overview'], parts: [
    { name: 'ComparisonViewer', ar: 'عارض المقارنة', en: 'Comparison viewer', use: { ar: 'سجلان أو أكثر بجانب بعضها، مع علامة على كل فرق.', en: 'Two or more records beside each other, with a mark on every difference.' }, adds: ['LZ-ADD-14'], words: 'compare diff versions side by side مقارنة فروق نسخ جنبا إلى جنب', ...uses('Switch', 'EmptyState', 'Skeleton') },
    { name: 'Heatmap', from: '@lozema/react/heatmap', ar: 'خريطة حرارية', en: 'Heatmap', use: { ar: 'أرقام في صفوف وأعمدة، أغمق حيث الأكثر.', en: 'Numbers in rows and columns, stronger where there are more.' }, adds: ['LZ-ADD-13'], words: 'heat map matrix density busy hours خريطة حرارية كثافة أوقات الذروة', ...uses('EmptyState', 'Skeleton') },
    { name: 'Arrange', from: '@lozema/react/arrange', ar: 'ترتيب بالسحب', en: 'Free arrangement', use: { ar: 'أشياء يرتبها الناس بالفأرة أو اللمس أو لوحة المفاتيح.', en: 'Things that people put in order by mouse, touch or keyboard.' }, adds: ['LZ-ADD-18'], words: 'drag drop sort reorder sortable سحب إفلات ترتيب نقل', ...uses('MenuButton', 'EmptyState') },
  ],
}];
