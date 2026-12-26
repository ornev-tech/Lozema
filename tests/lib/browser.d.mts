import type { Browser, LaunchOptions } from 'playwright';

export const engine: 'chromium' | 'firefox' | 'webkit';
export const isChromium: boolean;
export function launch(options?: LaunchOptions): Promise<Browser>;
