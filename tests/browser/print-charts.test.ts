import { expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* A chart that is wider than the paper lost its last days. The page is as wide as the printed part of A4 while it is on paper. */
test.each(['ar', 'en'] as const)('charts fit the paper and come back to the screen: %s', async lang => {
  const browser = await launch({ args: [] });
  const server = await serve(ROOT);
  const page = await openExample(browser, server, 'charts', lang, { viewport: { width: 1200, height: 800 } });
  await page.evaluate(() => new Promise(done => {
    document.documentElement.dataset['lzTheme'] = 'azure-dark';
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', media: 'print', href: '/src/Lozema.Core/dist/lozema-print.css', onload: done }));
  }));
  const charts = () => page.locator('.lz-chart-plot > svg').evaluateAll(all => all.map(svg => {
    const [picture, place] = [svg.getBoundingClientRect(), svg.parentElement!.getBoundingClientRect()];
    return { drawn: svg.getAttribute('viewBox'), shape: picture.width / picture.height, isInside: picture.left >= place.left - 1 && picture.right <= place.right + 1 };
  }));
  const before = await charts();
  expect(before.length).toBeGreaterThan(0);
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 520, height: 1000 });
  for (const { drawn, shape, isInside } of await charts()) {
    const [, , width, height] = drawn!.split(' ').map(Number) as [number, number, number, number];
    expect(width).toBeLessThanOrEqual(640);
    expect(isInside).toBe(true);
    expect(shape).toBeCloseTo(width / height, 1);
  }
  const bar = await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div class="lz-bar" id="bar"></div>');
    return getComputedStyle(document.querySelector('#bar')!).backgroundColor;
  });
  expect(bar).toBe('rgb(255, 255, 255)');
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await page.waitForFunction(wanted => [...document.querySelectorAll('.lz-chart-plot > svg')].every((svg, at) => svg.getAttribute('viewBox') === wanted[at]), before.map(one => one.drawn));
  await browser.close();
  server.close();
});
