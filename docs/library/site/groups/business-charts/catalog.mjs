/* Charts that reports of a business ask for. */
export const groups = [{
  id: 'business-charts', order: 190, icon: 'chart', area: 'charts', from: '@lozema/react/business-charts', ar: 'رسوم التقارير', en: 'Charts for reports', tests: ['business-charts'], parts: [
    { name: 'ComboChart', later: true, ar: 'رسم مركب', en: 'Combination chart', use: { ar: 'أعمدة وخطوط على الفئات نفسها، ومحور ثانٍ لما يُقاس بوحدة أخرى، وهدف لكل فئة.', en: 'Columns and lines over the same categories, with a second axis for another unit and a goal for each category.' }, adds: ['LZ-ADD-32'], words: 'combo dual axis second axis bar line mixed goal plan actual target محورين محور ثان مختلط خطة فعلي هدف', uses: ['ColumnChart', 'LineChart', 'ChartLegend'] },
  ],
}];
