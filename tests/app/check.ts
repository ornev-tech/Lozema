import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from 'playwright';
import { expect } from 'vitest';

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** No script error, no accessibility finding and no sideways scrolling, on a desktop and on a phone. */
export async function check(page: Page, errors: readonly string[]) {
  expect(errors).toEqual([]);
  await page.evaluate(axe);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    /* With less motion the framework gives every change a millisecond, also the new sizes of a narrow window. Until the next frame the old ones are measured. */
    await page.evaluate(async () => {
      await new Promise(resolve => { requestAnimationFrame(resolve); });
      await Promise.allSettled(document.getAnimations().filter(one => one instanceof CSSTransition).map(one => one.finished));
    });
    /* It has no way into the closed frame of a module, and only its own letters to it fail, which Firefox reports as an error of the page. */
    expect(await page.evaluate(async () => {
      const { violations } = await (globalThis as never as { axe: { run: (what: Document, how: object) => Promise<{ violations: { id: string; nodes: { target: unknown }[] }[] }> } }).axe.run(document, { iframes: false });
      return violations.map(({ id, nodes }) => `${id}: ${JSON.stringify(nodes[0]?.target)}`);
    })).toEqual([]);
    /* With the names of what sticks out, because that differs from browser to browser. */
    const { wide, by } = await page.evaluate(() => {
      /* A part that is placed is only cut by what it is placed in. */
      const around = (one: Element) => { const { position } = getComputedStyle(one); return position === 'fixed' ? null : position === 'absolute' ? (one as HTMLElement).offsetParent : one.parentElement; };
      const isCut = (one: Element): boolean => { const box = around(one); return !!box && box !== document.body && box !== document.documentElement && (getComputedStyle(box).overflowX !== 'visible' || isCut(box)); };
      const out = [...document.body.querySelectorAll('*')].filter(one => { const { left, right } = one.getBoundingClientRect(); return (left < -1 || right > innerWidth + 1) && !isCut(one); });
      return { wide: document.documentElement.scrollWidth, by: out.slice(0, 5).map(one => `${one.tagName} ${one.className} ${getComputedStyle(one).position} ${JSON.stringify(one.getBoundingClientRect())}`) };
    });
    expect(wide, by.join('\n')).toBe(width);
  }
}
