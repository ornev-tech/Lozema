/* <div id="Supplies"></div> */
/** @jsxImportSource react */
import { LozemaProvider } from '@lozema/react';
import { Kanban, moveItem, type KanbanColumn, type KanbanMove } from '@lozema/react/kanban';
import { notifyError, serviceCall } from '@serenity-is/corelib';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

/* The board of the library on a page of the framework, with `lozema-kanban.css`. A move is saved by a service. */
interface Supply { id: string; name: string; stage: string }
const columns: KanbanColumn[] = [
  { id: 'draft', title: 'مسودة' /* Draft */ },
  { id: 'sent', title: 'أُرسلت' /* Sent */, tone: 'info' },
  { id: 'received', title: 'استُلمت' /* Received */, tone: 'success' },
];
const idOf = (one: Supply) => one.id;
const nameOf = (one: Supply) => one.name;
const placeOf = (one: Supply) => ({ column: one.stage });

function Supplies({ start }: { start: Supply[] }) {
  const [supplies, setSupplies] = useState(start);
  const move = async (_: Supply, made: KanbanMove) => {
    const before = supplies;
    setSupplies(moveItem(supplies, made, idOf, (one, { to }) => ({ ...one, stage: to.column })));
    try {
      await serviceCall({ service: 'Purchasing/Supply/Move', request: { EntityId: made.id, Stage: made.to.column, After: made.after }, blockUI: false, errorMode: 'none' });
    } catch {
      /* The server refused: the card goes back. */
      setSupplies(before);
      notifyError('لم تُنقل البطاقة' /* The card was not moved */);
    }
  };
  return <Kanban label={'طلبات الموردين' /* Supplier orders */} columns={columns} items={supplies} itemId={idOf} itemTitle={nameOf} itemPlace={placeOf} onMove={move} />;
}

const language = 'ar' /* en */;
createRoot(document.getElementById('Supplies')!).render(
  <LozemaProvider language={language}>
    <Supplies start={[
      { id: 'PO-101', name: 'أقمشة قطنية' /* Cotton fabric */, stage: 'draft' },
      { id: 'PO-102', name: 'علب شحن' /* Shipping boxes */, stage: 'sent' },
    ]} />
  </LozemaProvider>,
);
