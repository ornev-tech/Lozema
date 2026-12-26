/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import { Badge, Button, EmptyState, Toasts, useReader } from '@lozema/react';
import { Kanban, moveItem, type KanbanColumn, type KanbanSpot } from '@lozema/react/kanban';
import { useState } from 'react';
import type { Example } from './main';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../src/Lozema.Core/components/kanban/kanban.css';

type Words = Parameters<Example>[0];

/* Supplier orders: a board of the library knows nothing of tasks. */
interface Supply { id: string; name: string; stage: string; buyer: string; amount: number; isUrgent?: boolean }
const idOf = (one: Supply) => one.id;
const nameOf = (one: Supply) => one.name;
const placeOf = (one: Supply) => ({ column: one.stage, lane: one.buyer });
const number = (one: Supply) => <bdi className="lz-num">{one.id}</bdi>;
function Amount({ value }: { value: number }) {
  return <p className="lz-num">{formatMoney(value, 'EGP', useReader())}</p>;
}
const amount = (one: Supply) => <><Amount value={one.amount} />{one.isUrgent ? <Badge tone="danger" icon="stop">!</Badge> : null}</>;

const suppliesOf = (t: Words): Supply[] => [
  { id: 'PO-101', name: t('أقمشة قطنية', 'Cotton fabric'), stage: 'draft', buyer: 'sara', amount: 12_500 },
  { id: 'PO-102', name: t('أزرار معدنية', 'Metal buttons'), stage: 'draft', buyer: 'omar', amount: 900 },
  { id: 'PO-103', name: t('علب شحن', 'Shipping boxes'), stage: 'draft', buyer: 'sara', amount: 3200, isUrgent: true },
  { id: 'PO-104', name: 'Haly Red labels', stage: 'sent', buyer: 'omar', amount: 450 },
  { id: 'PO-105', name: t('خيوط ملونة', 'Colored thread'), stage: 'sent', buyer: 'sara', amount: 700 },
  { id: 'PO-106', name: t('سحّابات', 'Zippers'), stage: 'received', buyer: 'omar', amount: 1100 },
];
const columnsOf = (t: Words): KanbanColumn[] => [
  { id: 'draft', title: t('مسودة', 'Draft') },
  { id: 'sent', title: t('أُرسلت', 'Sent'), tone: 'info', limit: 3 },
  { id: 'check', title: t('فحص', 'Inspection'), tone: 'warning', limit: 1, isStrict: true },
  { id: 'received', title: t('استُلمت', 'Received'), tone: 'success' },
];
const lanesOf = (t: Words) => [{ id: 'sara', title: t('سارة', 'Sara') }, { id: 'omar', title: t('عمر', 'Omar') }];
/** What was received stays received. */
const mayGo = (one: Supply, to: KanbanSpot) => one.stage !== 'received' || to.column === 'received';

function Board({ t, hasLanes = false }: { t: Words; hasLanes?: boolean }) {
  const [supplies, setSupplies] = useState(() => suppliesOf(t));
  const [opened, setOpened] = useState('');
  const [moved, setMoved] = useState('');
  const [hidden, setHidden] = useState(4);
  const add = (name: string, { column, lane }: KanbanSpot) => {
    setSupplies(now => [{ id: `PO-${200 + now.length}`, name, stage: column, buyer: lane || 'sara', amount: 0 }, ...now]);
    return true;
  };
  /* Four older orders of the last column come when they are asked for. */
  const more = async () => {
    await new Promise(done => setTimeout(done, 200));
    setHidden(now => now - 2);
    setSupplies(now => [...now, ...[1, 2].map(i => ({ id: `PO-${90 + hidden - i}`, name: t(`طلب أقدم ${hidden - i + 1}`, `Older order ${hidden - i + 1}`), stage: 'received', buyer: 'sara', amount: 100 * i }))]);
  };
  return (
    <>
      <h1>{t('طلبات الموردين', 'Supplier orders')}</h1>
      <Kanban
        label={t('طلبات الموردين حسب المرحلة', 'Supplier orders by stage')}
        columns={columnsOf(t)}
        lanes={hasLanes ? lanesOf(t) : undefined}
        items={supplies}
        itemId={idOf}
        itemTitle={nameOf}
        itemPlace={placeOf}
        above={number}
        below={amount}
        onOpen={one => setOpened(one.id)}
        canMoveTo={mayGo}
        onMove={(_, move) => {
          setMoved(`${move.id} ${move.to.column} ${move.to.index} ${move.after ?? '-'} ${move.before ?? '-'}`);
          setSupplies(now => moveItem(now, move, idOf, (one, { to }) => ({ ...one, stage: to.column, buyer: to.lane || one.buyer })));
        }}
        onRename={(one, name) => setSupplies(now => now.map(other => (other.id === one.id ? { ...other, name } : other)))}
        onAdd={add}
        itemMenu={one => [{ text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => setSupplies(now => now.filter(other => other.id !== one.id)) }]}
        columnMenu={column => [{ text: t('ترتيب حسب المبلغ', 'Sort by amount'), icon: 'down', onSelect: () => setSupplies(now => [...now.filter(one => one.stage !== column.id), ...now.filter(one => one.stage === column.id).toSorted((a, b) => b.amount - a.amount)]) }]}
        countAt={({ column, lane }) => supplies.filter(one => one.stage === column && (!lane || one.buyer === lane)).length + (column === 'received' && lane !== 'omar' ? hidden : 0)}
        onMore={more}
      />
      <output data-opened={opened} data-moved={moved} />
      <Toasts />
    </>
  );
}
export const kanban: Example = t => <Board t={t} />;
export const kanbanLanes: Example = t => <Board t={t} hasLanes />;

const same = { itemId: idOf, itemTitle: nameOf, itemPlace: placeOf };
export const kanbanStates: Example = t => (
  <>
    <h1>{t('حالات اللوحة', 'States of the board')}</h1>
    <Kanban {...same} label={t('جارٍ التحميل', 'Loading')} columns={columnsOf(t)} items={[]} busy />
    <Kanban {...same} label={t('فارغة', 'Empty')} columns={columnsOf(t)} items={[]} empty={<EmptyState kind="noData" action={<Button icon="plus">{t('طلب جديد', 'New order')}</Button>} />} />
    <Kanban {...same} label={t('خطأ', 'Error')} columns={columnsOf(t)} items={[]} error={t('تعذر تحميل الطلبات.', 'The orders could not be loaded.')} onRetry={() => {}} />
    <Kanban {...same} label={t('تجاوز الحد', 'Over the limit')} columns={[{ id: 'draft', title: t('مسودة', 'Draft'), limit: 2 }]} items={suppliesOf(t)} />
  </>
);
/** Only to read: no menus and nothing to drag. */
export const kanbanFixed: Example = t => <><h1>{t('للقراءة فقط', 'Only to read')}</h1><Kanban {...same} label={t('الطلبات', 'Orders')} columns={columnsOf(t)} items={suppliesOf(t)} above={number} below={amount} /></>;
