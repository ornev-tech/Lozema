import { describe, expect, test } from 'vitest';
import cases from './cases.json' with { type: 'json' };
import { compareTexts, formatAgo, formatCount, formatDate, formatDateTime, formatHijri, formatLongDate, formatMoney, formatNumber, formatPercent, formatTime, initials, type CountForms, type Reader } from './format';
import { normalize, parseNumber, plainText, withoutDirectionMarks } from './normalize';
import { matches, pieces, search } from './search';

const ar: Reader = { language: 'ar' };
const en: Reader = { language: 'en' };

describe('the shared list', () => {
  test.each(cases.normalize as [string, string][])('"%s" is searched as "%s"', (text, plain) => expect(normalize(text)).toBe(plain));
  test('equal and different words', () => {
    for (const [a, b] of cases.equal) expect(normalize(a!)).toBe(normalize(b!));
    for (const [a, b] of cases.different) expect(normalize(a!)).not.toBe(normalize(b!));
  });
  test('the rows of a long list do not push out the texts that every key press reads again', () => {
    const kept = plainText('الطلبات');
    for (let row = 0; row < 5000; row += 1) normalize(`LZ-${row}`);
    expect(plainText('الطلبات')).toBe(kept);
  });
  test('typed numbers', () => expect(cases.numbers.map(([text]) => parseNumber(text as string))).toEqual(cases.numbers.map(([, value]) => value)));
  test('order of names', () => expect(cases.sorted.toReversed().toSorted(compareTexts('ar'))).toEqual(cases.sorted));
  test('six plural forms', () => {
    const forms: CountForms = { ar: { zero: 'لا توجد طلبات', one: 'طلب واحد', two: 'طلبان', few: '# طلبات', many: '# طلبًا', other: '# طلب' }, en: { one: '# order', other: '# orders' } };
    for (const [count, text] of Object.entries(cases.orders)) expect(formatCount(Number(count), forms, ar)).toBe(text);
    expect([0, 1, 2].map(n => formatCount(n, forms, en))).toEqual(['0 orders', '1 order', '2 orders']);
  });
  test('a word starts after the article, not inside', () => {
    const inside = { title: 'xx' };
    for (const [term, title, starts] of cases.starts as [string, string, boolean][]) {
      /* next to a title that starts with the term, a match inside a word is left out */
      const found = search([{ title }, { title: term }, inside], term).map(x => x.title);
      expect(found.includes(title), `${term} in ${title}`).toBe(starts);
      expect(search([{ title }], term), `${term} alone`).toHaveLength(1);
    }
  });
});

/* The index of the approved preview: pages, a user, a customer, products and an order, in both languages. */
const pages = [
  { id: 'dashboard', ar: 'لوحة المعلومات', en: 'Dashboard', also: 'الرئيسية لوحة التحكم نظرة عامة home overview' },
  { id: 'products', ar: 'المنتجات', en: 'Products', also: 'الأصناف السلع البضائع المخزون items catalog inventory stock' },
  { id: 'orders', ar: 'الطلبات', en: 'Orders', also: 'المبيعات الفواتير sales invoices' },
  { id: 'users', ar: 'المستخدمون والأدوار', en: 'Users and roles', also: 'الحسابات الصلاحيات الموظفون accounts permissions members staff admin administrator مدير' },
  { id: 'audit', ar: 'سجل التغييرات', en: 'Audit log', also: 'سجل التدقيق سجل الأحداث سجل المراجعة سجل النشاط audit trail activity history events' },
  { id: 'preferences', ar: 'الإعدادات', en: 'Settings', also: 'الضبط التفضيلات configuration preferences options' },
  { id: 'noura', ar: 'نورة الراشد', en: 'Noura Al-Rashed', detail: 'مدير النظام', also: 'noura@example.com Administrator' },
  { id: 'waha', ar: 'مؤسسة الواحة', en: 'Al Waha Establishment' },
  { id: 'chair', ar: 'كرسي مكتب متحرك', en: 'Swivel chair', detail: 'FU-1007', also: 'أثاث مكتبي Office furniture' },
  { id: '10760', ar: 'طلب 10760', en: 'Order 10760', detail: 'مركز المدى للتدريب', also: 'Al Mada Training Center' },
];
const queries: Record<string, string> = {
  users: 'users', products: 'products', orders: 'orders', 'audit log': 'audit', settings: 'preferences', dashboard: 'dashboard', admin: 'users',
  المستخدمون: 'users', مستخدم: 'users', المنتجات: 'products', منتجات: 'products', الطلبات: 'orders', 'سجل التدقيق': 'audit', 'سجل التغييرات': 'audit', الإعدادات: 'preferences', اعدادات: 'preferences', 'لوحة المعلومات': 'dashboard',
};

