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
  WaterfallChart: [
    ['below-zero', '.lz-chart', { name: ['رصيد تحت الصفر', 'A balance below zero'], draw: 'WaterfallBelowZero' }],
    ['better=up', '.lz-waterfall-good', { name: ['الزيادة هي الأفضل', 'A rise is better'] }],
    ['better=down', '.lz-waterfall-good', { name: ['التكلفة: النقص هو الأفضل', 'Costs: a fall is better'], draw: 'WaterfallCosts' }],
    ['opens', '.lz-waterfall button', { name: ['بنود تُفتح', 'Steps that open'], draw: 'WaterfallOpens' }],
    ['empty', '.lz-chart-none', { draw: 'WaterfallEmpty' }],
  ],
  BulletChart: [
    ['scale=shared', '.lz-chart', { name: ['مقياس واحد لكل الصفوف', 'One scale for all rows'] }],
    ['scale=row', '.lz-chart', { name: ['وحدة لكل صف', 'A unit for each row'], draw: 'BulletUnits' }],
    ['below-zero', '.lz-chart', { name: ['خسارة، وصف بلا هدف', 'A loss, and a row without a target'], draw: 'BulletBelowZero' }],
    ['opens', '.lz-bullets button', { name: ['صفوف تُفتح', 'Rows that open'], draw: 'BulletOpens' }],
    ['empty', '.lz-chart-none', { draw: 'BulletEmpty' }],
  ],
  ScatterChart: [
    ['reading', '.lz-chart-tip', { name: ['قراءة نقطة', 'Reading one point'], act: [reading] }],
    ['bubbles', '.lz-chart', { name: ['فقاعات بقيمة ثالثة', 'Bubbles with a third value'], draw: 'ScatterBubbles' }],
    ['together', '.lz-chart-tip', { name: ['نقاط في مكان واحد', 'Points in one place'], draw: 'ScatterTogether', act: [reading, ['key', '.lz-chart-plot > input', 'ArrowUp'], ['key', '.lz-chart-plot > input', 'ArrowUp']] }],
    ['many', '.lz-chart', { name: ['ألف نقطة', 'A thousand points'], draw: 'ScatterMany' }],
    ['opens', '.lz-chart-opens', { name: ['نقاط تُفتح', 'Points that open'], draw: 'ScatterOpens' }],
    ['empty', '.lz-chart-none', { draw: 'ScatterEmpty' }],
  ],
};
