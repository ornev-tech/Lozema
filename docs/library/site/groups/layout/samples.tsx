/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Layout from '@lozema/react/layout';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/layout/panels.css';

export const Divider: Sample = ({ t }) => (
  <>
    <p>{t('سجّل الدخول بحساب الشركة.', 'Sign in with the account of your company.')}</p>
    <Layout.Divider label={t('أو', 'or')} />
    <p>{t('اكتب بريدك وكلمة المرور.', 'Enter your email address and password.')}</p>
    <Layout.Divider icon="box" label={t('الشحن', 'Shipping')} align="start" tone="strong" />
    <p>{t('يصل الطلب خلال ثلاثة أيام.', 'The order arrives within three days.')}</p>
    <Layout.Divider decorative thickness="medium" tone="accent" />
    <p>{t('طلب 10760', 'Order 10760')} <Layout.Divider vertical spacing="near" /> {t('مدفوع', 'Paid')} <Layout.Divider vertical spacing="near" /> {t('الرياض', 'Riyadh')}</p>
  </>
);

export const Splitter: Sample = ({ t }) => {
  const [order, setOrder] = useState('10760');
  const [note, setNote] = useState('');
  return (
    <Layout.Splitter
      height={360}
      panels={[
        { id: 'orders', label: t('الطلبات', 'Orders'), size: 32, min: 140, collapsible: true, content: (
          <L.Field group label={t('الطلبات', 'Orders')}><L.RadioGroup items={['10760', '10759', '10758'].map(value => ({ value, text: value }))} value={order} onChange={setOrder} /></L.Field>
        ) },
        { id: 'order', label: t('الطلب', 'Order'), min: 200, content: (
          <Layout.Splitter
            vertical
            panels={[
              { id: 'details', label: t('التفاصيل', 'Details'), size: 60, content: <><h3>{t('طلب', 'Order')} <bdi className="lz-num">{order}</bdi></h3><p>{t('كرسيان ومكتب، إلى الرياض. الدفع عند الاستلام.', 'Two chairs and a desk, to Riyadh. Paid on delivery.')}</p></> },
              { id: 'notes', label: t('الملاحظات', 'Notes'), min: 64, max: 220, collapsible: true, content: <L.Field label={t('ملاحظة داخلية', 'Internal note')}><L.TextArea rows={2} value={note} onChange={setNote} /></L.Field> },
            ]}
          />
        ) },
      ]}
    />
  );
};