describe('search', () => {
  const index = (language: 'ar' | 'en') => pages.map(({ id, detail, also, ...title }) => ({ id, title: title[language], other: title[language === 'ar' ? 'en' : 'ar'], ...(detail && { detail }), ...(also && { also }) }));
  test('34 queries in Arabic and English find their page in both interfaces, and show why', () => {
    let count = 0;
    for (const language of ['ar', 'en'] as const)
      for (const [query, id] of Object.entries(queries)) {
        const hit = search(index(language), query).slice(0, 5).find(x => x.id === id);
        expect(hit, `${query}, ${language}`).toBeDefined();
        expect([hit!.title, hit!.other, hit!.also ?? ''].some(t => pieces(t, query).some(p => p.found)), `${query}, ${language}, marked`).toBe(true);
        count++;
      }
    expect(count).toBe(34);
  });
  test.each([['noura', 'noura'], ['نوره', 'noura'], ['Al Waha', 'waha'], ['الواحه', 'waha'], ['١٠٧٦٠', '10760'], ['chair', 'chair'], ['كرسى', 'chair'], ['fu-1007', 'chair']])('%s', (query, id) =>
    expect([search(index('ar'), query)[0]?.id, search(index('en'), query)[0]?.id]).toEqual([id, id]),
  );
  test('what is written as typed comes first', () => {
    expect(search([{ title: 'على' }, { title: 'علي' }], 'علي').map(x => x.title)).toEqual(['علي', 'على']);
    expect(search([{ title: 'على' }, { title: 'علي' }], 'على').map(x => x.title)).toEqual(['على', 'علي']);
  });
  test('every word must match, and an empty query finds nothing', () => {
    expect(search(index('ar'), 'نورة zzz')).toEqual([]);
    expect(search(index('ar'), '  ')).toEqual([]);
  });
  test('the search box of a list', () => {
    expect([matches('noura ١٠٧', 'طلب 10760', 'Noura'), matches('', 'x'), matches('zz', 'x', null, undefined)]).toEqual([true, true, false]);
  });
});

describe('marking', () => {
  const show = (text: string, query: string) => pieces(text, query).map(p => (p.found ? `[${p.text}]` : p.text)).join('');
  test.each([
    ['المنتجات', 'منتج', 'ال[منتج]ات'],
    ['مُحَمَّد علي', 'محمد', '[مُحَمَّد] علي'],
    ['Order 10760', '١٠٧', 'Order [107]60'],
    ['ﻻعب', 'لا', '[ﻻ]عب'],
    ['a <b> & "c"', 'b', 'a <[b]> & "c"'],
    ['نص', 'zz', 'نص'],
    ['', 'a', ''],
  ])('%s, %s', (text, query, shown) => {
    expect(show(text, query)).toBe(shown);
    expect(pieces(text, query).map(p => p.text).join('')).toBe(text);
  });
});

describe('numbers, money and dates', () => {
  const time = '2026-12-22T10:30';
  test('digits are Latin unless Arabic ones are chosen, and never change in English', () => {
    expect([formatNumber(1234.5, ar), formatNumber(1234.5, { language: 'ar', digits: 'arab' }), formatNumber(1234.5, { language: 'en', digits: 'arab' })]).toEqual(['1,234.5', '١٬٢٣٤٫٥', '1,234.5']);
    expect(formatPercent(0.256, en)).toBe('25.6%');
  });
  test('decimals follow the currency', () => {
    expect([withoutDirectionMarks(formatMoney(1250, 'SAR', ar)), formatMoney(1250, 'SAR', en)]).toEqual(['1,250.00 ر.س', '1,250.00 SAR']);
    expect([formatMoney(1.234, 'KWD', en), withoutDirectionMarks(formatMoney(1.234, 'KWD', ar)), formatMoney(500, 'JPY', en)]).toEqual(['1.234 KWD', '1.234 د.ك', '500 JPY']);
  });
  test('Gregorian dates, a date with its time, and Hijri as a second date', () => {
    expect([formatDate(time, ar), formatTime(time, ar), formatDateTime(time, en), formatTime('2026-12-22T00:05', en)]).toEqual(['22/12/2026', '10:30', '22/12/2026 10:30', '00:05']);
    expect([formatLongDate('2026-12-22', ar), formatLongDate('2026-12-22', en)]).toEqual(['22 ديسمبر 2026', '22 December 2026']);
    expect([formatHijri('2026-12-22', ar), formatHijri('2026-12-22', en)]).toEqual(['13 رجب 1448 هـ', '13 Rajab 1448 AH']);
  });
  test('time that has passed', () => {
    const ago = (value: string, reader = ar) => formatAgo(value, '2026-12-22T12:00', reader);
    expect([ago('2026-12-22T11:55'), ago('2026-12-22T09:00'), ago('2026-12-21T09:00'), ago('2026-12-01T09:00')]).toEqual(['قبل 5 دقائق', 'قبل 3 ساعات', 'أمس', '1 ديسمبر 2026']);
    expect(ago('2026-12-22T11:55', en)).toBe('5 minutes ago');
  });
});

test('a value is stored without hidden direction marks, and its vowels stay', () => expect(withoutDirectionMarks('\u200fمُحَمَّد\u202c')).toBe('مُحَمَّد'));
test('initials skip the article', () => expect([initials('شركة النور للتجارة'), initials('Noura Ali'), initials('')]).toEqual(['ش ن', 'N A', '']));

test('the item whose whole name was typed comes before one that only starts with it', () => {
  const items = [{ title: 'النافذة الصغيرة' }, { title: 'النافذة' }];
  expect(search(items, 'النافذة').map(item => item.title)).toEqual(['النافذة', 'النافذة الصغيرة']);
});
