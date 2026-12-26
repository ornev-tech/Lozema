const reading = ['focus', '.lz-chart-plot > input'];
export const states = {
  ComboChart: [
    ['reading', '.lz-chart-tip', { name: ['قراءة شهر', 'Reading one month'], act: [reading] }],
    ['stacked', '.lz-chart', { name: ['أعمدة فوق بعضها', 'Columns on each other'], draw: 'ComboStacked' }],
    ['one-axis', '.lz-combo-axes > :only-child', { name: ['محور واحد', 'One axis'], draw: 'ComboOneAxis' }],
    ['below-zero', '.lz-chart', { name: ['قيم تحت الصفر', 'Values below zero'], draw: 'ComboBelowZero' }],
    ['cut', '.lz-chart', { name: ['خطوط على محور لا يبدأ من الصفر', 'Lines on an axis that does not start at zero'], draw: 'ComboCut' }],
    ['time-ltr', '.lz-chart', { name: ['زمن من اليسار إلى اليمين', 'Time from left to right'], draw: 'ComboLtr' }],
    ['empty', '.lz-chart-none', { draw: 'ComboEmpty' }],
  ],
};
