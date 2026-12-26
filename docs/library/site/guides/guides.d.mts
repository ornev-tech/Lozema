type Both<T> = Record<'ar' | 'en', T>;

export interface Guide {
  name: string;
  order: number;
  title: Both<string>;
  summary: Both<string>;
  /** Without the title and the summary, so it starts at level 2. Code stands in `pre[data-language] > code`. */
  html: Both<string>;
  headings: Both<{ id: string; level: number; text: string }[]>;
}

export const GUIDES: string;
export const ORDER: string[];
export function readGuides(): Guide[];
export function readMarkdown(language: 'ar' | 'en', name: string): string;
export function codeOf(markdown: string): { lang?: string; text: string }[];
export function headingsOf(markdown: string): { level: number; text: string }[];
