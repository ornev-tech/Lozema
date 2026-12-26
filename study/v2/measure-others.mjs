/* The same small page built with each free system and measured in the same way: what a browser loads, and what axe-core finds in Arabic.
   The packages are no part of the project: npm install them in a folder of their own, then
   node study/v2/measure-others.mjs <folder>   prints the figures that stand in external.mjs.
   The folder needs react@19 react-dom@19 antd@6.7.4 @carbon/react@1.123.0 @fluentui/react-components@9.75.3 @ui5/webcomponents@2.29.0
   The page: a labelled text field, a checkbox, a choice of three, two tabs, a date field, a table of three rows, a button and the window that it opens. Each is written as the system documents it. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import esbuild from 'esbuild';
import { chromium } from 'playwright';

const ROOT = path.join(import.meta.dirname, '../..'), folder = process.argv[2];
if (!folder) throw new Error('Name the folder with the packages');
const COMMON = `import { useState } from 'react'; import { createRoot } from 'react-dom/client';
const T = { name: 'اسم العميل', active: 'نشط', city: 'المدينة', cities: ['عمّان', 'القاهرة', 'الرياض'], tabs: ['البيانات', 'العناوين'], date: 'تاريخ التسجيل', save: 'حفظ', ask: 'حفظ التغييرات؟', close: 'إغلاق', number: 'الرقم', table: 'الطلبات', rows: [['1', 'عمّان'], ['2', 'القاهرة'], ['3', 'الرياض']] };
const show = node => createRoot(document.getElementById('root')).render(node);\n`;
const PAGES = {
  Lozema: `import { Field, TextInput, Checkbox, Select, Tabs, DatePicker, Button, Dialog } from '@lozema/react'; import { SimpleTable } from '@lozema/react/simple-table';
function Page() { const [open, setOpen] = useState(false), [name, setName] = useState(''), [on, setOn] = useState(false), [city, setCity] = useState(T.cities[0]), [tab, setTab] = useState('a'), [day, setDay] = useState(null);
  return <main><h1>{T.table}</h1><Field label={T.name}><TextInput value={name} onChange={setName} /></Field><Checkbox label={T.active} checked={on} onChange={setOn} />
  <Field label={T.city}><Select value={city} onChange={setCity} items={T.cities.map(text => ({ value: text, text }))} /></Field><Tabs label={T.table} selected={tab} onSelect={setTab} items={[{ id: 'a', label: T.tabs[0], content: T.tabs[0] }, { id: 'b', label: T.tabs[1], content: T.tabs[1] }]} />
  <Field label={T.date}><DatePicker value={day} onChange={setDay} /></Field><SimpleTable label={T.table} rows={T.rows} rowId={row => row[0]} rowName={row => row[1]} columns={[{ id: 'n', title: T.number, cell: row => row[0] }, { id: 'c', title: T.city, cell: row => row[1] }]} />
  <Button onClick={() => setOpen(true)}>{T.save}</Button><Dialog open={open} title={T.ask} onClose={() => setOpen(false)}>{T.ask}</Dialog></main>; }
show(<Page />);`,
  'Ant Design': `import { ConfigProvider, Form, Input, Checkbox, Select, Tabs, DatePicker, Table, Button, Modal } from 'antd'; import ar from 'antd/locale/ar_EG';
function Page() { const [open, setOpen] = useState(false); return <main><h1>{T.table}</h1><Form layout="vertical"><Form.Item label={T.name} name="name"><Input /></Form.Item><Form.Item name="on" valuePropName="checked"><Checkbox>{T.active}</Checkbox></Form.Item>
  <Form.Item label={T.city} name="city"><Select options={T.cities.map(text => ({ value: text, label: text }))} /></Form.Item><Form.Item label={T.date} name="date"><DatePicker /></Form.Item></Form>
  <Tabs items={T.tabs.map(text => ({ key: text, label: text, children: text }))} /><Table rowKey="0" pagination={false} dataSource={T.rows} columns={[{ title: T.number, dataIndex: 0 }, { title: T.city, dataIndex: 1 }]} />
  <Button type="primary" onClick={() => setOpen(true)}>{T.save}</Button><Modal title={T.ask} open={open} onCancel={() => setOpen(false)}>{T.ask}</Modal></main>; }
show(<ConfigProvider direction="rtl" locale={ar}><Page /></ConfigProvider>);`,
  'IBM Carbon': `import { TextInput, Checkbox, Dropdown, Tabs, TabList, Tab, TabPanels, TabPanel, DatePicker, DatePickerInput, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Button, Modal } from '@carbon/react'; import '@carbon/styles/css/styles.min.css';
function Page() { const [open, setOpen] = useState(false); return <main><h1>{T.table}</h1><TextInput id="name" labelText={T.name} /><Checkbox id="on" labelText={T.active} />
  <Dropdown id="city" titleText={T.city} label={T.city} items={T.cities} /><Tabs><TabList aria-label={T.table}>{T.tabs.map(text => <Tab key={text}>{text}</Tab>)}</TabList><TabPanels>{T.tabs.map(text => <TabPanel key={text}>{text}</TabPanel>)}</TabPanels></Tabs>
  <DatePicker datePickerType="single"><DatePickerInput id="date" labelText={T.date} /></DatePicker><Table aria-label={T.table}><TableHead><TableRow><TableHeader>{T.number}</TableHeader><TableHeader>{T.city}</TableHeader></TableRow></TableHead><TableBody>{T.rows.map(row => <TableRow key={row[0]}>{row.map(text => <TableCell key={text}>{text}</TableCell>)}</TableRow>)}</TableBody></Table>
  <Button onClick={() => setOpen(true)}>{T.save}</Button><Modal open={open} onRequestClose={() => setOpen(false)} modalHeading={T.ask} primaryButtonText={T.save} secondaryButtonText={T.close}>{T.ask}</Modal></main>; }
show(<Page />);`,
  'Microsoft Fluent UI': `import { FluentProvider, webLightTheme, Field, Input, Checkbox, Dropdown, Option, TabList, Tab, Table, TableHeader, TableRow, TableHeaderCell, TableBody, TableCell, Button, Dialog, DialogTrigger, DialogSurface, DialogBody, DialogTitle, DialogContent, DialogActions } from '@fluentui/react-components';
function Page() { const [tab, setTab] = useState('0'); return <main><h1>{T.table}</h1><Field label={T.name}><Input /></Field><Checkbox label={T.active} /><Field label={T.city}><Dropdown>{T.cities.map(text => <Option key={text}>{text}</Option>)}</Dropdown></Field>
  <TabList aria-label={T.table} selectedValue={tab} onTabSelect={(_, given) => setTab(given.value)}>{T.tabs.map((text, at) => <Tab key={text} value={String(at)}>{text}</Tab>)}</TabList><Field label={T.date}><Input type="date" /></Field>
  <Table aria-label={T.table}><TableHeader><TableRow><TableHeaderCell>{T.number}</TableHeaderCell><TableHeaderCell>{T.city}</TableHeaderCell></TableRow></TableHeader><TableBody>{T.rows.map(row => <TableRow key={row[0]}>{row.map(text => <TableCell key={text}>{text}</TableCell>)}</TableRow>)}</TableBody></Table>
  <Dialog><DialogTrigger disableButtonEnhancement><Button appearance="primary">{T.save}</Button></DialogTrigger><DialogSurface><DialogBody><DialogTitle>{T.ask}</DialogTitle><DialogContent>{T.ask}</DialogContent><DialogActions><DialogTrigger disableButtonEnhancement><Button>{T.close}</Button></DialogTrigger></DialogActions></DialogBody></DialogSurface></Dialog></main>; }
show(<FluentProvider theme={webLightTheme} dir="rtl"><Page /></FluentProvider>);`,
  'SAP Fiori': `import '@ui5/webcomponents/dist/Assets.js'; ${['Label', 'Input', 'CheckBox', 'Select', 'Option', 'TabContainer', 'Tab', 'DatePicker', 'Table', 'TableHeaderRow', 'TableHeaderCell', 'TableRow', 'TableCell', 'Button', 'Dialog'].map(name => `import '@ui5/webcomponents/dist/${name}.js';`).join(' ')}
function Page() { const [open, setOpen] = useState(false); return <main><h1>{T.table}</h1><ui5-label for="name" show-colon>{T.name}</ui5-label><ui5-input id="name" /><ui5-checkbox text={T.active} /><ui5-label for="city">{T.city}</ui5-label><ui5-select id="city">{T.cities.map(text => <ui5-option key={text}>{text}</ui5-option>)}</ui5-select>
  <ui5-tabcontainer>{T.tabs.map(text => <ui5-tab key={text} text={text}>{text}</ui5-tab>)}</ui5-tabcontainer><ui5-label for="date">{T.date}</ui5-label><ui5-date-picker id="date" /><ui5-table accessible-name={T.table}><ui5-table-header-row slot="headerRow"><ui5-table-header-cell>{T.number}</ui5-table-header-cell><ui5-table-header-cell>{T.city}</ui5-table-header-cell></ui5-table-header-row>{T.rows.map(row => <ui5-table-row key={row[0]}>{row.map(text => <ui5-table-cell key={text}>{text}</ui5-table-cell>)}</ui5-table-row>)}</ui5-table>
  <ui5-button design="Emphasized" onClick={() => setOpen(true)}>{T.save}</ui5-button><ui5-dialog open={open} header-text={T.ask}>{T.ask}</ui5-dialog></main>; }
show(<Page />);`,
};

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8'), browser = await chromium.launch();
const small = text => zlib.gzipSync(text).length;
for (const [name, code] of Object.entries(PAGES)) {
  const own = name === 'Lozema';
  const built = await esbuild.build({ stdin: { contents: COMMON + code, loader: 'jsx', resolveDir: own ? path.join(ROOT, 'examples/Lozema.Admin') : folder }, bundle: true, minify: true, write: false, outdir: '/out', format: 'esm', target: 'es2022', jsx: 'automatic', charset: 'utf8', define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [path.join(folder, 'node_modules')], loader: { '.woff2': 'empty', '.woff': 'empty', '.json': 'json' }, external: ['*.woff2', '*.woff'], splitting: true, chunkNames: 'part-[hash]', logLevel: 'error' });
  const files = new Map(built.outputFiles.map(file => [path.basename(file.path), file.text]));
  let css = [...files].filter(([file]) => file.endsWith('.css')).map(([, text]) => text).join('\n');
  if (own) css = ['core', 'simple-table'].map(part => fs.readFileSync(path.join(ROOT, `src/Lozema.Core/dist/lozema-${part}.css`), 'utf8')).join('\n');
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), faults = [], sent = new Set();
  page.on('pageerror', error => faults.push(error.message.slice(0, 200)));
  await page.route('http://page.local/**', route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: 'text/html', body: `<!DOCTYPE html><html lang="ar" dir="rtl" data-theme="light"><head><meta charset="utf-8"><title>${name}</title><link rel="stylesheet" href="/page.css"></head><body><div id="root"></div><script type="module" src="/stdin.js"></script></body></html>` });
    if (file === 'page.css') return route.fulfill({ contentType: 'text/css', body: css });
    if (!files.has(file)) return route.fulfill({ status: 404, body: '' });
    sent.add(file);
    return route.fulfill({ contentType: 'text/javascript', body: files.get(file) });
  });
  await page.goto('http://page.local/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.addScriptTag({ content: axe });
  const check = () => page.evaluate(() => globalThis.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then(found => found.violations.map(one => `${one.id}: ${one.nodes.length}`)));
  const start = await check(), js = [...sent].reduce((sum, file) => sum + small(files.get(file)), 0);
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name.replaceAll(' ', '-')}.png` });
  await page.getByRole('button', { name: 'حفظ', exact: true }).first().click();
  await page.waitForTimeout(700);
  console.log(JSON.stringify({ name, js, css: small(css), start, dialog: await check(), faults }));
  await page.close();
}
await browser.close();
