/* The words that the framework leaves out. `#` stands for the name of the field or of the value. */
const words = {
  ar: { calendar: 'فتح التقويم: #', dates: 'التقويم: #', next: 'الشهر التالي', now: 'التاريخ والوقت الآن: #', remove: 'إزالة #', required: 'مطلوب', previous: 'الشهر السابق' },
  en: { calendar: 'Open the calendar: #', dates: 'Calendar: #', next: 'Next month', now: 'Set to now: #', remove: 'Remove #', required: 'required', previous: 'Previous month' },
};

export function say(at: Element, word: keyof (typeof words)['ar'], name = ''): string {
  const arabic = at.closest('[lang]')?.getAttribute('lang')?.startsWith('ar') ?? true;
  return words[arabic ? 'ar' : 'en'][word].replace('#', name).replace(/: $/, '').trim();
}
