import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import esbuild from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Block, Content } from '../../src/Lozema.React/document-viewer/office/model';
import type * as Reading from '../../src/Lozema.React/document-viewer/open';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-27: files that Office libraries and LibreOffice wrote are read in a real browser, and the viewer shows what is in them. */
declare const reading: typeof Reading;

const FILES = path.join(ROOT, 'tests/documents');
let browser: Browser;
let site: Awaited<ReturnType<typeof serve>>;
let server: http.Server;
let page: Page;
let address: string;
beforeAll(async () => {
  browser = await launch();
  site = await serve(path.join(ROOT, 'docs/library/dist/site'));
  server = http.createServer((request, response) => {
    if (request.url === '/') response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>x</title>');
    /* Firefox asks for the icon of the page by itself. */
    else if (request.url === '/favicon.ico') response.writeHead(404).end();
    else response.writeHead(Number(request.url!.slice(1))).end('<h1>SqlException</h1>');
  });
  await new Promise<void>(done => { server.listen(0, '127.0.0.1', done); });
  address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/Lozema.React/document-viewer/open.ts')], bundle: true, write: false, format: 'iife', globalName: 'reading' });
  page = await browser.newPage();
  await page.goto(address);
  await page.addScriptTag({ content: outputFiles[0]!.text });
});
afterAll(async () => {
  await browser?.close();
  site?.close();
  server?.close();
});

/** What the reader says about a file: its content, or the problem. */
const read = (name: string, bytes: Buffer | string, maxSize = 1e7): Promise<Content | string> => page.evaluate(async ([file, data, limit]) => {
  const source = data.startsWith('http') ? data : new Blob([Uint8Array.from(atob(data), letter => letter.codePointAt(0)!)]);
  try {
    const opened = await reading.openDocument(source, reading.kindOf(file)!, file, limit, false, new AbortController().signal, () => {});
    return opened.view === 'content' ? opened.content : opened.view;
  } catch (error) {
    return (error as { problem?: string }).problem ?? String(error);
  }
}, [name, typeof bytes === 'string' ? bytes : bytes.toString('base64'), maxSize] as const);
const file = (name: string) => fs.readFileSync(path.join(FILES, name));
const wordsOf = (block: Block): string => (block.kind === 'paragraph' ? block.pieces.map(piece => (piece.kind === 'text' ? piece.text : `[${piece.kind}]`)).join('') : block.kind === 'page' ? '---' : block.rows.map(row => row.map(cell => `${cell.blocks.map(wordsOf).join('/')}:${cell.columns}x${cell.rows}`).join('|')).join('\n'));

