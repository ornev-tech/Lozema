/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import { Button, MenuButton, showToast, Toasts, useReader, type MenuEntry } from '@lozema/react';
import { ChosenBar, ChosenProblems, ColumnChooser, ExportButton, ExportDialog, RowMenu, ViewSwitch, type ChooserColumn, type ChosenProblem, type ExportChoice, type ListView } from '@lozema/react/grid-panels';
import { SimpleTable, type TableColumn } from '@lozema/react/simple-table';
import { useState } from 'react';
import type { Example } from './main';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../src/Lozema.Core/components/grid-panels/grid-panels.css';

type Words = Parameters<Example>[0];
interface Product { id: string; name: string; code: string; price: number; stock: number }
const Money = ({ value }: { value: number }) => <bdi className="lz-num">{formatMoney(value, 'EGP', useReader())}</bdi>;
const TOTAL = 42;
const productsOf = (t: Words): Product[] => [t('مصباح مكتب', 'Desk lamp'), t('كرسي قابل للطي', 'Folding chair'), t('رف خشبي', 'Wooden shelf'), t('سجادة', 'Carpet'), t('طاولة جانبية', 'Side table')].map((name, i) => ({ id: String(i + 1), name, code: `LZ-${i + 101}`, price: 120 + i * 85, stock: i * 7 }));
const columnsOf = (t: Words): TableColumn<Product>[] => [
  { id: 'name', title: t('المنتج', 'Product'), cell: one => <bdi>{one.name}</bdi>, value: one => one.name, sortable: true },
  { id: 'code', title: t('الرمز', 'Code'), cell: one => <bdi className="lz-num">{one.code}</bdi> },
  { id: 'price', title: t('السعر', 'Price'), cell: one => <Money value={one.price} />, number: true, value: one => one.price, sortable: true },
  { id: 'stock', title: t('المخزون', 'Stock'), cell: one => <bdi className="lz-num">{one.stock}</bdi>, number: true },
];
const usual = (t: Words): ChooserColumn[] => columnsOf(t).map(({ id, title }) => ({ id, title, isShown: id !== 'stock', isFixed: id === 'name' }));
const wait = (time: number) => new Promise(done => setTimeout(done, time));

function List({ t }: { t: Words }) {
  const [products, setProducts] = useState(() => productsOf(t));
  const [columns, setColumns] = useState(() => usual(t));
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});
  const [view, setView] = useState<ListView>('table');
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [isAll, setAll] = useState(false);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [problems, setProblems] = useState<ChosenProblem[]>([]);
  const [menu, setMenu] = useState<{ product: Product; at: { x: number; y: number }; from: HTMLElement } | null>(null);
  const [made, setMade] = useState<ExportChoice | null>(null);
  const all = columnsOf(t);
  const shown = columns.filter(one => one.isShown);
  const none = () => { setChosen(new Set()); setAll(false); };
  /* One by one, and the third product is refused. */
  const hide = async () => {
    const wanted = products.filter(one => chosen.has(one.id));
    for (let done = 0; done < wanted.length; done += 1) {
      setProgress({ done, of: wanted.length });
      await wait(120);
    }
    setProgress(null);
    setProblems(wanted.filter(one => one.id === '3').map(one => ({ id: one.id, name: one.name, message: t('عليه طلبات مفتوحة.', 'It has open orders.') })));
    none();
  };
  const actionsOf = (product: Product): MenuEntry[] => [
    { text: t('نسخ الرمز', 'Copy the code'), icon: 'copy', onSelect: () => showToast(product.code) },
    { text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => setProducts(now => now.filter(one => one.id !== product.id)) },
  ];
  return (
    <>
      <h1>{t('المنتجات', 'Products')}</h1>
      <div className="lib-row">
        <ColumnChooser columns={columns} onChange={setColumns} onUsual={() => { setColumns(usual(t)); setWidths({}); }}
          onWidth={(id, step) => { const next = Math.max(60, (widths[id] ?? 160) + step * 20); setWidths({ ...widths, [id]: next }); return next; }} />
        <ViewSwitch value={view} onChange={setView} />
        <ExportButton props={() => ({
          rows: { chosen: chosen.size, page: products.length, all: TOTAL }, columns: all, shown: shown.map(one => one.id), canTotal: true,
          onExport: async (choice, signal) => { await wait(250); if (signal.aborted) return; if (choice.format === 'csv') throw new Error(t('الخادم لا يرد.', 'The server does not answer.')); setMade(choice); },
        })} />
      </div>
      <ChosenBar count={isAll ? TOTAL : chosen.size} scope={isAll ? 'all' : 'page'} total={TOTAL} onAll={() => setAll(true)} onNone={none} progress={progress}>
        <Button onClick={hide}>{t('إخفاء من المتجر', 'Hide from the shop')}</Button>
        <MenuButton label={t('تغيير الحالة', 'Change status')} items={[{ text: t('نشط', 'Active') }, { text: t('مسودة', 'Draft') }]} />
      </ChosenBar>
      <ChosenProblems problems={problems} onClose={() => setProblems([])} />
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the menu key of the keyboard makes the same event */}
      <div onContextMenu={event => {
        const row = (event.target as Element).closest<HTMLElement>('[data-row]');
        const product = products.find(one => one.id === row?.dataset['row']);
        if (!product) return;
        event.preventDefault();
        setMenu({ product, at: { x: event.clientX, y: event.clientY }, from: event.target as HTMLElement });
      }}>
        <SimpleTable label={t('المنتجات', 'Products')} columns={shown.map(one => all.find(({ id }) => id === one.id)!)} rows={products} rowId={one => one.id} rowName={one => one.name} selected={chosen} onSelect={next => { setChosen(next); setAll(false); }} view={view === 'cards' ? 'cards' : 'auto'} rowMenu={actionsOf} pinFirst={Boolean(shown[0]?.isPinned)} />
      </div>
      {menu ? <RowMenu label={t(`إجراءات ${menu.product.name}`, `Actions of ${menu.product.name}`)} items={actionsOf(menu.product)} at={menu.at} onClose={isDone => { setMenu(null); if (isDone) menu.from.closest<HTMLElement>('button, a, input')?.focus(); }} /> : null}
      <output data-made={made ? JSON.stringify(made) : ''} data-columns={columns.map(one => `${one.id}${one.isShown ? '' : '-'}${one.isPinned === 'end' ? '>' : one.isPinned ? '+' : ''}`).join(' ')} data-widths={JSON.stringify(widths)} />
      <Toasts />
    </>
  );
}
export const gridPanels: Example = t => <List t={t} />;

/** The dialog with more rows than a file can hold. */
export const gridPanelsExport: Example = t => (
  <>
    <h1>{t('المنتجات', 'Products')}</h1>
    <Button>{t('تصدير', 'Export')}</Button>
    <ExportDialog open rows={{ chosen: 0, page: 100, all: 31_250 }} most={20_000} columns={columnsOf(t)} shown={['name', 'price']} canTotal onExport={() => wait(1000)} onClose={() => {}} />
  </>
);
