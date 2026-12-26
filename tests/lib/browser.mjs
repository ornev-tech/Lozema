import { chromium, firefox, webkit } from 'playwright';

/** The browser of this run: `chromium`, or `firefox` or `webkit` (the engine of Safari) with LZ_BROWSER=firefox. */
export const engine = process.env.LZ_BROWSER ?? 'chromium';
export const isChromium = engine === 'chromium';

/* What Playwright cannot do in the other browsers, and answers with an error. The page then shows what the browser itself does. */
const unknown = { firefox: ['permissions', 'isMobile'], webkit: ['permissions'] };
const known = options => Object.fromEntries(Object.entries(options).filter(([name]) => !unknown[engine].includes(name)));

/** Starts it. The options are for Chromium only. */
export async function launch(options = {}) {
  if (isChromium) return chromium.launch({ args: ['--font-render-hinting=none'], ...options });
  const browser = await { firefox, webkit }[engine].launch();
  for (const name of ['newPage', 'newContext']) {
    const open = browser[name].bind(browser);
    browser[name] = (wanted = {}) => open(known(wanted));
  }
  return browser;
}
