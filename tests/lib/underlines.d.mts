import type { Page } from 'playwright';

export const TAKEN_BACK: string[];
export function underlines(page: Page, known?: string[]): Promise<string[]>;
