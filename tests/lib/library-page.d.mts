import type { Page } from 'playwright';

type Components = Record<string, { props: { name: string; doc: string }[] }>;
export function pageFaults(page: Page, lang: string, exists: (address: string) => boolean): Promise<string[]>;
export function withoutPage(components: Components, pages: { name: string; covers: string[] }[]): string[];
export function withoutWords(components: Components, words: Record<string, string | string[]>): string[];