describe.each(['', 'libreoffice/'])('files in "%s"', folder => {
  test('Word: headings, lists, a table with joined cells, a picture and a new page', async () => {
    const content = await read('word.docx', file(`${folder}word.docx`));
    if (typeof content === 'string' || content.kind !== 'word') throw new Error(JSON.stringify(content));
    const { blocks } = content;
    const at = (text: string) => blocks.find(block => block.kind === 'paragraph' && wordsOf(block) === text);
    expect(at('عقد التوريد')).toMatchObject({ level: 1 });
    expect(at('Terms')).toMatchObject({ level: 1 });
    const first = at('هذا العقد بين الشركة والمورد.');
    expect(first).toMatchObject({ isRtl: true });
    expect(first?.kind === 'paragraph' && first.pieces.find(piece => piece.kind === 'text' && piece.isBold)).toMatchObject({ text: 'الشركة' });
    expect(at('Delivery')).toMatchObject({ list: { depth: 0, number: 1 } });
    expect(at('Payment')).toMatchObject({ list: { depth: 0, number: 2 } });
    expect(at('Within 30 days')).toMatchObject({ list: { number: null } });
    expect(blocks.filter(block => block.kind === 'table').map(wordsOf)).toEqual(['Wide:2x1|C:1x1\nA2:1x1|:1x1|Tall:1x2\n:1x1|:1x1']);
    expect(at('[picture]')).toBeDefined();
    expect(at('End')).toMatchObject({ align: 'center' });
    expect(blocks.map(wordsOf).slice(-2)).toEqual(['---', 'Second page']);
  });

  test('Excel: values as their formats mean them, without the hidden sheet', async () => {
    const content = await read('excel.xlsx', file(`${folder}excel.xlsx`));
    if (typeof content === 'string' || content.kind !== 'sheets') throw new Error(JSON.stringify(content));
    expect(content.sheets.map(({ name, isRtl }) => [name, isRtl])).toEqual([['الأسعار', true], ['Second', false]]);
    const [head, chair, total, blank, last] = content.sheets[0]!.rows;
    expect(head![0]).toMatchObject({ value: { text: 'المنتج' }, isBold: true });
    expect(chair!.map(cell => cell.value)).toMatchObject([{ text: 'كرسي' }, { number: 1250.5, decimals: 2, isGrouped: true }, { has: 'date' }, { number: 0.15, isPercent: true }]);
    const day = (cell: typeof chair) => { const { value } = cell![2]!; return value && 'date' in value ? value.date : null; };
    expect(day(chair)!.toDateString()).toBe('Sat Dec 26 2026');
    /* A1 and B1 are one cell here, so the day is the second. */
    expect(total![0]).toMatchObject({ value: { text: 'إجمالي' }, columns: 2 });
    expect(total![1]!.value).toMatchObject({ has: 'both' });
    expect(total![2]!.value).toEqual({ text: 'TRUE' });
    expect(blank!.every(cell => cell.value === null)).toBe(true);
    expect(last![2]!.value).toEqual({ number: 12_345_678 });
  });

  test('PowerPoint: the title, the points and a table of each slide', async () => {
    const content = await read('powerpoint.pptx', file(`${folder}powerpoint.pptx`));
    if (typeof content === 'string' || content.kind !== 'slides') throw new Error(JSON.stringify(content));
    expect(content.slides.map(slide => slide.title)).toEqual(['خطة الإطلاق', 'Numbers']);
    expect(content.slides[0]!.blocks.map(wordsOf)).toEqual(['First', 'Below']);
    expect(content.slides[0]!.blocks[1]).toMatchObject({ list: { depth: 1 } });
    expect(content.slides[1]!.blocks.map(wordsOf).toSorted()).toEqual(['A:1x1|B:1x1', '[picture]']);
  });
});

/** One part in a packed file that says `size` about itself. */
const zipOf = (parts: Record<string, string | Buffer>) => {
  const zlib = process.getBuiltinModule('node:zlib');
  const [files, list]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [name, text] of Object.entries(parts)) {
    const packed = zlib.deflateRawSync(text);
    const [local, entry] = [Buffer.alloc(30), Buffer.alloc(46)];
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    files.push(local, Buffer.from(name), packed);
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(list.length / 2, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, ...list, end]);
};
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

test('a file that is made to do harm is only a damaged file', async () => {
  expect(await read('a.docx', Buffer.from('PK nothing'))).toBe('broken');
  expect(await read('a.docx', Buffer.alloc(0))).toBe('broken');
  expect(await read('a.docx', file('excel.xlsx'))).toBe('broken');
  expect(await read('a.docx', file('word.docx').subarray(0, 9000))).toBe('broken');
  /* 200 MB of nothing in 200 KB. */
  expect(await read('a.docx', zipOf({ 'word/document.xml': Buffer.alloc(2e8) }))).toBe('broken');
  expect(await read('a.docx', zipOf({ 'word/document.xml': `<!DOCTYPE a [<!ENTITY b "bbbb">]><w:document ${W}><w:body/></w:document>` }))).toBe('broken');
  expect(await read('a.docx', file('word.docx'), 1000)).toBe('tooLarge');
});

test('a link leads only to the web or to an address for letters, and what a review took out is gone', async () => {
  const relation = (id: string, target: string) => `<Relationship Id="${id}" Type="x" Target="${target}" TargetMode="External"/>`;
  const content = await read('a.docx', zipOf({
    'word/document.xml': `<w:document ${W}><w:body><w:p><w:hyperlink r:id="a"><w:r><w:t>good</w:t></w:r></w:hyperlink><w:hyperlink r:id="b"><w:r><w:t>bad</w:t></w:r></w:hyperlink><w:del><w:r><w:delText>out</w:delText><w:t>out</w:t></w:r></w:del><w:ins><w:r><w:t>&lt;img onerror=x&gt;</w:t></w:r></w:ins></w:p></w:body></w:document>`,
    'word/_rels/document.xml.rels': `<Relationships>${relation('a', 'https://lozema.com/')}${relation('b', 'javascript:alert(1)')}</Relationships>`,
  }));
  expect(content).toMatchObject({ blocks: [{ pieces: [{ text: 'good', link: 'https://lozema.com/' }, { text: 'bad' }, { text: '<img onerror=x>' }] }] });
  expect(JSON.stringify(content)).not.toContain('javascript');
});

