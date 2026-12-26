import type { Browser } from 'playwright';

export interface Kept { what: string; where: string[] }
export const pages: { name: string }[];
export const tokens: string[];
export const REASONS: [string, (what: string) => boolean][];
export function faultsOf(kept: Kept[]): Kept[];
export function audit(browser: Browser, url: string, options?: { names?: string[]; language?: 'ar' | 'en'; withStates?: boolean }): Promise<{ kept: Kept[]; counted: Record<string, Record<string, Record<string, number>>> }>;
