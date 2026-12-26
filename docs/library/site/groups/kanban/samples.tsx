/** @jsxImportSource react */
/* Supplier orders on the generic board. It knows nothing of tasks: the page says what a card is and where it stands. */
import { formatMoney } from '@lozema/core';
import { Badge, Button, EmptyState, showToast, useReader } from '@lozema/react';
import * as Boards from '@lozema/react/kanban';
import { moveItem, type KanbanColumn, type KanbanMove, type KanbanSpot } from '@lozema/react/kanban';
import { useState } from 'react';
import type { Example, Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/kanban/kanban.css';

type Words = Parameters<Example>[0]['t'];
interface Supply { id: string; name: string; stage: string; buyer: string; amount: number; isUrgent?: boolean }

const idOf = (one: Supply) => one.id;
const nameOf = (one: Supply) => one.name;
const placeOf = (one: Supply) => ({ column: one.stage, lane: one.buyer });
const Amount = ({ value }: { value: number }) => <bdi className="lz-num">{formatMoney(value, 'SAR', useReader())}</bdi>;
/* These two stay the same functions, so a move draws only the cards that it touches. */
const number = (one: Supply) => <bdi className="lz-num">{one.id}</bdi>;
const amount = (one: Supply) => <p><Amount value={one.amount} /> {one.isUrgent ? <Badge tone="danger" icon="alert">!</Badge> : null}</p>;

const STAGES = ['draft', 'sent', 'check', 'received'];
const suppliesOf = (t: Words, count: number): Supply[] => {
  const goods = [t('أقمشة قطنية', 'Cotton fabric'), t('أزرار معدنية', 'Metal buttons'), t('علب شحن', 'Shipping boxes'), t('ملصقات', 'Labels'), t('خيوط ملونة', 'Colored thread'), t('سحّابات', 'Zippers'), t('مصابيح', 'Lamps'), t('أكياس ورقية', 'Paper bags')];
  return Array.from({ length: count }, (_, at) => ({ id: `PO-${101 + at}`, name: goods[at % goods.length]!, stage: at < 8 ? ['draft', 'draft', 'draft', 'sent', 'sent', 'check', 'received', 'received'][at]! : STAGES[at % 4]!, buyer: at % 2 ? 'omar' : 'sara', amount: 450 + ((at * 1370) % 9000), isUrgent: at % 7 === 2 }));
};
const columnsOf = (t: Words): KanbanColumn[] => [
  { id: 'draft', title: t('مسودة', 'Draft'), limit: 2 },
  { id: 'sent', title: t('أُرسلت', 'Sent'), tone: 'info', limit: 5 },
  { id: 'check', title: t('فحص', 'Inspection'), tone: 'warning', limit: 1, isStrict: true },
  { id: 'received', title: t('استُلمت', 'Received'), tone: 'success' },
];

function Supplies({ t, values }: Parameters<Example>[0]) {
  const [supplies, setSupplies] = useState(() => (values['state'] === 'ready' ? suppliesOf(t, Number(values['cards'])) : []));
  const lanes = values['lanes'] ? [{ id: 'sara', title: t('سارة', 'Sara') }, { id: 'omar', title: t('عمر', 'Omar') }] : undefined;
  const move = async (_: Supply, made: KanbanMove) => {
    const before = supplies;
    setSupplies(now => moveItem(now, made, idOf, (one, { to }) => ({ ...one, stage: to.column, buyer: to.lane || one.buyer })));
    if (!values['refuses']) return;
    /* The server answers a moment later, and refuses. */
    await new Promise(done => setTimeout(done, 600));
    setSupplies(before);
    showToast(t('رفض الخادم النقل، وعادت البطاقة.', 'The server refused the move, and the card went back.'), { tone: 'danger' });
  };
  const add = (name: string, { column, lane }: KanbanSpot) => {
    setSupplies(now => [{ id: `PO-${900 + now.length}`, name, stage: column, buyer: lane || 'sara', amount: 0 }, ...now]);
    return true;
  };
  const acts = values['locked'] ? {} : {
    onMove: move, onAdd: add,
    /* What was received stays received. */
    canMoveTo: (one: Supply, to: KanbanSpot) => one.stage !== 'received' || to.column === 'received',
    onRename: (one: Supply, name: string) => setSupplies(now => now.map(other => (other.id === one.id ? { ...other, name } : other))),
    itemMenu: (one: Supply) => [{ text: t('حذف', 'Delete'), icon: 'trash' as const, danger: true, onSelect: () => setSupplies(now => now.filter(other => other.id !== one.id)) }],
  };
  return (
    <Boards.Kanban label={t('طلبات الموردين حسب المرحلة', 'Supplier orders by stage')} columns={columnsOf(t)} lanes={lanes} items={supplies} itemId={idOf} itemTitle={nameOf} itemPlace={placeOf} above={number} below={amount} {...acts}
      busy={values['state'] === 'loading'} error={values['state'] === 'error' ? t('تعذر تحميل الطلبات.', 'The orders could not be loaded.') : undefined} onRetry={() => showToast(t('أُعيد الطلب', 'Asked again'))}
      empty={<EmptyState kind="noData" action={<Button icon="plus" onClick={() => setSupplies(suppliesOf(t, 1))}>{t('طلب جديد', 'New order')}</Button>} />} />
  );
}
export const Kanban: Example = ({ t, values }) => <main><h1 className="lz-sr">{t('طلبات الموردين', 'Supplier orders')}</h1><Supplies key={JSON.stringify(values)} t={t} values={values} /></main>;

/** The names of the columns are headings. Their level follows the page around the board. */
export const KanbanLevels: Sample = ({ t }) => {
  const board = { columns: [{ id: 'open', title: t('مفتوح', 'Open') }], items: ['PO-101'], itemId: (one: string) => one, itemTitle: (one: string) => one, itemPlace: () => ({ column: 'open' }) };
  return (
    <>
      <Boards.Kanban {...board} label={t('لوحة هي الصفحة كلها', 'A board that is the whole page')} level={2} />
      <Boards.Kanban {...board} label={t('لوحة في قسم', 'A board in a section')} level={3} />
      <Boards.Kanban {...board} label={t('لوحة في بطاقة', 'A board in a card')} level={4} />
    </>
  );
};
