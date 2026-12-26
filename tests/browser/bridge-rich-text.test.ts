import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* The editor for formatted text of the framework. It looks like the other fields: the same edge, one ring in use, red with an error, and no box when it is only read. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

test.each([['ar', 390], ['en', 1000]] as const)('the editor for formatted text looks like a field, in %s', async (lang, width) => {
  const frame = scenes(ROOT).find(scene => scene.name === 'bridge-fields')!.html(lang).replace('data-part="fields"', 'data-part=""');
  server.pages.set(`/${lang}`, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly">${frame}
    <form class="s-Form"><input class="editor" id="Name">${['Text', 'Wrong', 'Read'].map(id => `<div class="field"><textarea id="${id}"></textarea></div>`).join('')}</form>
    <script>
      const made = ['Text', 'Wrong', 'Read'].map(id => {
        const editor = new Serenity.HtmlContentEditor({ element: '#' + id, editorProvider: 'tiptap' }); // dependency-note
        editor.value = '<p>كرسي <strong>بظهر شبكي</strong></p><ul><li>أسود</li></ul>';
        return editor;
      });
      made[2].set_readOnly(true);
    </script></html>`);
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/${lang}`);
  /* Each editor loads by itself, and the last one is not always the last to be there. */
  for (const editor of ['#tiptap_Text .ProseMirror', '#tiptap_Wrong .ProseMirror', '#tiptap_Read .ProseMirror[contenteditable=false]']) await page.locator(editor).waitFor();
  await page.evaluate(() => document.getElementById('tiptap_Wrong')!.classList.add('error'));
  const look = (selector: string) => page.locator(selector).evaluate(element => {
    for (const running of document.getAnimations()) running.finish();
    const { borderTopColor: edge, borderTopLeftRadius: corner, backgroundColor: ground, boxShadow: ring } = getComputedStyle(element);
    return { edge, corner, ground, ring };
  });
  const field = await look('#Name');
  expect(await look('#tiptap_Text')).toEqual(field);
  const wrong = await look('#tiptap_Wrong');
  expect(wrong.edge).not.toBe(field.edge);
  expect(await look('#tiptap_Read')).toMatchObject({ edge: 'rgba(0, 0, 0, 0)', ground: 'rgba(0, 0, 0, 0)' });
  expect(await page.locator('#tiptap_Read .btn-toolbar').isVisible()).toBe(false);

  await page.locator('#Name').focus();
  const used = await look('#Name');
  await page.locator('#tiptap_Text strong').click();
  expect(await look('#tiptap_Text')).toEqual(used);
  expect(used.ring).not.toBe('none');
  const text = page.locator('#tiptap_Text .ProseMirror');
  expect(await text.evaluate(element => parseFloat(getComputedStyle(element).paddingInlineStart))).toBeGreaterThan(8);
  expect(await text.locator('ul').evaluate(element => getComputedStyle(element).listStyleType)).toBe('disc');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.close();
});
