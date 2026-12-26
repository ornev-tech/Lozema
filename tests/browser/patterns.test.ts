import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parts as all } from '../../docs/library/site/catalog.mjs';
import { allThemes, checkAccess, isSideways, languages, openStage, type Values } from '../lib/stage';

/* DS-13. The page patterns LZ-ADM-01 to 15 as live pages. The workflows are the acceptance lines of study/v1/results/component-specs/admin-patterns.md. */
let stage: Awaited<ReturnType<typeof openStage>>;
beforeAll(async () => { stage = await openStage(); });
afterAll(() => stage?.close());

const parts = all.filter(part => part.group.folder === 'patterns');
const statesOf = (part: (typeof parts)[number]) => (part.controls ?? []).flatMap(({ name, values = [] }) => values.map((value): Values => ({ [name]: value })));

test('all fifteen patterns of the inventory have a page', () => {
  expect(parts.flatMap(part => part.covers ?? [])).toEqual(Array.from({ length: 15 }, (_, at) => `LZ-ADM-${String(at + 1).padStart(2, '0')}`));
});

describe.concurrent.each(languages)('%s', language => {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);

  describe.concurrent.each(parts.map(part => [part.name, part] as const))('%s', (name, part) => {
    test('has no accessibility fault in any theme or state, and one main heading', async ({ expect: within }) => {
      const { page, faults } = await stage.open(name, language);
      const found: string[] = [];
      for (const theme of allThemes) {
        await stage.change(page, name, language, theme);
        found.push(...(await checkAccess(page)).map(one => `${theme}: ${one}`));
      }
      for (const values of statesOf(part)) {
        await stage.change(page, name, language, 'haly', values);
        found.push(...(await checkAccess(page)).map(one => `${JSON.stringify(values)}: ${one}`));
        within(await page.locator('h1:visible').count(), JSON.stringify(values)).toBe(1);
      }
      await page.close();
      within(found).toEqual([]);
      within(faults).toEqual([]);
    }, 180_000);

    test('fits from 320 to 1920 pixels in every state', async ({ expect: within }) => {
      const { page } = await stage.open(name, language);
      const wrong: string[] = [];
      for (const values of [{}, ...statesOf(part)]) {
        await stage.change(page, name, language, 'haly', values);
        for (const width of [320, 390, 768, 1024, 1280, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          if (await isSideways(page)) wrong.push(`${JSON.stringify(values)} at ${width}`);
        }
      }
      await page.close();
      within(wrong).toEqual([]);
    }, 120_000);
  });

  test('dashboard: a part that fails says so itself, the others work, and it can be tried again', async ({ expect: within }) => {
    const { page } = await stage.open('DashboardPattern', language, { values: { state: 'error' } });
    await within.poll(() => page.locator('.lz-callout').count()).toBe(1);
    within(await page.getByText(t('المبيعات حسب اليوم', 'Sales by day')).count()).toBeGreaterThan(0);
    await page.getByRole('button', { name: t('إعادة المحاولة', 'Try again') }).click();
    await page.getByText(t('مكتب خشبي', 'Wooden desk')).waitFor();
    within(await page.locator('.lz-callout').count()).toBe(0);
    await page.close();
  });

  test('list: search, order and page are still there after opening a record and coming back', async ({ expect: within }) => {
    const { page } = await stage.open('ListPattern', language);
    await page.getByRole('searchbox').fill('1075');
    /* The search waits until the typing stops. */
    await page.getByText(t('عدد الطلبات: 10', 'Orders: 10'), { exact: true }).waitFor();
    await page.getByRole('button', { name: t('الإجمالي', 'Total'), exact: true }).click();
    await page.getByRole('button', { name: t('الصفحة التالية', 'Next page'), exact: true }).click();
    const rows = () => page.getByRole('row').allInnerTexts();
    await within.poll(async () => page.locator('.lz-table [data-row]').count()).toBeGreaterThan(0);
    const before = await rows();
    await page.locator('.pattern-open').first().click();
    await page.getByRole('button', { name: t('الرجوع إلى القائمة', 'Back to the list') }).click();
    within(await rows()).toEqual(before);
    within(await page.getByRole('searchbox').inputValue()).toBe('1075');
    within(await page.locator('[aria-sort]').innerText()).toContain(t('الإجمالي', 'Total'));
    await page.close();
  });

  test('every search finds what was typed and nothing else', async ({ expect: within }) => {
    for (const [name, words, rows, count] of [
      ['ListPattern', '10751', '.lz-table [data-row]', 1],
      ['SplitViewPattern', '10751', '.pattern-pick', 1],
      ['UsersPattern', 'omar@', '.lz-table [data-row]', 1],
      ['RolesPattern', 'refund', '[aria-level="2"]', 1],
      ['TextsPattern', 'outofstock', '.lz-table [data-row]', 1],
      ['AuditPattern', 'LZ-10760', '.lz-table [data-row]', 1],
    ] as const) {
      const { page } = await stage.open(name, language);
      await page.getByRole('searchbox').fill(words);
      await within.poll(() => page.locator(rows).count(), { message: name }).toBe(count);
      await page.getByRole('searchbox').fill('zzz');
      await within.poll(() => page.locator('.lz-empty').count(), { message: name }).toBeGreaterThan(0);
      await page.close();
    }
  });

  test('list: nothing is deleted without a question that says how many', async ({ expect: within }) => {
    const { page } = await stage.open('ListPattern', language);
    await page.locator('[data-choose]').first().check();
    await page.locator('[data-choose]').nth(1).check();
    const first = await page.locator('.pattern-open').first().innerText();
    await page.getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    const question = page.getByRole('alertdialog');
    within(await question.innerText()).toContain('2');
    await page.keyboard.press('Escape');
    within(await page.locator('.pattern-open').first().innerText()).toBe(first);
    await page.getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    await question.getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    await within.poll(() => page.locator('.pattern-open').first().innerText()).not.toBe(first);
    await page.close();
  });

  test('record: a mistake opens its tab, and the keys save', async ({ expect: within }) => {
    const { page } = await stage.open('RecordPattern', language);
    await page.getByLabel(t('اسم المنتج', 'Product name')).fill('');
    await page.getByRole('tab').nth(2).click();
    await page.keyboard.press('Control+s');
    await page.locator('.lz-errors, [role="alert"]').first().waitFor();
    within(await page.getByRole('tab').first().getAttribute('aria-selected')).toBe('true');
    await page.getByLabel(t('اسم المنتج', 'Product name')).fill('LX 1');
    await page.keyboard.press('Control+s');
    await within.poll(() => page.locator('h1').innerText()).toContain('LX 1');
    await page.close();
  });

  test('record: when somebody else saved first, nothing is lost and the reader decides', async ({ expect: within }) => {
    const { page } = await stage.open('RecordPattern', language, { values: { layout: 'classic' } });
    await page.getByRole('button', { name: t('تجربة تعديل من شخص آخر', 'Try a change by somebody else') }).click();
    await page.getByLabel(t('اسم المنتج', 'Product name')).fill('LX 2');
    await page.keyboard.press('Control+s');
    const over = page.getByRole('button', { name: t('حفظ تعديلاتي فوقه', 'Save mine over it') });
    await over.waitFor();
    within(await page.locator('h1').innerText()).not.toContain('LX 2');
    within(await page.getByLabel(t('اسم المنتج', 'Product name')).inputValue()).toBe('LX 2');
    await over.click();
    await within.poll(() => page.locator('h1').innerText()).toContain('LX 2');
    await page.close();
  });

  test('record: a new one starts empty, and without the right to change it is only read', async ({ expect: within }) => {
    const { page } = await stage.open('RecordPattern', language, { values: { state: 'new' } });
    within(await page.locator('h1').innerText()).toContain(t('منتج جديد', 'New product'));
    within(await page.getByLabel(t('اسم المنتج', 'Product name')).inputValue()).toBe('');
    await stage.change(page, 'RecordPattern', language, 'haly', { state: 'denied' });
    within(await page.getByLabel(t('اسم المنتج', 'Product name')).getAttribute('readonly')).not.toBeNull();
    await page.close();
  });

  test('split view: a phone shows one side at a time, and the focus returns to the same record', async ({ expect: within }) => {
    const { page } = await stage.open('SplitViewPattern', language, { width: 390 });
    const second = page.locator('.pattern-pick').nth(1);
    const id = await second.getAttribute('data-order');
    await second.click();
    within(await page.locator('.pattern-pick').first().isVisible()).toBe(false);
    within(await page.evaluate(() => document.activeElement?.tagName)).toBe('SECTION');
    await page.getByRole('button', { name: t('كل الطلبات', 'All orders') }).click();
    within(await page.evaluate(() => (document.activeElement as HTMLElement).dataset['order'])).toBe(id);
    await page.close();
  });

  test('settings: a saved secret never stands in the page', async ({ expect: within }) => {
    const { page } = await stage.open('SettingsPattern', language);
    await page.getByRole('tab').nth(1).click();
    within(await page.locator('input[type="password"]').count()).toBe(0);
    await page.getByRole('button', { name: t('تغيير المفتاح', 'Replace the key') }).click();
    await page.locator('input[type="password"]').fill('example-key-1');
    await page.keyboard.press('Control+s');
    await page.getByRole('button', { name: t('تغيير المفتاح', 'Replace the key') }).waitFor();
    within(await page.content()).not.toContain('example-key-1');
    await page.close();
  });

  test('users: the last administrator cannot give up the role', async ({ expect: within }) => {
    const { page } = await stage.open('UsersPattern', language);
    await page.locator('.pattern-open').first().click();
    const panel = page.getByRole('dialog');
    await panel.getByRole('checkbox').first().uncheck();
    await panel.getByRole('button', { name: t('حفظ', 'Save'), exact: true }).click();
    await panel.getByText(t('أنت آخر مدير للنظام', 'You are the last administrator')).first().waitFor();
    within(await panel.isVisible()).toBe(true);
    await page.close();
  });

  test('roles: the tree works with the keys, and nobody gives a right that they do not have', async ({ expect: within }) => {
    const { page } = await stage.open('RolesPattern', language);
    const row = (key: string) => page.locator(`[data-row="${key}"]`);
    const inwards = t('ArrowLeft', 'ArrowRight');
    await row('orders').focus();
    await page.keyboard.press(inwards);
    within(await row('Orders:Read').evaluate(one => one === document.activeElement)).toBe(true);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await within.poll(() => row('Orders:Modify').innerText()).toContain(t('ممنوع', 'Denied'));
    await page.keyboard.press('ArrowDown');
    const refund = await row('Orders:Refund').innerText();
    await page.keyboard.press('Space');
    within(await row('Orders:Refund').innerText()).toBe(refund);
    await page.keyboard.press(t('ArrowRight', 'ArrowLeft'));
    await page.keyboard.press(t('ArrowRight', 'ArrowLeft'));
    within(await row('orders').getAttribute('aria-expanded')).toBe('false');
    await page.close();
  });

  test('texts: a place for a value is not lost, and a new language counts as missing', async ({ expect: within }) => {
    const { page } = await stage.open('TextsPattern', language);
    await page.locator('.pattern-open').first().click();
    const panel = page.getByRole('dialog');
    await panel.locator('textarea').first().fill('Order');
    await panel.getByRole('button', { name: t('حفظ', 'Save'), exact: true }).click();
    await within.poll(() => panel.innerText()).toContain(t('يجب أن يحتوي النص على: {0}', 'The text must contain: {0}'));
    await panel.locator('textarea').first().fill('Order {0}');
    await panel.getByRole('button', { name: t('حفظ', 'Save'), exact: true }).click();
    await panel.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: t('إضافة لغة', 'Add a language') }).click();
    await page.getByRole('dialog').getByRole('combobox').selectOption('fr');
    await page.getByRole('dialog').getByRole('button', { name: t('إضافة', 'Add'), exact: true }).click();
    await page.getByRole('columnheader', { name: 'Français' }).waitFor();
    within(await page.getByRole('progressbar').count()).toBe(3);
    await page.close();
  });

  test('audit log: an entry can be opened and not changed, and a secret shows no value', async ({ expect: within }) => {
    const { page } = await stage.open('AuditPattern', language);
    await page.locator('.pattern-open').nth(1).click();
    const panel = page.getByRole('dialog');
    await panel.waitFor();
    within(await panel.locator('input, textarea, select').count()).toBe(0);
    within(await panel.locator('del, ins').allInnerTexts()).toEqual([]);
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    await page.close();
  });

  test('sign-in: one message for a wrong name or password, a lock after five tries, then the code', async ({ expect: within }) => {
    const { page } = await stage.open('SignInPattern', language, { width: 320 });
    within(await page.locator('input[name="username"]').getAttribute('autocomplete')).toBe('username');
    within(await page.locator('input[name="password"]').getAttribute('autocomplete')).toBe('current-password');
    const enter = async (password: string) => {
      await page.locator('input[name="username"]').fill('mona');
      await page.locator('input[name="password"]').fill(password);
      await page.keyboard.press('Enter');
    };
    await enter('short');
    await page.getByText(t('الاسم أو كلمة المرور غير صحيحة', 'The name or the password is wrong')).first().waitFor();
    await within.poll(() => page.evaluate(() => (document.activeElement as HTMLInputElement).name)).toBe('password');
    await enter('long enough');
    await page.getByRole('heading', { name: t('رمز التحقق', 'Verification code') }).waitFor();
    await page.locator('input').first().focus();
    await page.keyboard.type('123456');
    await page.getByRole('heading', { name: t('تم الدخول', 'You are signed in') }).waitFor();
    await page.getByRole('button', { name: t('البدء من جديد', 'Start again') }).click();
    for (let i = 0; i < 5; i++) {
      await enter('short');
      await within.poll(() => page.locator('input[name="password"]').inputValue()).toBe('');
    }
    await page.getByText(t('محاولات كثيرة', 'Too many tries')).first().waitFor();
    within(await page.locator('button[type="submit"]').isDisabled()).toBe(true);
    await page.close();
  });

  test('two-step verification: a wrong code turns nothing on, and the recovery codes show once', async ({ expect: within }) => {
    const { page } = await stage.open('SecondFactorPattern', language);
    await page.getByRole('button', { name: t('بدء التفعيل', 'Turn it on') }).click();
    const type = async (code: string) => {
      await page.locator('.site-stage main input').first().focus();
      await page.keyboard.type(code);
    };
    await type('000000');
    await page.getByText(t('الرمز غير صحيح أو انتهت مدته', 'The code is wrong or too old')).first().waitFor();
    await type('123456');
    await page.locator('.pattern-codes').waitFor();
    const finish = page.getByRole('button', { name: t('إنهاء', 'Finish') });
    within(await finish.isDisabled()).toBe(true);
    await page.getByRole('checkbox').check();
    await finish.click();
    await page.getByRole('button', { name: t('رموز استرداد جديدة', 'New recovery codes') }).waitFor();
    within(await page.locator('.pattern-codes').count()).toBe(0);
    await page.close();
  });

  test('account: the other sessions can be ended, this one stays', async ({ expect: within }) => {
    const { page } = await stage.open('AccountPattern', language);
    await page.getByRole('tab').last().click();
    await page.getByRole('button', { name: t('إنهاء كل الجلسات الأخرى', 'End all other sessions') }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: t('إنهاء', 'End'), exact: true }).click();
    await within.poll(() => page.getByRole('tabpanel').locator('li').count()).toBe(1);
    within(await page.getByRole('tabpanel').innerText()).toContain(t('هذا الجهاز', 'This device'));
    await page.close();
  });

  test('report: it runs, shows its period with the result, and only then offers files', async ({ expect: within }) => {
    const { page } = await stage.open('ReportPattern', language);
    const files = page.getByRole('button', { name: t('تنزيل', 'Download'), exact: true });
    within(await files.isDisabled()).toBe(true);
    await page.getByRole('button', { name: t('تشغيل التقرير', 'Run the report') }).click();
    await page.getByRole('progressbar').waitFor();
    await page.getByText(t('التقرير جاهز', 'The report is ready')).first().waitFor();
    within(await page.getByRole('table', { name: t('المبيعات حسب الفرع', 'Sales by branch') }).first().getByRole('row').count()).toBe(4);
    within(await files.isEnabled()).toBe(true);
    await page.close();
  });

  test('dashboard editor: parts move, grow and go with the keyboard alone, and the focus is never lost', async ({ expect: within }) => {
    const { page } = await stage.open('DashboardEditorPattern', language);
    const order = () => page.locator('[data-part]').evaluateAll(found => found.map(one => (one as HTMLElement).dataset['part']));
    const at = () => page.evaluate(() => [document.activeElement?.closest<HTMLElement>('[data-part]')?.dataset['part'], (document.activeElement as HTMLElement).dataset['action']]);
    await page.locator('[data-part="sales"] [data-action="later"]').focus();
    await page.keyboard.press('Enter');
    within(await order()).toEqual(['orders', 'sales', 'best', 'latest']);
    within(await at()).toEqual(['sales', 'later']);
    await page.locator('[data-part="best"] [data-action="wider"]').focus();
    await page.keyboard.press('Enter');
    within(await page.locator('[data-part="best"]').getAttribute('data-size')).toBe('4');
    within(await at()).toEqual(['best', 'narrower']);
    await page.locator('[data-part="latest"] [data-action="remove"]').focus();
    await page.keyboard.press('Enter');
    within(await order()).toEqual(['orders', 'sales', 'best']);
    within(await at()).toEqual(['best', 'remove']);
    await page.keyboard.press('Control+s');
    await page.getByRole('button', { name: t('تعديل', 'Edit'), exact: true }).waitFor();
    await page.close();
  });

  test('jobs: a failed job tells why and can run again, and without the right the buttons are off', async ({ expect: within }) => {
    const { page } = await stage.open('JobsPattern', language);
    const why = page.getByText(t('لم يُعثر على ملف الأسعار', 'The file with the prices was not found'));
    await why.waitFor();
    await page.getByRole('button', { name: `${t('تشغيل الآن', 'Run now')}: ${t('استيراد الأسعار', 'Import of prices')}` }).click();
    await page.getByRole('progressbar').waitFor();
    await page.getByRole('progressbar').waitFor({ state: 'detached' });
    within(await why.count()).toBe(0);
    await stage.change(page, 'JobsPattern', language, 'haly', { state: 'denied' });
    within(await page.locator(`button[aria-label^="${t('تشغيل الآن', 'Run now')}"]:enabled, [role="switch"]:enabled`).count()).toBe(0);
    await page.close();
  });
});
