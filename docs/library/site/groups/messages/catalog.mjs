/* Everything a page has to say, in one place. */
export const groups = [{
  id: 'messages', order: 107, icon: 'alert', area: 'forms', from: '@lozema/react/messages', ar: 'رسائل الصفحة', en: 'Messages of a page', tests: ['messages'], parts: [
    { name: 'MessageCenter', later: true, ar: 'مركز الرسائل', en: 'Message center', use: { ar: 'زر واحد لكل أخطاء الصفحة وتحذيراتها ورسائلها، يعرض عددها وأخطرها، وقائمة تقود كل رسالة فيها إلى حقلها أو سجلها.', en: 'One button for all errors, warnings and other messages of a page. It shows how many there are and the worst kind, and its list leads to each field or record.' }, adds: ['LZ-ADD-30'], words: 'message popover errors warnings validation problems list count navigate field رسائل أخطاء تحذيرات تحقق مشاكل عدد حقل', uses: ['PopoverButton', 'SegmentedControl', 'Field', 'ErrorSummary'] },
  ],
}];
