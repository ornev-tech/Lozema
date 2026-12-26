/* The words of an example, made long or mixed, to see what a component does with them. */
import type { Trial } from './trial';

export type Words = (ar: string, en: string) => string;
const more = {
  long: { ar: 'باسم أطول من المعتاد بكثير', en: 'with a much longer name than usual' },
  mixed: { ar: 'ABC (2026) – 12 kg', en: 'شركة النور (2026) – 12 كجم' },
};

const NUMBERS = { ar: '٢٠٢٦ – 1,250.00', en: '2026 – 1,250.00' };
/* One word without a place to break it, such as a long file name. */
const UNBROKEN = 'LZ_2026-12-22_quarterly_report_final_version_approved.xlsx';

export const wordsFor = (language: 'ar' | 'en', content: Trial['content']): Words => (ar, en) => {
  const text = language === 'ar' ? ar : en;
  /* The name of a language is not a word on the page. */
  if (ar === 'ar' && en === 'en') return text;
  if (content === 'arabic') return ar;
  if (content === 'english') return en;
  if (content === 'short') return text.split(' ')[0]!;
  if (content === 'numbers') return NUMBERS[language];
  if (content === 'extreme') return `${text} ${(more.long[language] + ' ').repeat(4)}${UNBROKEN}`;
  return content === 'long' || content === 'mixed' ? `${text} ${more[content][language]}` : text;
};
