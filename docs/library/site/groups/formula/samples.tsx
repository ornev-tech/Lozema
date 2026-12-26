/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Formulas from '@lozema/react/formula';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/formula/formula.css';

export const FormulaEditor: Sample = ({ t }) => {
  const [formula, setFormula] = useState('IF([count] >= 10, [price] * 0.9, [price]) * [count]');
  return (
    <L.Field label={t('معادلة الإجمالي', 'Formula of the total')} hint={t('خصم 10% من عشر قطع فأكثر.', '10% off from ten pieces on.')}>
      <Formulas.FormulaEditor
        fields={[
          { id: 'price', name: t('سعر القطعة', 'Unit price'), type: 'number', example: 120 },
          { id: 'count', name: t('العدد', 'Quantity'), type: 'number', example: 12 },
          { id: 'city', name: t('المدينة', 'City'), type: 'text', example: t('الرياض', 'Riyadh') },
          { id: 'ordered', name: t('تاريخ الطلب', 'Order date'), type: 'date', example: '2026-12-22' },
          { id: 'member', name: t('عميل دائم', 'Regular customer'), type: 'yesno', example: true },
        ]}
        gives="number"
        value={formula}
        onChange={setFormula}
      />
    </L.Field>
  );
};
