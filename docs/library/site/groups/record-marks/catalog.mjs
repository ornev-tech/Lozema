/* What stands beside the name of a record. */
export const groups = [{
  id: 'record-marks', order: 176, icon: 'star', area: 'content', from: '@lozema/react/record-marks', ar: 'علامات السجلات', en: 'Marks on records', tests: ['record-marks'], parts: [
    { name: 'RecordMark', later: true, ar: 'علامة سجل', en: 'Record mark', use: { ar: 'مسودة، أو مقفل ومن يعمل عليه، أو فيه تغييرات لم تُحفظ، أو معلَّم، أو مفضل: أيقونة وكلمات، بالشكل نفسه في كل مكان.', en: 'Draft, locked and by whom, unsaved changes, flagged or favorite: an icon and words, the same in every place.' }, adds: ['LZ-ADD-33'], words: 'object marker draft locked lock unsaved flagged favorite star مسودة مقفل قفل مفضل نجمة علامة', uses: ['Badge', 'StatusMark', 'MarkToggle'] },
    { name: 'MarkToggle', later: true, ar: 'زر العلامة', en: 'Mark toggle', use: { ar: 'يضع علامة المتابعة أو النجمة على سجل، ويرجع كما كان إن لم تُحفظ.', en: 'Puts a flag or a star on a record, and goes back when it could not be kept.' }, adds: ['LZ-ADD-33'], words: 'flag favorite star bookmark follow up toggle متابعة مفضلة نجمة علم', uses: ['ToggleButton', 'RecordMark'] },
    { name: 'StatusMark', later: true, ar: 'حالة السجل', en: 'Status mark', use: { ar: 'حالات سجلات الوحدة معرّفة مرة واحدة: الاسم واللون والأيقونة والترتيب، للقوائم والفلاتر والنماذج.', en: 'The states of the records of a module, defined once: name, tone, icon and order, for lists, filters and forms.' }, adds: ['LZ-ADD-33'], words: 'object status state business status defineStatuses حالة حالات', uses: ['Badge', 'Select', 'RecordMark'] },
  ],
}];
