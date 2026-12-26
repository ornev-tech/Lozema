/* The back arrow in the header and the full-height logo.   node back.mjs */
import { open, suite } from './lib.mjs';
const { ok, end } = suite('back.json');
const at = p => p.evaluate(() => location.hash.slice(1)), off = p => p.evaluate(() => document.querySelector('#back-b').disabled), back = async p => { await p.click('#back-b'); await p.waitForTimeout(300); };
const visit = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(300); };
await end([
  async () => {
    const { b, p } = await open(); await p.go('dashboard'); ok('off on the dashboard at the start', await off(p));
    await visit(p, 'products'); await visit(p, 'product-1'); await back(p); const one = await at(p); await back(p); const two = await at(p); ok('steps back one page at a time, then turns off', one.startsWith('products') && two === 'dashboard' && await off(p), [one, two]);
    await visit(p, 'orders'); await p.click('[data-act=theme][data-v=lozema-white]', { force: true }).catch(() => p.evaluate(() => LZ.setTheme('lozema-white'))); await p.waitForTimeout(200); await back(p); ok('still works after a theme change', await at(p) === 'dashboard', await at(p)); await b.close();
  },
  async () => { const { b, p } = await open(); await p.go('order-10479'); ok('on when a page is opened by its address', !await off(p)); await back(p); ok('goes to the dashboard then, not out of the app', await at(p) === 'dashboard' && p.url().startsWith(p.base), p.url()); await b.close(); },
  async () => {
    const { b, p } = await open(); await p.go('products'); await visit(p, 'product-new'); await p.waitForSelector('#pf'); const f = p.locator('#pf input.input:visible').first(); await f.fill('تجربة'); await f.blur(); await p.waitForTimeout(200); await p.click('#back-b'); await p.waitForTimeout(400);
    const asked = await p.evaluate(() => !!document.querySelector('dialog[open]')); await p.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].find(x => /تجاهل/.test(x.textContent))?.click()); await p.waitForFunction(() => location.hash.startsWith('#products'), null, { timeout: 5000 }).catch(() => {}); ok('asks before unsaved changes are lost, then goes back', asked && (await at(p)).startsWith('products'), [asked, await at(p)]); await b.close();
  },
  ...[[1440, 'ar'], [1440, 'en'], [1024, 'ar'], [820, 'ar'], [390, 'ar'], [375, 'en'], [360, 'ar'], [320, 'ar'], [320, 'en']].map(([w, lang]) => async () => {
    const { b, p } = await open({ w, h: 700, touch: w < 1000, p: { lang } }); await p.go('orders');
    const r = await p.evaluate(() => { const B = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom].map(Math.round); }, h = B('.top'), l = B('.top .brand i'), k = B('#back-b'), rtl = document.dir === 'rtl' || document.documentElement.dir === 'rtl', all = [...document.querySelectorAll('.top > *, .top .mid > *')].filter(e => e.offsetWidth && !e.matches('.mid,.pop')).map(e => e.getBoundingClientRect()).sort((a, c) => a.left - c.left); return { full: l[2] === h[2] && l[3] === h[3], before: rtl ? k[0] >= l[1] : k[1] <= l[0], width: l[1] - l[0], over: all.some((x, i) => i && x.left < all[i - 1].right - .5), out: document.documentElement.scrollWidth > innerWidth || all.some(x => x.left < 0 || x.right > innerWidth) }; });
    ok(`${w} ${lang}: logo fills the header, arrow before it, nothing overlaps`, r.full && r.before && !r.over && !r.out && r.width === (w < 1200 ? 48 : 139), r); await b.close();
  })
]);
