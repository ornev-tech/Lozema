import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for the first part that changes, `$` for the second. */
const words = {
  ar: { fold: 'طي #', unfold: 'فتح #', columnMenu: 'خيارات #', cell: '#: $', inLane: '#، $', limit: '# من $ كحد أقصى', atLimit: 'بلغ العمود حده: # من $', overLimit: 'تجاوز العمود حده: # من $', add: 'إضافة بطاقة', addTo: 'إضافة بطاقة إلى #', addHint: 'العنوان ثم Enter', more: 'عرض المزيد (#)', moveTo: 'نقل إلى', moveToLane: 'نقل إلى صف', up: 'أعلى', down: 'أسفل', rename: 'تعديل العنوان', moved: 'انتقلت "#" إلى $', position: 'الموضع # من $', noColumn: 'لا يوجد عمود تنتقل إليه البطاقة في هذا الاتجاه.', refused: 'لا يمكن نقل "#" إلى $', empty: 'لا بطاقات' },
  en: { fold: 'Fold #', unfold: 'Unfold #', columnMenu: 'Options of #', cell: '#: $', inLane: '#, $', limit: '# of $ at most', atLimit: 'The column has reached its limit: # of $', overLimit: 'The column is over its limit: # of $', add: 'Add a card', addTo: 'Add a card to #', addHint: 'Title, then Enter', more: 'Show more (#)', moveTo: 'Move to', moveToLane: 'Move to lane', up: 'Up', down: 'Down', rename: 'Edit title', moved: '"#" moved to $', position: 'position # of $', noColumn: 'There is no column for the card in this direction.', refused: '"#" cannot move to $', empty: 'No cards' },
} satisfies Record<Language, Record<string, string>>;
export type Word = keyof typeof words.en;
/** Puts names into the words. They are put in by functions, because a name may hold `$&` or `#` itself. */
export const useSay = () => {
  const own = words[useReader().language];
  return (key: Word, first = '', second = ''): string => own[key].replace(/[#$]/g, sign => (sign === '#' ? first : second));
};

export const cardCount: CountForms = {
  ar: { zero: 'لا بطاقات', one: 'بطاقة واحدة', two: 'بطاقتان', few: '# بطاقات', many: '# بطاقة', other: '# بطاقة' },
  en: { one: '# card', other: '# cards' },
};
