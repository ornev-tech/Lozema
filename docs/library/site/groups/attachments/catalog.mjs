/* The files of one record, wherever they are kept. */
export const groups = [{
  id: 'attachments', order: 177, icon: 'file', area: 'content', from: '@lozema/react/attachments', ar: 'المرفقات', en: 'Attachments', tests: ['attachments'], parts: [
    { name: 'AttachmentManager', ar: 'مدير المرفقات', en: 'Attachment manager', use: { ar: 'ملفات السجل: إضافة وعرض وتنزيل وحذف، بحسب الصلاحيات وفي أي مكان تخزين.', en: 'The files of a record: add, look at, download and delete, by rights and with any storage.' }, adds: ['LZ-ADD-03'], words: 'files upload documents pdf download storage ملفات مستندات رفع تنزيل تخزين', uses: ['ImageViewer', 'ConfirmDialog', 'EmptyState'],
      permissions: ['`rights` تخفي الأزرار فقط، و`can` في كل ملف يستثنيه منها. الخادم يفحص كل طلب: القراءة والإضافة والحذف، ونوع الملف من محتواه.', '`rights` only hides buttons, and `can` of a file makes an exception. The server checks each request: reading, adding and deleting, and the type of a file by its content.'] },
  ],
}];
