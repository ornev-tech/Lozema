import type { Page } from 'playwright';

export function orderFaults(page: Page): Promise<string[]>;
