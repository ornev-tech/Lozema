const start = ['press', '.lib-row > .lz-btn'];
const next = ['press', '.lz-tour-foot > :last-child'];
export const states = {
  ProductTour: [
    ['welcome', '.lz-tour-dark', { name: ['بلا هدف، في الوسط', 'Without a target, in the middle'], act: [start] }],
    ['step', '.lz-tour-light', { name: ['خطوة على حقل', 'A step at a field'], act: [start, next] }],
    ['last', '.lz-tour-light', { name: ['الخطوة الأخيرة', 'The last step'], act: [start, next, next] }],
  ],
};
