const PERIOD = '.lz-field > select';
export const states = {
  DynamicDateRange: [
    ['fixed', `${PERIOD}:not(:has(~ .lz-pair))`, { name: ['بلا رقم ولا تاريخ', 'Without a number or a date'], draw: 'DynamicQuarter' }],
    ['two-dates', '.lz-pair .lz-combo-end', { name: ['بين تاريخين', 'Between two dates'], draw: 'DynamicBetween' }],
    ['own', PERIOD, { name: ['فترات لها اسم من عندك', 'Periods with a name of your own'], draw: 'DynamicOwn' }],
    ['error', '.lz-field-error', { name: ['رقم ناقص', 'A missing number'], act: [['type', '.lz-pair input', ''], ['leave', '.lz-pair input']] }],
    ['disabled', `${PERIOD}:disabled`, { draw: 'DynamicOff' }],
    ['read-only', 'input:read-only', { draw: 'DynamicRead' }],
  ],
};
