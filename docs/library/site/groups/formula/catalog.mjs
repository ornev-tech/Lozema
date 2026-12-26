/* Formulas that people write themselves. */
export const groups = [{
  id: 'formula', order: 186, icon: 'text', area: 'forms', from: '@lozema/react/formula', ar: 'المعادلات', en: 'Formulas', tests: ['formula'], parts: [
    { name: 'FormulaEditor', later: true, ar: 'محرر المعادلات', en: 'Formula editor', use: { ar: 'يكتب الناس معادلة من الحقول والدوال، ويرون الخطأ والنتيجة أثناء الكتابة. يحسبها الخادم بلغة آمنة.', en: 'People write a formula from fields and functions, and see mistakes and the result as they type. The server works it out in a safe language.' }, adds: ['LZ-ADD-25'], words: 'formula expression calculation computed field excel function معادلة حساب دالة صيغة حقل محسوب', uses: ['Field', 'MenuButton'] },
  ],
}];
