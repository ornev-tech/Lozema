/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Rules from '@lozema/react/rules';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/rules/rules.css';

export const RuleBuilder: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Rule>({
    event: 'paid',
    conditions: { match: 'all', rules: [{ field: 'Total', operator: 'atLeast', value: 5000 }] },
    steps: [{ action: 'notify', values: { team: 'sales', text: t('طلب كبير دُفع.', 'A large order was paid.') } }, { action: 'ship', values: {} }],
  });
  return (
    <Rules.RuleBuilder
      value={rule}
      onChange={setRule}
      events={[
        { id: 'paid', text: t('دُفع طلب', 'an order is paid'), fields: [{ name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' }, { name: 'City', text: t('المدينة', 'City'), type: 'text' }] },
        { id: 'low', text: t('قلّ مخزون منتج', 'stock of a product is low'), fields: [{ name: 'Quantity', text: t('الكمية', 'Quantity'), type: 'number' }] },
        { id: 'daily', text: t('بدأ يوم العمل', 'the working day starts') },
      ]}
      actions={[
        { id: 'notify', text: t('أبلغ فريقًا', 'tell a team'), inputs: [
          { name: 'team', label: t('الفريق', 'Team'), type: 'choice', items: [{ value: 'sales', text: t('المبيعات', 'Sales') }, { value: 'stock', text: t('المخزن', 'Warehouse') }] },
          { name: 'text', label: t('الرسالة', 'Message'), type: 'text' },
        ] },
        { id: 'ship', text: t('جهّز الشحنة', 'prepare the shipment') },
      ]}
    />
  );
};

export const RecurrenceEditor: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Recurrence>({ start: '2026-12-27', every: 2, unit: 'week', weekdays: [0, 2] });
  return (
    <L.FormSection title={t('جرد المخزن', 'Stock count')}>
      <Rules.RecurrenceEditor value={rule} onChange={setRule} />
    </L.FormSection>
  );
};
