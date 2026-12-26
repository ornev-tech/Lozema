const press = selector => ['press', selector];
const send = [['see', '.lz-fm-name'], ['file', 'input[type=file]', 'desk.png']];
export const states = {
  FileManager: [
    ['view=list', '.lz-fm table', { name: ['جدول', 'Table'] }],
    ['view=cards', '.lz-fm-cards', { name: ['بطاقات', 'Cards'], draw: 'FolderCards' }],
    ['selected', '.lz-fm-picked', { name: ['عناصر مختارة', 'Some are chosen'], act: [press('.lz-fm tbody .lz-check-box')] }],
    ['empty', '.lz-fm .lz-empty', { name: ['مجلد فارغ', 'An empty folder'], draw: 'FolderEmpty' }],
    ['loading', '.lz-fm[aria-busy=true] .lz-skeleton', { draw: 'FolderLoading' }],
    ['uploading', '.lz-fm progress', { draw: 'FolderSlow', act: send }],
    ['failed', '.lz-fm .lz-field-error', { name: ['تعذّر الرفع، ويمكن تكراره', 'The upload failed and can be repeated'], draw: 'FolderFail', act: send }],
    ['error', '.lz-fm .lz-callout-danger', { name: ['تعذّر عرض المجلد', 'The folder could not be shown'], draw: 'FolderBroken' }],
    ['denied', '.lz-fm .lz-callout-danger', { name: ['رفض الخادم التغيير', 'The server refused a change'], draw: 'FolderDenied', act: [press('.lz-fm tbody .lz-check-box'), press('.lz-fm-picked .lz-btn-danger'), press('dialog[open] .lz-btn-danger')] }],
    ['read-only', '.lz-fm:not(:has(input[type=file])) .lz-fm-name', { draw: 'FolderReadOnly' }],
  ],
};
