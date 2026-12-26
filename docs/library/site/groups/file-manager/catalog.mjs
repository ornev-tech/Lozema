/* Folders and files that a team keeps on the server. */
export const groups = [{
  id: 'file-manager', order: 187, icon: 'file', area: 'content', from: '@lozema/react/file-manager', ar: 'مدير الملفات', en: 'File manager', tests: ['file-manager'], parts: [
    { name: 'FileManager', later: true, ar: 'مدير الملفات', en: 'File manager', use: { ar: 'مجلدات وملفات على الخادم: تصفح ورفع وتسمية ونقل وحذف، بحسب صلاحيات كل شخص.', en: 'Folders and files on the server: look around, upload, rename, move and delete, by the rights of each person.' }, adds: ['LZ-ADD-26'], words: 'files folders explorer browser upload documents tree ملفات مجلدات مستكشف رفع نقل مستندات', uses: ['ConfirmDialog', 'EmptyState', 'SegmentedControl'],
      permissions: ['`can` تخفي الأزرار فقط. يسأل الخادم `IFileRights` في كل طلب، عن العنصر وكل مجلد فوقه، ومن لا يرى شيئًا يُجاب كأنه غير موجود.', '`can` only hides buttons. The server asks `IFileRights` on each request, for the entry and each folder above it, and what somebody may not see answers as if it were not there.'] },
  ],
}];
