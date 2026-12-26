import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { languages, openStage } from '../lib/stage';

/* Some values of a property look the same, so a picture of each would prove nothing. What they do or mean is looked at here instead.
   They still count as not shown on the page about completeness, and a new one without a test fails. */
let stage: Awaited<ReturnType<typeof openStage>>;
beforeAll(async () => { stage = await openStage(); });
afterAll(async () => { await stage?.close(); });

const { unseen } = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/library/dist/site/coverage.json'), 'utf8')) as { unseen: { page: string; property: string; values: (string | number)[] }[] };

/** The levels of the headings that the component writes itself, from the outside in. */
const levels = (page: Page, name: string) => page.locator('.site-stage').evaluate((box, own) => [...box.querySelectorAll(own)].map(one => Number(one.tagName.slice(1))), { EmptyState: '.lz-empty :is(h1, h2, h3, h4)', RecordPanel: ':is(h1, h2)', Card: '.lz-card > :is(h2, h3, h4), .lz-card > header :is(h2, h3, h4)', ActivityFeed: ':is(h3, h4)', Accordion: 'summary :is(h2, h3, h4)' }[name]!);

const proofs: Record<string, (page: Page, value: string | number, name: string) => Promise<unknown>> = {
  level: async (page, _, name) => (await levels(page, name))[0],
  'PasswordInput.autoComplete': page => page.locator('.site-stage input').getAttribute('autocomplete'),
  /* The minutes between the time of a shift before Alt with the arrow and after it. */
  'Scheduler.step': async page => {
    const shift = page.locator('[data-event^="1 "] > button');
    const said = () => shift.evaluate(one => `${one.ariaLabel ?? ''} ${one.textContent}`);
    const minuteOf = (text: string) => {
      const [, hours, minutes] = /(\d\d?):(\d\d)/.exec(text)!;
      return Number(hours) * 60 + Number(minutes);
    };
    const before = await said();
    await shift.focus();
    await page.keyboard.press(await shift.evaluate(one => (getComputedStyle(one).direction === 'rtl' ? 'Alt+ArrowLeft' : 'Alt+ArrowRight')));
    await page.waitForFunction(old => { const one = document.querySelector('[data-event^="1 "] > button'); return one !== null && `${one.ariaLabel ?? ''} ${one.textContent}` !== old; }, before);
    return minuteOf(await said()) - minuteOf(before);
  },
  /* `auto`: the arrow opens the next tab. `manual`: it only goes there, and Enter opens it. */
  'Tabs.activation': async page => {
    const tabs = page.getByRole('tab');
    await tabs.first().click();
    await page.keyboard.press(await page.evaluate(() => (getComputedStyle(document.querySelector('.site-stage')!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')));
    const state = () => tabs.evaluateAll(all => [all.findIndex(one => one === document.activeElement), all.findIndex(one => one.ariaSelected === 'true')].join());
    const afterArrow = await state();
    await page.keyboard.press('Enter');
    const seen = `${afterArrow} ${await state()}`;
    return seen === '1,1 1,1' ? 'auto' : seen === '1,0 1,1' ? 'manual' : seen;
  },
};

describe.concurrent.each(languages)('%s', language => {
  test.each(unseen.flatMap(({ page, property, values }) => values.map(value => ({ name: page, property, value }))))('$name $property=$value does what it says', async ({ name, property, value }) => {
    const proof = proofs[`${name}.${property}`] ?? proofs[property];
    if (!proof) throw new Error(`${name}.${property} looks the same with every value. Say here what it changes`);
    const { page, faults } = await stage.open(name, language, { values: { [property]: value } });
    const found = await proof(page, value, name);
    if (found !== value || faults.length) throw new Error(`${name} ${property}=${value}: found ${JSON.stringify(found)} ${faults.join()}`);
    await page.close();
  });

  /* The browser draws the list of a select outside the page, so no picture can hold it (LZ-SEL-05, state "open"). It opens and closes all the same. */
  /* Safari's engine opens no list for a program: the keys go to the field and choose the next value. A person looks at it there (step 16 of docs/design-system/device-checklist.md). */
  test.skipIf(engine === 'webkit')('the list of a select opens with the keyboard, and Escape closes it without a change', async ({ expect }) => {
    const { page } = await stage.open('Select', language);
    const field = page.locator('.site-stage select').first();
    /* Only Chromium says whether it is open, and opens it for a program in the same way as for a person. */
    const tells = page.context().browser()!.browserType().name() === 'chromium';
    const isOpen = () => field.evaluate(one => one.matches(':open'));
    const before = await field.inputValue();
    if (tells) expect(await isOpen()).toBe(false);
    await field.focus();
    await page.keyboard.press('Alt+ArrowDown');
    if (tells) await expect.poll(isOpen).toBe(true);
    await page.keyboard.press('Escape');
    if (tells) await expect.poll(isOpen).toBe(false);
    expect(await field.inputValue()).toBe(before);
    await page.close();
  });
});
