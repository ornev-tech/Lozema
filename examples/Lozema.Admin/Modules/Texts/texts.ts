import { formatNumber } from '@lozema/core';
import { localText, stringFormat } from '@serenity-is/corelib';

/** One text of the interface, as TextItem of the server. */
export interface TextItem {
  Key?: string;
  Arabic?: string;
  English?: string;
  ShippedArabic?: string;
  ShippedEnglish?: string;
  ArabicSaved?: boolean;
  EnglishSaved?: boolean;
  MissingSince?: string;
}

export const LANGUAGES = [
  { field: 'Arabic', shipped: 'ShippedArabic', lang: 'ar', dir: 'rtl' },
  { field: 'English', shipped: 'ShippedEnglish', lang: 'en', dir: 'ltr' },
] as const;

/** A text of TextManagerTexts.cs. */
export const say = (name: string, ...values: unknown[]) => stringFormat(localText(`Site.Texts.${name}`), ...values.map(value => (typeof value === 'number' ? formatNumber(value, { language: document.documentElement.lang === 'en' ? 'en' : 'ar', digits: document.documentElement.dataset['digits'] === 'arab' ? 'arab' : 'latn' }) : value)));

/** Text that keeps its own direction inside a page of the other one. */
export function isolated(text: string, lang?: string) {
  const element = document.createElement('bdi');
  element.textContent = text;
  if (lang) element.lang = lang;
  return element;
}
