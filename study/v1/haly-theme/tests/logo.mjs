/* The logo animation: when it plays, that it ends on the still logo, and that it stays off for less motion.   node logo.mjs */
import { open, suite } from './lib.mjs';
const { ok, end } = suite('logo.json');
const on = p => p.evaluate(() => document.querySelector('.brand i').classList.contains('play')), shot = p => p.locator('.brand i').first().screenshot(), wait = p => p.waitForFunction(() => !document.querySelector('.brand i.play'), null, { timeout: 8000 });
/* The page itself notes that it played: on a slow machine the film is over before the page counts as loaded. */
const seen = p => p.addInitScript(() => document.addEventListener('animationstart', e => { if (/^logo-frames/.test(e.animationName)) window.logoPlayed = true; }));
await end([
  ...[[1440, 'top'], [390, 'top'], [1440, 'sign-in'], [390, 'sign-in']].map(([w, at]) => async () => {
    const { b, p } = await open({ w, h: 800, touch: w < 1000 }); await seen(p); await p.go(at === 'top' ? 'dashboard' : 'sign-in'); const t = Date.now(), first = await p.waitForFunction(() => window.logoPlayed, null, { timeout: 8000 }).then(() => true, () => false); await wait(p); const took = Date.now() - t; await p.mouse.move(5, 700); await p.waitForTimeout(150); const still = await shot(p);
    await p.evaluate(() => { document.querySelector('.brand i').classList.add('play'); for (const a of document.getAnimations()) if (/^logo/.test(a.animationName)) { a.pause(); a.currentTime = a.effect.getComputedTiming().duration - 2; } }); await p.waitForTimeout(100); const last = await shot(p);
    const far = await p.evaluate(async ([x, y]) => { const px = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }; const [a, d] = [await px(x), await px(y)]; let s = 0; for (let k = 1; k < a.length; k += 4) s += Math.abs(a[k] - d[k]); return s / (a.length / 4) / 255; }, [still.toString('base64'), last.toString('base64')]);
    ok(`${w} ${at}: plays when it opens and ends by itself`, first && took < 4500 && !p.errs.length, [first, took, p.errs]); ok(`${w} ${at}: the last frame meets the still logo`, far < .04, far) /* the film is a scaled picture, the still logo is the vector file: soft edges differ, more so in the smaller box of the sign-in page */; await b.close();
  }),
  async () => { const { b, p } = await open(); await p.go('dashboard'); await wait(p); await p.evaluate(() => { location.hash = 'orders'; }); await p.waitForTimeout(250); const page = await on(p); await p.hover('.brand'); await p.waitForTimeout(100); const hover = await on(p); await wait(p); await p.waitForTimeout(400); ok('not on every page, once under the pointer, no loop', !page && hover && !await on(p), [page, hover]); await b.close(); },
  async () => { const { b, p } = await open({ ctx: { reducedMotion: 'reduce' } }); await p.go('dashboard'); const a = await on(p); await p.hover('.brand'); await p.waitForTimeout(150); ok('less motion: the logo stands still', !a && !await on(p)); await b.close(); }
]);
