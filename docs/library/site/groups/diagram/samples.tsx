/** @jsxImportSource react */
import * as Flow from '@lozema/react/diagram';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/diagram/diagram.css';

export const FlowDiagram: Sample = ({ t }) => {
  const [value, setValue] = useState<Flow.DiagramValue>({
    nodes: [
      { id: 'asked', name: t('طلب إرجاع', 'Return requested'), kind: 'end' },
      { id: 'check', name: t('هل مضت 14 يومًا؟', 'Within 14 days?'), kind: 'decision' },
      { id: 'inspect', name: t('فحص المنتج', 'Inspect the product'), note: t('المخزن', 'Warehouse') },
      { id: 'refund', name: t('رد المبلغ', 'Refund'), note: t('المالية', 'Finance'), tone: 'success' },
      { id: 'refuse', name: t('رفض الطلب', 'Refuse'), note: t('خدمة العملاء', 'Customer service'), tone: 'danger' },
    ],
    links: [
      { from: 'asked', to: 'check' }, { from: 'check', to: 'inspect', name: t('لا', 'Yes') }, { from: 'check', to: 'refuse', name: t('نعم', 'No') },
      { from: 'inspect', to: 'refund', name: t('سليم', 'Intact') }, { from: 'inspect', to: 'refuse', name: t('تالف', 'Damaged') },
    ],
  });
  return <Flow.FlowDiagram label={t('مسار الإرجاع', 'How a return is handled')} nodes={value.nodes} links={value.links} onChange={setValue} />;
};
