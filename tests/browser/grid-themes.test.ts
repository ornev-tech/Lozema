import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parts as all } from '../../docs/library/site/catalog.mjs';
import { allThemes, checkAccess, isSideways, languages, openStage, type Values } from '../lib/stage';

/* DS-07. Each page of the data grid, of the simple table, of what a person does with a list, and of the board: in every theme and state. How they work is tested in the files that carry their names. */
let stage: Awaited<ReturnType<typeof openStage>>;
beforeAll(async () => { stage = await openStage(); });
afterAll(() => stage?.close());

const parts = all.filter(part => part.group.folder === 'grid' || part.group.folder === 'kanban');
type Part = (typeof parts)[number];
type Opened = Awaited<ReturnType<Awaited<ReturnType<typeof openStage>>['open']>>['page'];
/** Every value of every control, one after the other. */
const casesOf = (part: Part): Values[] => (part.controls ?? []).flatMap(({ name, kind, values = [] }) =>
  (kind === 'boolean' ? [true, false] : values).map((value): Values => ({ [name]: value })));
/** A list of the framework is there when it shows rows, cards, that it is empty or that it failed. One that stays loading shows its sign. */
const drawn = async (page: Opened, part: Part, values: Values = {}) => {
  if (!part.framework) return;
  if (values['state'] === 'loading') await page.locator('.grid-demo-list > *').first().waitFor({ state: 'attached' });
  else await page.locator('.slick-row .slick-cell, .lz-row-cards > li > div, .lz-empty, .lz-grid-problem').filter({ visible: true }).first().waitFor();
};

/** Five cards show what 200 of them show, in a tenth of the time. */
const startOf = (part: Part): Values => (part.name === 'GridCards' ? { rows: '5' } : {});

interface Look { width: number; theme: (typeof allThemes)[number]; values: Values }
const looksOf = (part: Part): Look[] => [1300, 390].flatMap(width => [
  ...allThemes.map((theme): Look => ({ width, theme, values: {} })),
  ...casesOf(part).map((values): Look => ({ width, theme: 'haly', values })),
]);
/** A data grid has more than 60 looks, too many for one test in the engine of Safari on a slow machine. */
const shares = (looks: Look[]) => Array.from({ length: Math.ceil(looks.length / 12) }, (_, share) => ({ looks: looks.slice(share * 12, (share + 1) * 12) }));

test('the entries of the inventory about lists and boards have a page', () => {
  expect(parts.length).toBeGreaterThan(15);
  expect(parts.flatMap(part => part.covers ?? [])).toEqual(expect.arrayContaining(['LZ-GRD-01', 'LZ-GRD-02', 'LZ-GRD-03', 'LZ-GRD-18', 'LZ-GRD-22', 'LZ-LST-13']));
});

describe.concurrent.each(languages)('%s', language => {
  describe.concurrent.each(parts.map(part => [part.name, part] as const))('%s', (name, part) => {
    test.each(shares(looksOf(part)))('has no accessibility fault in any theme or state, on a wide screen and on a phone, share %#', async ({ looks }) => {
      const { page, faults } = await stage.open(name, language);
      /* Cards out of sight take the colors of a new theme only when they come into sight. Here all of them count as in sight. */
      if (part.framework) await page.addStyleTag({ content: '.lz-row-cards > li { content-visibility: visible }' });
      const found: string[] = [];
      for (const { width, theme, values } of looks) {
        await page.setViewportSize({ width, height: 900 });
        await stage.change(page, name, language, theme, { ...startOf(part), ...values });
        await drawn(page, part, values);
        found.push(...(await checkAccess(page, Boolean(part.frame))).map(one => `${theme} ${JSON.stringify(values)} at ${width}: ${one}`));
      }
      await page.close();
      expect(found).toEqual([]);
      /* The state `error` plays a server that fails, and the framework says so in the console. */
      expect(faults.filter(one => !/resulted in HTTP 500/.test(one))).toEqual([]);
    });

    test('fits from 320 to 1920 pixels', async ({ expect: within }) => {
      const { page } = await stage.open(name, language);
      await drawn(page, part);
      const wrong: number[] = [];
      for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        if (await isSideways(page)) wrong.push(width);
      }
      await page.close();
      within(wrong).toEqual([]);
    }, 60_000);
  });
});
