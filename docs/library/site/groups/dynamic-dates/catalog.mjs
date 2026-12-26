/* Periods that move with the calendar. */
export const groups = [{
  id: 'dynamic-dates', order: 104, icon: 'calendar', area: 'forms', from: '@lozema/react/dynamic-dates', ar: 'الفترات المتحركة', en: 'Moving periods', tests: ['dynamic-dates'], parts: [
    { name: 'DynamicDateRange', later: true, ar: 'فترة متحركة', en: 'Dynamic date range', use: { ar: 'آخر 30 يومًا أو هذا الربع: تُحفظ كقاعدة، فتعطي تواريخ جديدة كل يوم.', en: 'The last 30 days or this quarter, kept as a rule that gives new dates each day.' }, adds: ['LZ-ADD-28'], words: 'relative rolling period last next days weeks months quarter year to date filter saved view آخر أيام أسابيع شهور ربع سنة فترة نسبية تصفية', uses: ['Select', 'NumberInput', 'DatePicker', 'Field'] },
  ],
}];
