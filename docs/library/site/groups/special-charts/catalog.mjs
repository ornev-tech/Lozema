/* Charts for questions that columns and lines do not answer. */
const uses = (...names) => ({ uses: names });
export const groups = [{
  id: 'special-charts', order: 183, icon: 'chart', area: 'charts', from: '@lozema/react/special-charts', ar: 'رسوم متخصصة', en: 'Special charts', tests: ['special-charts'], parts: [
    { name: 'SankeyChart', ar: 'مخطط التدفق', en: 'Sankey chart', use: { ar: 'كميات تنتقل من مكان إلى ما بعده، وعرض الشريط هو الكمية.', en: 'Amounts that go from one place to the next. The width of a band is its amount.' }, adds: ['LZ-ADD-19'], words: 'sankey flow funnel sources تدفق سانكي مصادر مسار' },
    { name: 'TreeMap', ar: 'خريطة الأجزاء', en: 'Tree map', use: { ar: 'أجزاء كثيرة من كل، بمساحاتها، في مجموعات تُفتح.', en: 'Many parts of a whole as areas, in groups that open.' }, adds: ['LZ-ADD-20'], words: 'treemap hierarchy areas share خريطة شجرية مساحات حصص مجموعات', ...uses('Button') },
    { name: 'PolarChart', ar: 'الرسم القطبي', en: 'Polar chart', use: { ar: 'قيم حول دائرة: ساعات اليوم، أشهر السنة، أو مقارنة أشكال.', en: 'Values around a circle: the hours of a day, the months of a year, or shapes to compare.' }, adds: ['LZ-ADD-21'], words: 'radar spider rose circular رادار عنكبوتي دائري وردة' },
    { name: 'RangeSelector', ar: 'محدد الفترة', en: 'Range selector', use: { ar: 'اختيار جزء من زمن طويل فوق رسم صغير له.', en: 'Chooses a part of a long time on a small chart of it.' }, adds: ['LZ-ADD-22'], words: 'brush zoom period timeline navigator فترة نطاق تكبير زمن', ...uses('LineChart', 'Button') },
  ],
}];
