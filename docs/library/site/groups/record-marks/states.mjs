export const states = {
  RecordMark: [
    ['quiet', '.lz-mark .lz-sr', { name: ['أيقونة وحدها، لصف ضيق', 'Only the icon, for a narrow row'], draw: 'MarksQuiet' }],
    ['places', '.lz-mark', { name: ['العلامة نفسها في رأس الصفحة والبطاقة والقائمة', 'The same mark in the head of a page, a card and a list'], draw: 'MarksPlaces' }],
    ['picker', 'dialog[open] .lz-mark', { name: ['في نافذة اختيار السجلات', 'In the record picker'], draw: 'MarksPicker', act: [['press', 'button']] }],
    ['nameless', '.lz-mark', { name: ['بلا اسم، لمن لا يحق له رؤية الشخص', 'Without a name, for those who may not see the person'], draw: 'MarksNameless' }],
  ],
  MarkToggle: [
    ['off', '.lz-mark-toggle[aria-pressed="false"]', { name: ['بلا علامة', 'Not marked'], draw: 'TogglesOff' }],
    ['failed', '.lz-tip', { name: ['لم تُحفظ، فرجع الزر كما كان', 'Not kept, so the button went back'], draw: 'ToggleFailed', act: [['press', '.lz-mark-toggle']] }],
    ['small', '.lz-mark-toggle.lz-btn-sm', { name: ['صغير، في صفوف قائمة', 'Small, in the rows of a list'], draw: 'TogglesInList' }],
    ['disabled', '.lz-mark-toggle:disabled', { draw: 'ToggleOff' }],
  ],
  StatusMark: [
    ['all', '.lz-badge', { name: ['كل حالات الوحدة بترتيبها', 'All states of a module in their order'], draw: 'StatusesAll' }],
    ['unknown', '.lz-badge', { name: ['قيمة ليست في القائمة', 'A value that is not in the list'], draw: 'StatusUnknown' }],
  ],
};
