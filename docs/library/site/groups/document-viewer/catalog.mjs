/* Files that people look at without leaving the page. */
export const groups = [{
  id: 'document-viewer', order: 188, icon: 'eye', area: 'content', from: '@lozema/react/document-viewer', ar: 'عارض المستندات', en: 'Document viewer', tests: ['document-viewer'], parts: [
    { name: 'DocumentViewer', later: true, ar: 'عارض المستندات', en: 'Document viewer', use: { ar: 'يعرض الملف داخل الصفحة: PDF وصور ونصوص، ومحتوى ملفات Word وExcel وPowerPoint.', en: 'Shows a file inside the page: PDF, pictures, text, and the content of Word, Excel and PowerPoint files.' }, adds: ['LZ-ADD-27'], words: 'preview pdf word excel powerpoint docx xlsx pptx csv office reader معاينة عرض ملف مستند وورد اكسل باوربوينت', uses: ['EmptyState', 'Select', 'Skeleton'],
      permissions: ['العارض يطلب الملف باسم من يقرأ الصفحة. الخادم يقرر من يراه، والعارض يعرض رفضه بكلام واضح.', 'The viewer asks for the file as the person on the page. The server decides who sees it, and the viewer tells its refusal in plain words.'] },
  ],
}];
