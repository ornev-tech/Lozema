const open = ['press', '.lz-messages-button'];
export const states = {
  MessageCenter: [
    ['open', '.lz-messages', { act: [open] }],
    ['filtered', '.lz-messages', { name: ['التحذيرات وحدها', 'Only the warnings'], act: [open, ['press', '.lz-messages .lz-seg label:nth-child(3)']] }],
    ['details', '.lz-message details[open]', { name: ['تفاصيل رسالة', 'The details of a message'], act: [open, ['press', '.lz-message summary']] }],
    ['errors', '.lz-messages:not(:has(.lz-seg))', { name: ['نوع واحد، فلا حاجة إلى فلتر', 'One kind, so no filter'], draw: 'MessagesErrors', act: [open] }],
    ['good', '.lz-messages', { name: ['بلا أخطاء', 'Without errors'], draw: 'MessagesGood', act: [open] }],
    ['dialog', 'dialog[open] .lz-messages', { name: ['داخل نافذة', 'Inside a dialog'], draw: 'MessagesDialog', act: [['press', 'button'], ['press', 'dialog[open] .lz-btn-main'], open] }],
  ],
};
