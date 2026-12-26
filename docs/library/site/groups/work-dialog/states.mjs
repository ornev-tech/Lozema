const open = ['press', 'button'];
export const states = {
  WorkDialog: [
    ['open', 'dialog[open]', { act: [open] }],
    ['moved', '.lz-work-placed', { name: ['حُرّكت', 'Moved'], act: [open, ['key', '.lz-work-title', 'ArrowDown'], ['key', '.lz-work-title', 'ArrowDown'], ['key', '.lz-work-title', 'ArrowRight']] }],
    ['resized', '.lz-work-placed', { name: ['حجم آخر', 'Another size'], act: [open, ['key', '.lz-work-size', 'ArrowDown'], ['key', '.lz-work-size', 'ArrowDown']] }],
    ['full', '.lz-work-full', { name: ['تملأ الشاشة', 'On the whole screen'], act: [open, ['press', '.lz-dialog-head .lz-btn']] }],
    ['unsaved', '[role=alertdialog]', { act: [open, ['type', 'dialog textarea', 'Office 14'], ['press', '.lz-dialog-head .lz-btn:last-child']] }],
    ['size=sm', 'dialog[open].lz-dialog-sm', { name: ['صغيرة عند الفتح', 'Small at first'], draw: 'WorkDialogSizes', act: [['press', '.lz-group > :nth-child(1)']] }],
    ['size=md', 'dialog[open].lz-dialog-md', { name: ['متوسطة عند الفتح', 'Medium at first'], draw: 'WorkDialogSizes', act: [['press', '.lz-group > :nth-child(2)']] }],
    ['size=lg', 'dialog[open].lz-dialog-lg', { name: ['كبيرة عند الفتح', 'Large at first'], draw: 'WorkDialogSizes', act: [['press', '.lz-group > :nth-child(3)']] }],
  ],
};
