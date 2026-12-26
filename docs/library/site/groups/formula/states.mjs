export const states = {
  FormulaEditor: [
    ['gives=number', '.lz-formula-foot > p', { name: ['النتيجة رقم', 'The result is a number'] }],
    ['gives=text', '.lz-formula-foot > p', { name: ['النتيجة نص', 'The result is a text'], draw: 'FormulaText' }],
    ['gives=yesno', '.lz-formula-foot > p', { name: ['النتيجة نعم أو لا', 'The result is yes or no'], draw: 'FormulaYesNo' }],
    ['gives=date', '.lz-formula-foot > p', { name: ['النتيجة تاريخ', 'The result is a date'], draw: 'FormulaDate' }],
    ['suggestions', '[role=listbox]', { name: ['اقتراحات أثناء الكتابة', 'Suggestions while typing'], act: [['focus', 'textarea'], ['type', 'textarea', '[']] }],
    ['error', '.lz-field-error', { name: ['خطأ بموضعه', 'A mistake with its place'], draw: 'FormulaWrong' }],
    ['no-result', '.lz-formula-foot > p', { name: ['قسمة على صفر', 'A division by zero'], draw: 'FormulaZero' }],
    ['disabled', '.lz-formula-text:disabled', { draw: 'FormulaOff' }],
    ['read-only', '.lz-formula-text:read-only', { draw: 'FormulaRead' }],
  ],
};
