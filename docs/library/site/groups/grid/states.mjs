/* What stands on the pages beside the examples, see ../../states.mjs. */
export const states = {
  ViewSwitch: [['value=*', '.lz-seg']],
  Pager: [
    ['first', '.lz-pager [aria-disabled=true]', { name: ['الصفحة الأولى', 'The first page'], draw: 'PagerFirst' }],
    ['last', '.lz-pager [aria-disabled=true]', { name: ['الصفحة الأخيرة', 'The last page'], draw: 'PagerLast' }],
  ],
  ColumnChooser: [['pinned', '.lz-pop li button[aria-pressed=true]', { name: ['عمود مثبّت في أول القائمة', 'A column pinned at the start'], act: [['press', 'button']] }]],
  ExportDialog: [
    ['preparing', 'dialog[open] .lz-export-state:not(:empty)', { name: ['أثناء تجهيز الملف', 'While the file is made'], draw: 'ExportSlow', act: [['press', 'dialog .lz-btn-main']] }],
    ['failed', 'dialog[open] .lz-callout', { draw: 'ExportFails', act: [['press', 'dialog .lz-btn-main']] }],
  ],
  ChosenBar: [['running', '.lz-chosen [role=progressbar], .lz-chosen progress', { name: ['أثناء التنفيذ', 'While it runs'], draw: 'ChosenBarRunning' }], ['scope=*', '.lz-chosen', { name: ['ما يشمله الاختيار', 'What the choice covers'], draw: 'ChosenBarScopes' }]],
};
