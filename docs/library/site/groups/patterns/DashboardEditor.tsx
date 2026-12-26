/** @jsxImportSource react */
import { announce, Button, CheckboxGroup, Dialog, EmptyState, IconButton, PageHeader, SaveBar, showToast } from '@lozema/react';
import { KpiTile, RankedList } from '@lozema/react/charts';
import { Card, ItemList } from '@lozema/react/content';
import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { allOrders } from './orders';
import { PageState, type PatternProps } from './PageState';
import { wait, type Both, type Words } from './words';

type PartId = 'sales' | 'orders' | 'late' | 'best' | 'latest';
interface Part { id: PartId; size: 1 | 2 | 4 }
const names: Record<PartId, Both> = { sales: ['المبيعات', 'Sales'], orders: ['الطلبات', 'Orders'], late: ['طلبات متأخرة', 'Late orders'], best: ['الأكثر مبيعًا', 'Best sellers'], latest: ['أحدث الطلبات', 'Latest orders'] };
const first: readonly Part[] = [{ id: 'sales', size: 1 }, { id: 'orders', size: 1 }, { id: 'best', size: 2 }, { id: 'latest', size: 4 }];
const wider = { 1: 2, 2: 4, 4: 4 } as const;
const narrower = { 1: 1, 2: 1, 4: 2 } as const;

const contentOf = (t: Words): Record<PartId, ReactNode> => ({
  sales: <KpiTile label={t(...names.sales)} value="18,450" change={0.12} />,
  orders: <KpiTile label={t(...names.orders)} value="23" change={0.04} />,
  late: <KpiTile label={t(...names.late)} value="2" better="down" change={-0.5} />,
  best: <Card title={t(...names.best)}><RankedList items={[{ id: '1', label: t('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'), value: 42 }, { id: '2', label: t('مكتب خشبي', 'Wooden desk'), value: 27 }]} /></Card>,
  latest: <Card title={t(...names.latest)}><ItemList items={allOrders.slice(0, 3).map(({ id, customer }) => ({ id, title: `${t('طلب', 'Order')} ${id}`, text: t(...customer) }))} /></Card>,
});

