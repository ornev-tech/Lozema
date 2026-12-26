const react = lang => {
  const t = (ar, en) => (lang === 'ar' ? ar : en);
  return `import { Kanban, moveItem, type KanbanColumn } from '@lozema/react/kanban';
import { useState } from 'react';
/* The page also loads the styles: lozema-kanban.css */

interface Supply { id: string; name: string; stage: string }

const columns: KanbanColumn[] = [
  { id: 'draft', title: '${t('مسودة', 'Draft')}' },
  { id: 'sent', title: '${t('أُرسلت', 'Sent')}', tone: 'info', limit: 5 },
  { id: 'received', title: '${t('استُلمت', 'Received')}', tone: 'success' },
];
/* The same functions at every drawing, so that a move draws only the cards it touches. */
const idOf = (one: Supply) => one.id;
const nameOf = (one: Supply) => one.name;
const placeOf = (one: Supply) => ({ column: one.stage });

export const Example = ({ save }: { save: (id: string, stage: string, after: string | null) => Promise<void> }) => {
  const [supplies, setSupplies] = useState<Supply[]>([
    { id: 'PO-101', name: '${t('أقمشة قطنية', 'Cotton fabric')}', stage: 'draft' },
    { id: 'PO-102', name: '${t('علب شحن', 'Shipping boxes')}', stage: 'sent' },
  ]);
  return (
    <Kanban
      label="${t('طلبات الموردين حسب المرحلة', 'Supplier orders by stage')}"
      columns={columns}
      items={supplies}
      itemId={idOf}
      itemTitle={nameOf}
      itemPlace={placeOf}
      canMoveTo={(one, to) => one.stage !== 'received' || to.column === 'received'}
      onMove={(_, move) => {
        const before = supplies;
        setSupplies(moveItem(supplies, move, idOf, (one, { to }) => ({ ...one, stage: to.column })));
        /* The server refused: the card goes back. */
        save(move.id, move.to.column, move.after).catch(() => setSupplies(before));
      }}
    />
  );
};
`;
};
export const code = { Kanban: { react } };
