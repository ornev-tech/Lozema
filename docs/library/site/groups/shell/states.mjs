/* The values of a property that the still example does not show, see ../../states.mjs. */
export const states = {
  AppShell: [
    ['side=open', 'body[data-lz-side=open] .lz-side', { name: ['القائمة الجانبية مفتوحة', 'The side menu is open'], isWide: true }],
    ['side=closed', 'body[data-lz-side=closed] .lz-main', { name: ['القائمة الجانبية مطوية', 'The side menu is closed'], isWide: true, act: [['press', '.lz-side-end [data-lz-toggle-side]']] }],
  ],
};
