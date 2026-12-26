export const states = {
  DocumentViewer: [
    ['sheets', '.lz-doc-sheet', { name: ['ملف Excel', 'An Excel file'], draw: 'DocumentSheets' }],
    ['slides', '.lz-doc-page + .lz-doc-page', { name: ['ملف PowerPoint', 'A PowerPoint file'], draw: 'DocumentSlides' }],
    ['picture', '.lz-doc-image', { name: ['صورة', 'A picture'], draw: 'DocumentPicture' }],
    ['text', 'pre.lz-doc-page', { name: ['نص', 'Text'], draw: 'DocumentText' }],
    ['loading', '.lz-doc[aria-busy=true] .lz-skeleton', { draw: 'DocumentLoading' }],
    ['broken', '.lz-doc .lz-callout-danger', { name: ['ملف تالف أو محمي', 'Damaged or protected'], draw: 'DocumentBroken' }],
    ['error', '.lz-doc .lz-callout-danger .lz-btn', { name: ['تعذّر جلب الملف', 'The file could not be fetched'], draw: 'DocumentGone' }],
    ['too-large', '.lz-doc .lz-empty', { name: ['أكبر من أن يُعرض', 'Too large to show'], draw: 'DocumentLarge' }],
    ['unsupported', '.lz-doc .lz-empty', { name: ['نوع لا يُعرض', 'A type without a view'], draw: 'DocumentUnknown' }],
    ['empty', '.lz-doc .lz-empty', { name: ['ملف فارغ', 'An empty file'], draw: 'DocumentEmpty' }],
  ],
};
