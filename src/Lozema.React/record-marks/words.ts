import type { Language } from '@lozema/core';
import type { RecordMarkKind } from './RecordMark';

export const markNames: Record<Language, Record<RecordMarkKind, string>> = {
  ar: { draft: 'مسودة', locked: 'مقفل', unsaved: 'فيه تغييرات لم تُحفظ', flagged: 'معلَّم للمتابعة', favorite: 'مفضل' },
  en: { draft: 'Draft', locked: 'Locked', unsaved: 'Unsaved changes', flagged: 'Flagged', favorite: 'Favorite' },
};
/** With the name of the person in place of #. */
export const markNamesBy: Record<Language, Record<RecordMarkKind, string>> = {
  ar: { draft: 'مسودة لـ#', locked: 'يعمل عليه الآن: #', unsaved: 'فيه تغييرات لم يحفظها: #', flagged: 'علّمه للمتابعة: #', favorite: 'مفضل عند #' },
  en: { draft: 'Draft by #', locked: 'Locked by #', unsaved: 'Unsaved changes by #', flagged: 'Flagged by #', favorite: 'Favorite of #' },
};
export const toggleNames: Record<Language, { flag: string; favorite: string }> = {
  ar: { flag: 'علامة متابعة', favorite: 'مفضل' },
  en: { flag: 'Flag', favorite: 'Favorite' },
};
