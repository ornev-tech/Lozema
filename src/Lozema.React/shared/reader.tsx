/** @jsxImportSource react */
import { defaultLanguage, type Reader, type Weekday } from '@lozema/core';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { texts, type Texts } from './texts';

/** How dates and times are shown and chosen. What is stored does not change. */
export interface DateSettings {
  /** The first day of a week: 0 is Sunday, 6 is Saturday. */
  weekStart?: Weekday | undefined;
  /** Shows the Umm al-Qura date beside the Gregorian one. */
  hijri?: boolean | undefined;
  /** Shows the number of each week in calendars, counted as in ISO 8601: week 1 holds the first Thursday of the year. */
  weekNumbers?: boolean | undefined;
  /** 10:30 PM in place of 22:30. */
  hour12?: boolean | undefined;
  /** The zone of moments, such as `Asia/Riyadh`. Without it, that of the device. */
  timeZone?: string | undefined;
  /** Charts over time run from left to right in Arabic too. */
  chartsLtr?: boolean | undefined;
  /** The present moment, for a clock that is not that of the device. */
  now?: string | undefined;
}
interface Settings {
  reader: Reader;
  texts: Texts;
  dates: DateSettings;
}
const noDates: DateSettings = {};
const ReaderContext = createContext<Settings>({ reader: { language: defaultLanguage }, texts: texts[defaultLanguage], dates: noDates });

export interface LozemaProviderProps extends Reader {
  /** Own words in place of the built-in ones. */
  texts?: Partial<Texts>;
  dates?: DateSettings | undefined;
  children: ReactNode;
}

/** Tells every component below in which language and with which digits the person reads. Without it components speak Arabic. */
export function LozemaProvider({ language, digits = 'latn', texts: own, dates = noDates, children }: LozemaProviderProps) {
  const value = useMemo(() => ({ reader: { language, digits }, texts: { ...texts[language], ...own }, dates }), [language, digits, own, dates]);
  return <ReaderContext value={value}>{children}</ReaderContext>;
}

/** Goes to the format functions of @lozema/core. */
export const useReader = (): Reader => useContext(ReaderContext).reader;
export const useTexts = (): Texts => useContext(ReaderContext).texts;
export const useDateSettings = (): DateSettings => useContext(ReaderContext).dates;
