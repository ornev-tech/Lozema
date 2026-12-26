import type { Browser, BrowserContextOptions, Page } from 'playwright';
import type { serve } from './serve.mjs';
export function openExample(browser: Browser, server: Awaited<ReturnType<typeof serve>>, name: string, lang: 'ar' | 'en', options?: BrowserContextOptions): Promise<Page>;