/** Everybody arranges a dashboard of their own. All of it works with buttons, dragging is only a shorter way. */
export function DashboardEditor({ t, state = 'ready' }: PatternProps) {
  const [saved, setSaved] = useState(state === 'empty' ? [] : first);
  const [parts, setParts] = useState(saved);
  const [isEditing, setEditing] = useState(true);
  const [isAdding, setAdding] = useState(false);
  const [chosen, setChosen] = useState<PartId[]>([]);
  const [isSaving, setSaving] = useState(false);
  const [moving, setMoving] = useState<PartId | null>(null);
  const board = useRef<HTMLUListElement>(null);
  const isDirty = JSON.stringify(parts) !== JSON.stringify(saved);
  const contents = contentOf(t);
  const free = (Object.keys(names) as PartId[]).filter(id => !parts.some(part => part.id === id));
  const focus = (id: string, action: string) => board.current?.querySelector<HTMLElement>(`[data-part="${id}"] [data-action="${action}"]:enabled`)?.focus();

  const place = (id: PartId, to: number) => {
    const from = parts.findIndex(part => part.id === id);
    if (to < 0 || to >= parts.length || from === to) return;
    const next = parts.toSpliced(from, 1).toSpliced(to, 0, parts[from]!);
    flushSync(() => setParts(next));
    announce(`${t(...names[id])}: ${t('المكان', 'place')} ${to + 1} ${t('من', 'of')} ${parts.length}`);
  };
  const move = (id: PartId, step: 1 | -1) => {
    const to = parts.findIndex(part => part.id === id) + step;
    place(id, to);
    /* At the end this button turns off, so the focus goes to the other one. */
    const isLast = to === (step > 0 ? parts.length - 1 : 0);
    focus(id, (step > 0) === isLast ? 'earlier' : 'later');
  };
  const resize = (id: PartId, size: Part['size']) => {
    flushSync(() => setParts(parts.map(part => (part.id === id ? { id, size } : part))));
    announce(`${t(...names[id])}: ${{ 1: t('ربع العرض', 'a quarter of the width'), 2: t('نصف العرض', 'half of the width'), 4: t('العرض كله', 'the whole width') }[size]}`);
    if (size === 4) focus(id, 'narrower');
    if (size === 1) focus(id, 'wider');
  };
  const remove = (id: PartId) => {
    const at = parts.findIndex(part => part.id === id);
    const next = parts.toSpliced(at, 1);
    flushSync(() => setParts(next));
    announce(`${t('أُزيل', 'Removed:')} ${t(...names[id])}`);
    const near = next[Math.min(at, next.length - 1)];
    if (near) focus(near.id, 'remove');
    else document.querySelector<HTMLElement>('[data-action="add"]')?.focus();
  };
  const save = async () => {
    setSaving(true);
    await wait();
    setSaving(false);
    setSaved(parts);
    setEditing(false);
    showToast(t('حُفظت لوحتك', 'Your dashboard is saved'));
  };
  const add = <Button icon="plus" data-action="add" disabled={!free.length} onClick={() => { setChosen([]); setAdding(true); }}>{t('إضافة جزء', 'Add a part')}</Button>;
  return (
    <>
      <PageHeader title={t('تعديل لوحة التحكم', 'Edit the dashboard')} actions={state !== 'ready' && state !== 'empty' ? undefined : isEditing ? <>{add}<Button onClick={() => { setParts(first); }}>{t('الترتيب الأصلي', 'First arrangement')}</Button></> : <Button icon="edit" onClick={() => setEditing(true)}>{t('تعديل', 'Edit')}</Button>} />
      <PageState t={t} state={state === 'empty' ? 'ready' : state} shape="card">
        <div className="pattern">
          {parts.length ? (
            <ul ref={board} className="pattern-board" aria-label={t('أجزاء اللوحة', 'Parts of the dashboard')}>
              {parts.map(({ id, size }, at) => (isEditing ? (
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dragging is a shorter way, the buttons do the same
                <li key={id} data-part={id} data-size={size} className={`pattern-part${moving === id ? ' pattern-part-moving' : ''}`} draggable
                  onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); setMoving(id); }}
                  onDragEnd={() => setMoving(null)} onDragOver={event => { if (moving) event.preventDefault(); }}
                  onDrop={event => { event.preventDefault(); if (moving) place(moving, at); setMoving(null); }}>
                  {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form fields, not for buttons */}
                  <div className="pattern-row" role="group" aria-label={t(...names[id])}>
                    <IconButton size="sm" icon="up" data-action="earlier" label={t('تقديم', 'Earlier')} disabled={at === 0} onClick={() => move(id, -1)} />
                    <IconButton size="sm" icon="down" data-action="later" label={t('تأخير', 'Later')} disabled={at === parts.length - 1} onClick={() => move(id, 1)} />
                    <Button size="sm" variant="quiet" data-action="narrower" disabled={size === 1} onClick={() => resize(id, narrower[size])}>{t('أضيق', 'Narrower')}</Button>
                    <Button size="sm" variant="quiet" data-action="wider" disabled={size === 4} onClick={() => resize(id, wider[size])}>{t('أعرض', 'Wider')}</Button>
                    <IconButton size="sm" icon="trash" data-action="remove" label={t('إزالة', 'Remove')} onClick={() => remove(id)} />
                  </div>
                  {contents[id]}
                </li>
              ) : <li key={id} data-size={size}>{contents[id]}</li>))}
            </ul>
          ) : <EmptyState kind="noData" title={t('اللوحة فارغة', 'The dashboard is empty')} text={t('أضف الأجزاء التي تريد أن تراها أولًا.', 'Add the parts that you want to see first.')} />}
          <SaveBar dirty={isDirty} saving={isSaving} onSave={save} onDiscard={() => setParts(saved)} />
        </div>
      </PageState>
      <Dialog open={isAdding} size="sm" title={t('إضافة جزء', 'Add a part')} onClose={() => setAdding(false)} onSubmit={() => { setParts([...parts, ...chosen.map(id => ({ id, size: 2 as const }))]); setAdding(false); }} footer={<Button type="submit" variant="main" disabled={!chosen.length}>{t('إضافة', 'Add')}</Button>}>
        <CheckboxGroup value={chosen} onChange={setChosen} items={free.map(value => ({ value, text: t(...names[value]) }))} />
      </Dialog>
    </>
  );
}
