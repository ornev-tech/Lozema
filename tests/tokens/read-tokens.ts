import type { Page } from 'playwright';

export const MODES = ['haly', 'haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark', 'contrast'] as const;
export const LANGUAGES = ['ar', 'en'] as const;

/** Every token as the browser computes it, keyed "mode|language|token". */
export const readTokens = (page: Page, names: string[]): Promise<Record<string, string>> =>
  page.evaluate(
    ([tokens, modes, languages]) => {
      const root = document.documentElement;
      const out: Record<string, string> = {};
      for (const mode of modes)
        for (const language of languages) {
          root.lang = language;
          root.dir = language === 'ar' ? 'rtl' : 'ltr';
          root.dataset['lzTheme'] = mode;
          const style = getComputedStyle(root);
          for (const t of tokens) out[`${mode}|${language}|${t}`] = style.getPropertyValue(t).trim();
        }
      return out;
    },
    [names, [...MODES], [...LANGUAGES]] as const,
  );
