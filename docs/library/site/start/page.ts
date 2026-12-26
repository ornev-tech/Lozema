import { isLanguage } from '@lozema/core';

const { lang } = document.documentElement;
/** The language that the build wrote the page in. */
export const language = isLanguage(lang) ? lang : 'ar';
/** What the build wrote beside a place that a script fills. */
export const dataBeside = <Data,>(place: Element) => JSON.parse(place.nextElementSibling?.textContent ?? '') as Data;