test('text in Unicode and in the letters of an Arabic Windows, and tables of text', async () => {
  expect(await read('a.txt', Buffer.from('سلام'))).toEqual({ kind: 'text', text: 'سلام', isCut: false });
  expect(await read('a.txt', Buffer.from([0xd3, 0xe1, 0xc7, 0xe3]))).toMatchObject({ text: 'سلام' });
  expect(await read('a.txt', Buffer.from('\uFEFFسلام', 'utf16le'))).toMatchObject({ text: 'سلام' });
  expect(await read('a.txt', Buffer.alloc(600_000, 'م'))).toMatchObject({ isCut: true });
  const csv = await read('a.csv', Buffer.from('name;note\r\n"A; ""b""";"two\nlines"\r\nC;\r\n'));
  expect(typeof csv !== 'string' && csv.kind === 'sheets' && csv.sheets[0]!.rows.map(row => row.map(cell => (cell.value && 'text' in cell.value ? cell.value.text : null)))).toEqual([['name', 'note'], ['A; "b"', 'two\nlines'], ['C', null]]);
});

test('what the server answers is told by its number only', async () => {
  expect(await read('a.txt', `${address}403`)).toBe('denied');
  expect(await read('a.txt', `${address}404`)).toBe('gone');
  expect(await read('a.txt', `${address}500`)).toBe('refused');
  expect(await read('a.txt', 'http://127.0.0.1:1/')).toBe('noConnection');
});

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async (scene = '', options: Parameters<Browser['newPage']>[0] = {}) => {
    const shown = await browser.newPage({ viewport: { width: 1000, height: 800 }, reducedMotion: 'reduce', ...options });
    await shown.goto(`${site.url}/${lang}/stage/DocumentViewer.html#language=${lang}${scene && `&scene=${scene}`}`);
    await shown.locator('.lz-doc').first().waitFor();
    return shown;
  };

  test('a contract is read as a document, and grows with the zoom', async ({ expect: within }) => {
    const shown = await open();
    await shown.getByRole('heading', { name: t('عقد توريد أثاث', 'Furniture supply contract') }).waitFor();
    within(await shown.getByRole('listitem').count()).toBe(5);
    within(await shown.locator('.lz-doc-table tr').count()).toBe(3);
    const text = shown.locator('.lz-doc-page li').first();
    const size = async () => Number.parseFloat(await text.evaluate(one => getComputedStyle(one).fontSize));
    const before = await size();
    await shown.getByRole('button', { name: t('تكبير', 'Larger') }).click();
    await shown.getByRole('button', { name: t('تكبير', 'Larger') }).click();
    within(await size() / before).toBeCloseTo(1.5);
    await shown.close();
  });

  test('a price list goes from sheet to sheet, with its numbers as the reader writes them', async ({ expect: within }) => {
    const shown = await open('sheets');
    await shown.getByRole('cell', { name: '1,200.00' }).waitFor();
    await shown.getByRole('cell', { name: /^\P{N}*10/u }).waitFor();
    within(await shown.locator('.lz-doc-sheet').getAttribute('dir')).toBe(t('rtl', 'ltr'));
    await shown.getByRole('combobox', { name: t('الورقة', 'Sheet') }).selectOption({ label: t('الشحن', 'Shipping') });
    await shown.getByRole('cell', { name: t('جدة', 'Jeddah') }).waitFor();
    await shown.close();
  });

  test('a file that was lost on its way is asked for again', async ({ expect: within }) => {
    const shown = await open('error');
    await shown.getByText(t('لا يوجد اتصال بالخادم', 'There is no connection to the server')).waitFor();
    await shown.getByRole('button', { name: t('إعادة المحاولة', 'Try again') }).click();
    await shown.getByText(t('وصل الملف في المحاولة الثانية', 'The file came at the second try')).waitFor();
    within(await shown.locator('.lz-callout').count()).toBe(0);
    await shown.close();
  });

  test('a phone has no page that moves sideways', async ({ expect: within }) => {
    const shown = await open('', { viewport: { width: 360, height: 800 } });
    await shown.locator('.lz-doc-page').waitFor();
    within(await shown.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shown.close();
  });
});
