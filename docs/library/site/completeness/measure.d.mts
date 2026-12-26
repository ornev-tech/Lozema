export interface Measure {
  id: string;
  ar: string;
  en: string;
  how: { ar: string; en: string };
  done: number;
  of: number;
  target: number;
}
export type Class = 'full' | 'part' | 'undocumented' | 'missing' | 'other' | 'owner';
export interface EntryState {
  id: string;
  ar: string;
  en: string;
  category: string;
  priority: string;
  class: Class;
  pages: string[];
  /** What the entry still lacks, by the id of the measure. */
  lacks: string[];
  gaps: { severity: string; work: string; text: string; ar: string }[];
  /** What a component of a reference system can do and this one should. */
  wanted: { ar: string; en: string }[];
}
interface Documented {
  documented: { ar: boolean; en: boolean };
}
/** One page of pages.json, and what the examples prove about it. */
export interface LibraryPage {
  name: string;
  covers: string[];
  shows: string[];
  states: string[];
  variants: string[];
  controls: { name: string }[];
  properties: ({ name: string; type: string; values?: (string | number)[] } & Documented)[];
  events: ({ name: string } & Documented)[];
  codes: string[];
  sections: { ar: string[]; en: string[] };
  omitted: string[];
  tested: boolean;
  pictures: boolean;
  /** A test checks its example, which fills the window, in every theme. */
  themed?: boolean;
}
/** Values of a property that the page does not show. */
export interface Unseen {
  page: string;
  property: string;
  values: (string | number)[];
}
/** An entry that the measure of the framework does not ask for, and why. */
export interface NotApplicable {
  id: string;
  ar: string;
  en: string;
  page: string | null;
  why: [ar: string, en: string];
}
export const asked: string[];
export function measure(input: {
  entries: { id: string; en: string; ar: string; category: string; priority: string; build: string; required: { shows: string[] }; references: unknown[]; gaps: EntryState['gaps']; wanted: EntryState['wanted'] }[];
  pages: LibraryPage[];
  checks: { languages: string[]; widths: number[]; themes: string[]; accessibility: boolean };
  apart?: Record<string, [ar: string, en: string]>;
}): { measures: Measure[]; entries: EntryState[]; unseen: Unseen[]; notApplicable: NotApplicable[] };
