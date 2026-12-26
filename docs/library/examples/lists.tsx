/** @jsxImportSource react */
import { Button, Checkbox, Field, FilterBar, IconButton, PageHeader, Select, TextInput, useFilters } from '@lozema/react';
import type { Example } from './main';

type Words = Parameters<Example>[0];

const orders = [
  { id: '11077', ar: 'شركة النور للتجارة', en: 'Al Noor Trading', status: 'new', city: 'الرياض' },
  { id: '11076', ar: 'مؤسسة الواحة', en: 'Oasis Est.', status: 'sent', city: 'جدة' },
  { id: '11075', ar: 'مكتبة المعرفة', en: 'Knowledge Books', status: 'new', city: 'الدمام' },
];

function Orders({ t }: { t: Words }) {
  const { values, count, set, clear } = useFilters({ q: '', status: '', city: '', late: '' });
  const names = { new: t('جديد', 'New'), sent: t('مُرسل', 'Sent') } as const;
  const found = orders.filter(order => (!values.status || order.status === values.status) && order.city.includes(values.city) && `${order.id} ${order.ar} ${order.en}`.includes(values.q));
  return (
    <>
      <PageHeader title={t('الطلبات', 'Orders')} actions={<Button variant="main">{t('طلب جديد', 'New order')}</Button>} />
      <FilterBar search={values.q} onSearch={q => set({ q })} placeholder={t('الرقم أو العميل', 'Number or customer')} count={count} onClear={clear} result={t(`عدد الطلبات: ${found.length}`, `Orders: ${found.length}`)} tools={<IconButton icon="download" label={t('تصدير', 'Export')} />}>
        <Field label={t('الحالة', 'Status')}>
          <Select value={values.status || null} placeholder={t('كل الحالات', 'Every status')} onChange={status => set({ status: status ?? '' })} items={[{ value: 'new', text: names.new }, { value: 'sent', text: names.sent }]} />
        </Field>
        <Field label={t('المدينة', 'City')}>
          <TextInput value={values.city} onChange={city => set({ city })} />
        </Field>
        <Checkbox label={t('المتأخرة فقط', 'Late ones only')} checked={values.late === '1'} onChange={late => set({ late: late ? '1' : '' })} />
      </FilterBar>
      <ul className="lib-list">
        {found.map(order => (
          <li key={order.id}>
            <a href={`?order=${order.id}`}><bdi className="lz-num">{order.id}</bdi></a> {t(order.ar, order.en)}
          </li>
        ))}
      </ul>
    </>
  );
}
export const list: Example = t => <Orders t={t} />;
